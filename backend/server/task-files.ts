import "server-only";
import type { Prisma, TaskFile } from "@prisma/client";
import { prisma } from "./prisma";
import { copyKey, deleteUploadIfUnused, newKey } from "./s3";
import { queueDriveCopies, queueDriveMove } from "./drive-jobs";
import { InputError, resolveProject, type ProjectPick } from "./customer-projects";
import { addToGallery, readUploads, type NewFile } from "./uploads";
import { taskChatMessages } from "@shared/task-chat";
import { cleanFileChoice, driveChoiceProblem, type FileChoice } from "@shared/task-docs";

export const TASK_WITH_FILES = {
  files: { orderBy: { createdAt: "asc" }, include: { project: { select: { name: true } }, driveJob: { select: { status: true, lastError: true } } } },
} satisfies Prisma.TaskInclude;

export type NewTaskFile = NewFile & FileChoice;

type Actor = { id: string; role: string };

export async function readTaskUploads(input: unknown, userId: string): Promise<{ files: NewTaskFile[] } | { error: string }> {
  const uploads = await readUploads(input, userId, "tasks", (keys) => prisma.taskFile.count({ where: { key: { in: keys } } }));
  if ("error" in uploads) return uploads;
  const choices = (input ?? []) as { drive?: unknown; docType?: unknown; product?: unknown }[];
  for (const [i, file] of uploads.files.entries()) {
    const problem = choices[i].drive === false ? null : driveChoiceProblem(choices[i]);
    if (problem) return { error: `${file.name}: ${problem.toLowerCase()}` };
  }
  return { files: uploads.files.map((f, i) => ({ ...f, ...cleanFileChoice(choices[i].drive === false ? {} : choices[i]) })) };
}

export const isForDrive = (file: FileChoice) => file.docType !== null;

async function linkToDrive(tx: Prisma.TransactionClient, files: NewTaskFile[], projectId: string | null) {
  const jobs = await queueDriveCopies(tx, projectId, files.filter(isForDrive).length);
  return files.map((f) => (isForDrive(f) ? { projectId, driveJobId: jobs.shift() ?? null } : { projectId: null, driveJobId: null }));
}

async function shareWithCustomer(
  tx: Prisma.TransactionClient,
  customerId: string,
  files: (NewFile & { createdAt?: Date })[],
  chat: { title: string; senderId: string; assigneeIds: string[] },
) {
  const added = await addToGallery(tx, customerId, files);
  const start = Date.now();
  const messages = taskChatMessages(chat.title, added, chat.assigneeIds);
  await tx.message.createMany({
    data: messages.map((m, i) => ({ ...m, customerId, senderId: chat.senderId, createdAt: new Date(start + i) })),
  });
  return new Date(start + messages.length);
}

async function copyFilesFor(people: number, files: NewTaskFile[]) {
  const sets = Array.from({ length: people }, () =>
    files.map((f) => ({ from: f.key, file: { ...f, key: newKey("tasks", f.uploadedById ?? "shared", f.name) } })),
  );
  const all = sets.flat();
  try {
    for (let i = 0; i < all.length; i += 5) {
      await Promise.all(all.slice(i, i + 5).map((c) => copyKey(c.from, c.file.key)));
    }
  } catch (e) {
    await Promise.all(all.map((c) => deleteUploadIfUnused(c.file.key)));
    throw e;
  }
  return sets.map((set) => set.map((c) => c.file));
}

export async function createTasksWithFiles(
  data: Omit<Prisma.TaskUncheckedCreateInput, "assigneeId" | "files">,
  assigneeIds: string[],
  files: NewTaskFile[],
  moveTo: { key: string; label: string } | null,
  project: { pick: ProjectPick; user: Actor } | null,
) {
  const copies = await copyFilesFor(assigneeIds.length - 1, files);
  try {
    return await prisma.$transaction(async (tx) => {
      const projectId =
        project && data.linkedCustomerId ? await resolveProject(tx, data.linkedCustomerId, project.pick, project.user) : null;
      const links = await linkToDrive(tx, files, projectId);
      const tasks = [];
      for (const [i, assigneeId] of assigneeIds.entries()) {
        const own = (i === 0 ? files : copies[i - 1]).map((f, n) => ({ ...f, ...links[n] }));
        tasks.push(await tx.task.create({ data: { ...data, assigneeId, files: { create: own } }, include: TASK_WITH_FILES }));
      }
      const [first] = tasks;
      if (!first.linkedCustomerId) return { tasks, moved: false };
      const next = await shareWithCustomer(tx, first.linkedCustomerId, first.files, {
        title: first.title,
        senderId: first.createdById,
        assigneeIds,
      });
      if (!moveTo) return { tasks, moved: false };
      const { count } = await tx.customer.updateMany({
        where: { id: first.linkedCustomerId, stage: { not: moveTo.key } },
        data: { stage: moveTo.key, lastActivity: new Date() },
      });
      if (count === 0) return { tasks, moved: false };
      await queueDriveMove(tx, first.linkedCustomerId);
      await tx.message.create({
        data: { customerId: first.linkedCustomerId, kind: "system", text: `Stage changed to ${moveTo.label}`, createdAt: next },
      });
      return { tasks, moved: true };
    });
  } catch (e) {
    await Promise.all(copies.flat().map((f) => deleteUploadIfUnused(f.key)));
    throw e;
  }
}

export async function updateTaskAndGallery(id: string, data: Prisma.TaskUncheckedUpdateInput, actorId: string) {
  return prisma.$transaction(async (tx) => {
    const [before] = await tx.$queryRaw<{ linkedCustomerId: string | null }[]>`
      SELECT "linkedCustomerId" FROM "Task" WHERE "id" = ${id} FOR UPDATE`;
    const task = await tx.task.update({ where: { id }, data, include: TASK_WITH_FILES });
    if (task.linkedCustomerId && task.linkedCustomerId !== before?.linkedCustomerId) {
      await shareWithCustomer(tx, task.linkedCustomerId, task.files, {
        title: task.title,
        senderId: actorId,
        assigneeIds: [task.assigneeId],
      });
    }
    return task;
  });
}

export async function addTaskFiles(
  taskId: string,
  files: NewTaskFile[],
  actor: Actor,
  target: { customerId: string | null; project: ProjectPick | null },
) {
  return prisma.$transaction(async (tx) => {
    const [task] = await tx.$queryRaw<{ linkedCustomerId: string | null; title: string }[]>`
      SELECT "linkedCustomerId", "title" FROM "Task" WHERE "id" = ${taskId} FOR UPDATE`;
    if (!task) return null;
    if (task.linkedCustomerId && target.customerId && task.linkedCustomerId !== target.customerId) {
      throw new InputError("This task was just linked to another customer. Close it and try again.");
    }
    const customerId = task.linkedCustomerId ?? target.customerId;
    if (target.project && !customerId) throw new InputError("Pick a customer for files that go to Google Drive");
    const projectId = target.project && customerId ? await resolveProject(tx, customerId, target.project, actor) : null;
    const links = await linkToDrive(tx, files, projectId);
    await tx.taskFile.createMany({ data: files.map((f, n) => ({ ...f, taskId, ...links[n] })) });
    if (customerId && !task.linkedCustomerId) await tx.task.update({ where: { id: taskId }, data: { linkedCustomerId: customerId } });
    const row = await tx.task.findUniqueOrThrow({ where: { id: taskId }, include: TASK_WITH_FILES });
    if (!customerId) return row;
    await shareWithCustomer(tx, customerId, task.linkedCustomerId ? files : row.files, {
      title: task.title,
      senderId: actor.id,
      assigneeIds: [],
    });
    return row;
  });
}

export async function removeTaskFile(file: Pick<TaskFile, "id" | "key">) {
  await prisma.taskFile.delete({ where: { id: file.id } });
  await deleteUploadIfUnused(file.key);
}

export async function deleteTaskWithFiles(id: string) {
  const files = await prisma.taskFile.findMany({ where: { taskId: id }, select: { key: true } });
  await prisma.task.delete({ where: { id } });
  await Promise.all(files.map((f) => deleteUploadIfUnused(f.key)));
}

import "server-only";
import type { Prisma, TaskFile } from "@prisma/client";
import { prisma } from "./prisma";
import { copyKey, deleteUploadIfUnused, newKey } from "./s3";
import { addToGallery, readUploads, type NewFile } from "./uploads";
import { taskChatMessages } from "@shared/task-chat";

export const TASK_WITH_FILES = { files: { orderBy: { createdAt: "asc" } } } satisfies Prisma.TaskInclude;

export type NewTaskFile = NewFile;

export const readTaskUploads = (input: unknown, userId: string) =>
  readUploads(input, userId, "tasks", (keys) => prisma.taskFile.count({ where: { key: { in: keys } } }));

async function shareWithCustomer(
  tx: Prisma.TransactionClient,
  customerId: string,
  files: (NewTaskFile & { createdAt?: Date })[],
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
) {
  const copies = await copyFilesFor(assigneeIds.length - 1, files);
  try {
    return await prisma.$transaction(async (tx) => {
      const tasks = [];
      for (const [i, assigneeId] of assigneeIds.entries()) {
        const own = i === 0 ? files : copies[i - 1];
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

export async function addTaskFiles(taskId: string, files: NewTaskFile[], actorId: string) {
  return prisma.$transaction(async (tx) => {
    const [task] = await tx.$queryRaw<{ linkedCustomerId: string | null; title: string }[]>`
      SELECT "linkedCustomerId", "title" FROM "Task" WHERE "id" = ${taskId} FOR UPDATE`;
    if (!task) return null;
    await tx.taskFile.createMany({ data: files.map((f) => ({ ...f, taskId })) });
    if (task.linkedCustomerId) {
      await shareWithCustomer(tx, task.linkedCustomerId, files, { title: task.title, senderId: actorId, assigneeIds: [] });
    }
    return tx.task.findUniqueOrThrow({ where: { id: taskId }, include: TASK_WITH_FILES });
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

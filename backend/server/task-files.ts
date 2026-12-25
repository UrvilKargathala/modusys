import "server-only";
import { z } from "zod";
import type { Prisma, TaskFile } from "@prisma/client";
import { prisma } from "./prisma";
import { deleteUploadIfUnused, headObject } from "./s3";
import { taskChatMessages } from "@shared/task-chat";
import { fileKind, TASK_FILE_MAX_COUNT, taskFileMime } from "@shared/file-types";

export const TASK_WITH_FILES = { files: { orderBy: { createdAt: "asc" } } } satisfies Prisma.TaskInclude;

export type NewTaskFile = Pick<TaskFile, "type" | "name" | "key" | "sizeBytes" | "uploadedById">;

const Uploads = z
  .array(z.object({ key: z.string().max(400), name: z.string().trim().min(1).max(200) }))
  .max(TASK_FILE_MAX_COUNT);

export async function readTaskUploads(input: unknown, userId: string): Promise<{ files: NewTaskFile[] } | { error: string }> {
  const parsed = Uploads.safeParse(input ?? []);
  if (!parsed.success) return { error: `Add up to ${TASK_FILE_MAX_COUNT} files at a time` };
  const uploads = parsed.data;
  if (uploads.some((u) => !u.key.startsWith(`tasks/${userId}/`) || !taskFileMime(u.name))) return { error: "Invalid file" };
  const keys = uploads.map((u) => u.key);
  if (new Set(keys).size !== keys.length || (await prisma.taskFile.count({ where: { key: { in: keys } } })) > 0) {
    return { error: "File already saved" };
  }
  const heads = await Promise.all(keys.map((key) => headObject(key).catch(() => null)));
  if (heads.some((h) => !h)) return { error: "File not found in storage" };
  return {
    files: uploads.map((u, i) => ({
      type: fileKind(heads[i]?.ContentType ?? ""),
      name: u.name,
      key: u.key,
      sizeBytes: heads[i]?.ContentLength ?? 0,
      uploadedById: userId,
    })),
  };
}

async function addToGallery(tx: Prisma.TransactionClient, customerId: string, files: (NewTaskFile & { createdAt?: Date })[]) {
  if (files.length === 0) return [];
  const there = await tx.mediaAttachment.findMany({
    where: { customerId, pathname: { in: files.map((f) => f.key) } },
    select: { pathname: true },
  });
  const have = new Set(there.map((m) => m.pathname));
  const added = files.filter((f) => !have.has(f.key));
  await tx.mediaAttachment.createMany({
    data: added.map((f) => ({
      customerId,
      type: f.type,
      name: f.name,
      url: "",
      pathname: f.key,
      sizeBytes: f.sizeBytes,
      uploadedById: f.uploadedById,
      uploadedAt: f.createdAt,
    })),
  });
  return added;
}

async function shareWithCustomer(
  tx: Prisma.TransactionClient,
  customerId: string,
  files: (NewTaskFile & { createdAt?: Date })[],
  chat: { title: string; senderId: string; assigneeId: string | null },
) {
  const added = await addToGallery(tx, customerId, files);
  const start = Date.now();
  const messages = taskChatMessages(chat.title, added, chat.assigneeId);
  await tx.message.createMany({
    data: messages.map((m, i) => ({ ...m, customerId, senderId: chat.senderId, createdAt: new Date(start + i) })),
  });
  return new Date(start + messages.length);
}

export async function createTaskWithFiles(
  data: Prisma.TaskUncheckedCreateInput,
  files: NewTaskFile[],
  moveTo: { key: string; label: string } | null,
) {
  return prisma.$transaction(async (tx) => {
    const task = await tx.task.create({ data: { ...data, files: { create: files } }, include: TASK_WITH_FILES });
    if (!task.linkedCustomerId) return { task, moved: false };
    const next = await shareWithCustomer(tx, task.linkedCustomerId, task.files, {
      title: task.title,
      senderId: task.createdById,
      assigneeId: task.assigneeId,
    });
    if (!moveTo) return { task, moved: false };
    const { count } = await tx.customer.updateMany({
      where: { id: task.linkedCustomerId, stage: { not: moveTo.key } },
      data: { stage: moveTo.key, lastActivity: new Date() },
    });
    if (count === 0) return { task, moved: false };
    await tx.message.create({
      data: { customerId: task.linkedCustomerId, kind: "system", text: `Stage changed to ${moveTo.label}`, createdAt: next },
    });
    return { task, moved: true };
  });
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
        assigneeId: task.assigneeId,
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
      await shareWithCustomer(tx, task.linkedCustomerId, files, { title: task.title, senderId: actorId, assigneeId: null });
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

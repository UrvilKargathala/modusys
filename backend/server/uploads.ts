import "server-only";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { headObject } from "./s3";
import { fileKind, TASK_FILE_MAX_COUNT, taskFileMime } from "@shared/file-types";

export type NewFile = { type: string; name: string; key: string; sizeBytes: number; uploadedById: string | null };

const Uploads = z
  .array(z.object({ key: z.string().max(400), name: z.string().trim().min(1).max(200) }))
  .max(TASK_FILE_MAX_COUNT);

export async function readUploads(
  input: unknown,
  userId: string,
  folder: string,
  countSaved: (keys: string[]) => Promise<number>,
): Promise<{ files: NewFile[] } | { error: string }> {
  const parsed = Uploads.safeParse(input ?? []);
  if (!parsed.success) return { error: `Add up to ${TASK_FILE_MAX_COUNT} files at a time` };
  const uploads = parsed.data;
  if (uploads.some((u) => !u.key.startsWith(`${folder}/${userId}/`) || !taskFileMime(u.name))) return { error: "Invalid file" };
  const keys = uploads.map((u) => u.key);
  if (new Set(keys).size !== keys.length || (keys.length > 0 && (await countSaved(keys)) > 0)) return { error: "File already saved" };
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

export async function addToGallery(tx: Prisma.TransactionClient, customerId: string, files: (NewFile & { createdAt?: Date })[]) {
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

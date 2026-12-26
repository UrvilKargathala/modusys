import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { toDriveCopy } from "@shared/drive-copy";

export class InputError extends Error {}

export const newestProject = (db: Prisma.TransactionClient, customerId: string) =>
  db.customerProject.findFirst({ where: { customerId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], select: { id: true } });

export async function listProjects(customerId: string) {
  const rows = await prisma.customerProject.findMany({
    where: { customerId },
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, driveFolderId: true },
  });
  const jobs = await prisma.driveJob.findMany({
    where: { projectId: { in: rows.map((p) => p.id) }, kind: { not: "copy" }, status: { not: "done" } },
    orderBy: { createdAt: "desc" },
    select: { projectId: true, status: true, lastError: true },
  });
  const folderJob = (projectId: string) => {
    const own = jobs.filter((j) => j.projectId === projectId);
    return own.find((j) => j.status === "failed") ?? own[0] ?? null;
  };
  return rows.map((p) => ({
    id: p.id,
    name: p.name,
    folder: p.driveFolderId ? toDriveCopy(folderJob(p.id)) : null,
    driveUrl: p.driveFolderId ? `https://drive.google.com/drive/folders/${p.driveFolderId}` : null,
  }));
}

export async function projectForFiles(tx: Prisma.TransactionClient, customerId: string, userId: string): Promise<string> {
  await tx.$queryRaw`SELECT "id" FROM "Customer" WHERE "id" = ${customerId} FOR UPDATE`;
  const project =
    (await newestProject(tx, customerId)) ??
    (await tx.customerProject.create({ data: { customerId, name: "", createdById: userId }, select: { id: true } }));
  return project.id;
}

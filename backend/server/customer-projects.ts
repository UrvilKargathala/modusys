import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { toDriveCopy } from "@shared/drive-copy";
import { wantsSubfolders } from "@shared/drive-folders";
import { driveOnFor, type DriveSettings } from "@shared/drive-settings";

export class InputError extends Error {}

export const newestProject = (db: Prisma.TransactionClient, customerId: string) =>
  db.customerProject.findFirst({ where: { customerId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], select: { id: true } });

export async function customersMissingFolders(db: Prisma.TransactionClient, settings: DriveSettings) {
  if (settings.mode === "off") return [];
  const [customers, projects] = await Promise.all([
    db.customer.findMany({
      where: { deletedAt: null, ...(settings.mode === "chosen" ? { id: { in: settings.customerIds } } : {}) },
      select: { id: true, name: true, srNo: true, customerCode: true, stage: true },
    }),
    db.customerProject.findMany({ orderBy: [{ createdAt: "asc" }, { id: "asc" }], select: { id: true, customerId: true, name: true, driveFolderId: true } }),
  ]);
  const newest = new Map(projects.map((p) => [p.customerId, p]));
  const jobs = await db.driveJob.findMany({
    where: { OR: [{ kind: { in: ["folder", "subfolders"] }, status: { in: ["waiting", "running", "paused"] } }, { kind: "subfolders", status: "done" }] },
    select: { projectId: true, status: true },
  });
  const complete = new Set(jobs.filter((j) => j.status === "done").map((j) => j.projectId));
  const queued = new Set(jobs.filter((j) => j.status !== "done").map((j) => j.projectId));
  return customers.flatMap((c) => {
    const project = newest.get(c.id);
    if (!driveOnFor(settings, c.id) || (project && queued.has(project.id))) return [];
    if (project?.driveFolderId && (!wantsSubfolders(c.stage) || complete.has(project.id))) return [];
    return [{ ...c, projectId: project?.id ?? null, projectName: project?.name ?? "" }];
  });
}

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

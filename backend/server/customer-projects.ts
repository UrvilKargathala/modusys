import "server-only";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { toDriveCopy } from "@shared/drive-copy";
import { canStartProject, cleanProjectName, PROJECT_NAME_MAX, sameProjectName } from "@shared/task-docs";

export class InputError extends Error {}

export type ProjectPick = { id: string } | { name: string };

const Pick = z.union([
  z.object({ id: z.string().min(1).max(60) }),
  z.object({ name: z.string().transform(cleanProjectName).pipe(z.string().min(1).max(PROJECT_NAME_MAX)) }),
]);

export function readProjectPick(input: unknown): ProjectPick | null {
  const parsed = Pick.safeParse(input);
  return parsed.success ? parsed.data : null;
}

const projectsOf = (db: Prisma.TransactionClient, customerId: string) =>
  db.customerProject.findMany({ where: { customerId }, orderBy: { createdAt: "asc" }, select: { id: true, name: true } });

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

export async function resolveProject(
  tx: Prisma.TransactionClient,
  customerId: string,
  pick: ProjectPick,
  user: { id: string; role: string },
): Promise<string> {
  await tx.$queryRaw`SELECT "id" FROM "Customer" WHERE "id" = ${customerId} FOR UPDATE`;
  const projects = await projectsOf(tx, customerId);
  const found = projects.find((p) => ("id" in pick ? p.id === pick.id : sameProjectName(p.name, pick.name)));
  if (found) return found.id;
  if ("id" in pick) throw new InputError("Project not found for this customer");
  if (!canStartProject(user.role, projects.length)) {
    throw new InputError("This customer already has a project. Pick it from the list, or ask an admin to start a new one.");
  }
  const made = await tx.customerProject.create({ data: { customerId, name: pick.name, createdById: user.id } });
  return made.id;
}

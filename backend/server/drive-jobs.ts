import "server-only";
import { after } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import {
  assertRightDrive,
  createFolder,
  driveId,
  driveReady,
  ensureFolder,
  findFolder,
  findFolderByProperty,
  getFile,
  listFolder,
  listFolders,
  moveFile,
  renameFile,
  uploadFromStorage,
} from "./google-drive";
import { customersMissingFolders, newestProject, projectForFiles } from "./customer-projects";
import { DRIVE_SETTINGS_ID, getDriveSettings, sharedFoldersMissing, stageFoldersMissing } from "./drive-settings";
import { driveOnFor, type DriveSettings } from "@shared/drive-settings";
import { driveRetryMinutes } from "@shared/drive-copy";
import {
  DRIVE_CUSTOMER_FOLDERS,
  DRIVE_FIRST_STATUS,
  DRIVE_PROJECTS_FOLDER,
  DRIVE_SHARED_FOLDERS,
  driveFileName,
  driveFolderPath,
  drivePhotoLabel,
  driveProjectFolderName,
  driveStatusFolder,
  planStatusFolders,
  sameFolderName,
  wantsSubfolders,
  type FolderTree,
} from "@shared/drive-folders";
import { taskFileMime, type FileKind } from "@shared/file-types";

const PROJECT_MARK = "modusysProject";
const JOB_MARK = "modusysJob";
const CLAIM_LOCK = 7_261_226;
const BEAT_MS = 60_000;
const NO_PROJECT = "";

const FOLDER_DELETED = "The customer's Drive folder was deleted. Restore it from the bin in Drive, then try again.";

class FinalProblem extends Error {}

type JobKind = "copy" | "move" | "rename" | "folder" | "subfolders" | "shared" | "stages";
type Claimed = { id: string; projectId: string; kind: JobKind; tries: number };
type Folders = Map<string, string>;

const shared = globalThis as unknown as { driveRun?: Promise<void>; driveAgain?: boolean };

export async function queueDriveCopies(tx: Prisma.TransactionClient, projectId: string | null, count: number): Promise<(string | null)[]> {
  const project = projectId && driveReady() ? await tx.customerProject.findUnique({ where: { id: projectId }, select: { customerId: true } }) : null;
  if (!projectId || !project || !driveOnFor(await getDriveSettings(tx), project.customerId)) return Array.from({ length: count }, () => null);
  const jobs = await tx.driveJob.createManyAndReturn({ data: Array.from({ length: count }, () => ({ projectId })), select: { id: true } });
  return jobs.map((j) => j.id);
}

async function queueFolderJobs(tx: Prisma.TransactionClient, kind: Exclude<JobKind, "copy">, projectIds: string[]) {
  for (const projectId of projectIds) {
    const { count } = await tx.driveJob.updateMany({
      where: { projectId, kind, status: { in: ["waiting", "failed"] } },
      data: { status: "waiting", tries: 0, lastError: "", nextTryAt: new Date() },
    });
    if (count === 0) await tx.driveJob.create({ data: { projectId, kind } });
  }
}

export async function queueDriveSetup(tx: Prisma.TransactionClient, customer: { id: string; stage: string }, userId: string) {
  if (!wantsSubfolders(customer.stage) || !driveReady() || !driveOnFor(await getDriveSettings(tx), customer.id)) return;
  const projectId = await projectForFiles(tx, customer.id, userId);
  const known = await tx.driveJob.count({ where: { projectId, kind: "subfolders", status: { not: "failed" } } });
  if (known === 0) await queueFolderJobs(tx, "subfolders", [projectId]);
}

export async function queueDriveMove(tx: Prisma.TransactionClient, customer: { id: string; stage: string }, userId: string) {
  if (!driveReady() || !driveOnFor(await getDriveSettings(tx), customer.id)) return;
  const newest = await newestProject(tx, customer.id);
  if (newest) await queueFolderJobs(tx, "move", [newest.id]);
  await queueDriveSetup(tx, customer, userId);
}

export async function queueDriveRename(tx: Prisma.TransactionClient, customerId: string) {
  if (!driveReady() || !driveOnFor(await getDriveSettings(tx), customerId)) return;
  const projects = await tx.customerProject.findMany({ where: { customerId }, select: { id: true } });
  await queueFolderJobs(tx, "rename", projects.map((p) => p.id));
}

async function queueStageFolders(tx: Prisma.TransactionClient, settings: DriveSettings) {
  await queueFolderJobs(tx, "stages", [NO_PROJECT]);
  const projects = await tx.customerProject.findMany({
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: { id: true, customerId: true, driveFolderId: true },
  });
  const newest = new Map(projects.map((p) => [p.customerId, p]));
  await queueFolderJobs(tx, "move", [...newest.values()].filter((p) => p.driveFolderId && driveOnFor(settings, p.customerId)).map((p) => p.id));
}

export async function queueMissingFolders(userId: string): Promise<{ customers: number; shared: boolean; stages: boolean }> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${CLAIM_LOCK}::bigint)`;
    const settings = await getDriveSettings(tx);
    const stages = await stageFoldersMissing(tx, settings);
    if (stages) await queueStageFolders(tx, settings);
    const missing = await customersMissingFolders(tx, settings);
    for (const c of missing) {
      await queueFolderJobs(tx, wantsSubfolders(c.stage) ? "subfolders" : "folder", [await projectForFiles(tx, c.id, userId)]);
    }
    const shared = await sharedFoldersMissing(tx, settings);
    if (shared) await queueFolderJobs(tx, "shared", [NO_PROJECT]);
    return { customers: missing.length, shared, stages };
  }, { timeout: 30_000 });
}

async function syncPaused(tx: Prisma.TransactionClient, settings: DriveSettings) {
  const everyone = settings.mode === "everyone";
  const ids = settings.mode === "chosen" ? settings.customerIds : [];
  await tx.$executeRaw`
    UPDATE "DriveJob" j SET "status" = 'paused', "updatedAt" = now() AT TIME ZONE 'UTC' FROM "CustomerProject" p
    WHERE p."id" = j."projectId" AND NOT (${everyone}::boolean OR p."customerId" = ANY(${ids}::text[]))
      AND (j."status" = 'waiting' OR (j."status" = 'running' AND j."updatedAt" < now() AT TIME ZONE 'UTC' - interval '5 minutes'))`;
  await tx.$executeRaw`
    UPDATE "DriveJob" j SET "status" = 'waiting', "nextTryAt" = now() AT TIME ZONE 'UTC', "updatedAt" = now() AT TIME ZONE 'UTC' FROM "CustomerProject" p
    WHERE p."id" = j."projectId" AND (${everyone}::boolean OR p."customerId" = ANY(${ids}::text[])) AND j."status" = 'paused'`;
}

async function catchUpFolders(tx: Prisma.TransactionClient, before: DriveSettings, next: DriveSettings) {
  const projects = await tx.customerProject.findMany({
    where: { driveFolderId: { not: null }, ...(next.mode === "everyone" ? {} : { customerId: { in: next.customerIds } }) },
    select: { id: true, customerId: true },
  });
  const ids = projects.filter((p) => driveOnFor(next, p.customerId) && !driveOnFor(before, p.customerId)).map((p) => p.id);
  if (ids.length === 0) return;
  const open = await tx.driveJob.findMany({ where: { projectId: { in: ids }, status: "waiting" }, select: { projectId: true, kind: true } });
  const queued = new Set(open.map((j) => `${j.kind} ${j.projectId}`));
  const jobs = ids.flatMap((projectId) => ["rename", "move"].map((kind) => ({ projectId, kind })));
  await tx.driveJob.createMany({ data: jobs.filter((j) => !queued.has(`${j.kind} ${j.projectId}`)) });
}

export async function saveDriveSettings(next: DriveSettings): Promise<DriveSettings> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${CLAIM_LOCK}::bigint)`;
    const before = await getDriveSettings(tx);
    await tx.driveSettings.upsert({ where: { id: DRIVE_SETTINGS_ID }, create: { id: DRIVE_SETTINGS_ID, ...next }, update: next });
    await syncPaused(tx, next);
    if (driveReady()) await catchUpFolders(tx, before, next);
    return before;
  }, { timeout: 20_000 });
}

function claimNext(): Promise<Claimed | null> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${CLAIM_LOCK}::bigint)`;
    const settings = await getDriveSettings(tx);
    await syncPaused(tx, settings);
    if (settings.mode === "off") return null;
    const rows = await tx.$queryRaw<Claimed[]>`
      UPDATE "DriveJob" SET "status" = 'running', "tries" = "tries" + 1, "updatedAt" = now() AT TIME ZONE 'UTC'
      WHERE "id" = (
        SELECT j."id" FROM "DriveJob" j
        WHERE ((j."status" = 'waiting' AND j."nextTryAt" <= now() AT TIME ZONE 'UTC')
            OR (j."status" = 'running' AND j."updatedAt" < now() AT TIME ZONE 'UTC' - interval '5 minutes'))
          AND NOT EXISTS (
            SELECT 1 FROM "DriveJob" o
            WHERE o."projectId" = j."projectId" AND o."id" <> j."id" AND o."status" = 'running'
              AND o."updatedAt" >= now() AT TIME ZONE 'UTC' - interval '5 minutes')
        ORDER BY (j."kind" IN ('folder', 'subfolders', 'shared')), j."createdAt", j."id" LIMIT 1)
      RETURNING "id", "projectId", "kind", "tries"`;
    return rows[0] ?? null;
  });
}

const mine = (job: Claimed) => ({ id: job.id, status: "running", tries: job.tries });

const beat = (job: Claimed) =>
  prisma.$executeRaw`UPDATE "DriveJob" SET "updatedAt" = now() AT TIME ZONE 'UTC' WHERE "id" = ${job.id} AND "status" = 'running' AND "tries" = ${job.tries}`;

async function giveBack(job: Claimed, problem: string, minutes: number | null) {
  await prisma.$executeRaw`
    UPDATE "DriveJob" SET "status" = ${minutes === null ? "failed" : "waiting"}, "lastError" = ${problem},
      "nextTryAt" = now() AT TIME ZONE 'UTC' + make_interval(mins => ${minutes ?? 0}::int), "updatedAt" = now() AT TIME ZONE 'UTC'
    WHERE "id" = ${job.id} AND "status" = 'running' AND "tries" = ${job.tries}`;
}

async function folderInside(folders: Folders, parent: string, name: string): Promise<string> {
  const key = `${parent}/${name}`;
  const id = folders.get(key) ?? (await ensureFolder(parent, name)).id;
  folders.set(key, id);
  return id;
}

const stageKey = (name: string) => `stage/${name}`;

async function ensureStageFolders(folders: Folders) {
  const projects = await findFolder(driveId(), DRIVE_PROJECTS_FOLDER);
  if (!projects) throw new Error(`folder "${DRIVE_PROJECTS_FOLDER}" is missing`);
  for (const { name, id, rename } of planStatusFolders(await listFolders(projects.id))) {
    if (id && rename) await renameFile(id, name);
    folders.set(stageKey(name), id ?? (await createFolder(projects.id, name)).id);
  }
}

async function statusFolderId(folders: Folders, stage: string): Promise<string> {
  const key = stageKey(driveStatusFolder(stage) ?? DRIVE_FIRST_STATUS);
  if (!folders.has(key)) await ensureStageFolders(folders);
  return folders.get(key)!;
}

async function projectFolderId(folders: Folders, projectId: string): Promise<string> {
  const known = folders.get(projectId);
  if (known) return known;
  const project = await prisma.customerProject.findUnique({ where: { id: projectId } });
  if (!project) throw new FinalProblem("This project no longer exists in modusys.");
  let id = project.driveFolderId;
  if (id) {
    const folder = await getFile(id);
    if (!folder || folder.trashed) {
      throw new FinalProblem(FOLDER_DELETED);
    }
  } else {
    const customer = await prisma.customer.findUnique({
      where: { id: project.customerId },
      select: { name: true, srNo: true, customerCode: true, stage: true },
    });
    if (!customer) throw new FinalProblem("This customer no longer exists in modusys.");
    const home = await statusFolderId(folders, customer.stage);
    const folder =
      (await listFolder(home)).find((f) => f.appProperties?.[PROJECT_MARK] === projectId) ??
      (await findFolderByProperty(PROJECT_MARK, projectId)) ??
      (await createFolder(home, driveProjectFolderName(customer, project.name), { [PROJECT_MARK]: projectId }));
    if (!folder.parents?.includes(home)) await moveFile(folder.id, folder.parents ?? [], home);
    id = folder.id;
    await prisma.customerProject.update({ where: { id: projectId }, data: { driveFolderId: id } });
  }
  folders.set(projectId, id);
  return id;
}

async function copyToDrive(job: Claimed, folders: Folders): Promise<string | null> {
  const file = await prisma.taskFile.findFirst({ where: { driveJobId: job.id }, orderBy: { createdAt: "asc" } });
  if (!file) return null;
  const path = driveFolderPath(file.docType, file.product);
  if (!path) throw new FinalProblem("This file has no file type, so modusys can't pick a folder.");
  await assertRightDrive();
  let folder = await projectFolderId(folders, job.projectId);
  for (const name of path) folder = await folderInside(folders, folder, name);
  const there = await listFolder(folder);
  const already = there.find((f) => f.appProperties?.[JOB_MARK] === job.id);
  if (already) return already.id;
  const name = driveFileName(
    { name: file.name, type: file.type as FileKind, addedAt: file.createdAt },
    drivePhotoLabel(file.docType, file.product),
    there.map((f) => f.name),
  );
  const mime = taskFileMime(file.name) ?? "application/octet-stream";
  return (await uploadFromStorage(folder, name, file.key, file.sizeBytes, mime, { [JOB_MARK]: job.id })).id;
}

async function placeFolder(job: Claimed, folders: Folders) {
  const project = await prisma.customerProject.findUnique({ where: { id: job.projectId } });
  if (!project?.driveFolderId) return;
  const customer = await prisma.customer.findUnique({
    where: { id: project.customerId },
    select: { id: true, name: true, srNo: true, customerCode: true, stage: true },
  });
  if (!customer) return;
  await assertRightDrive();
  const folder = await getFile(project.driveFolderId);
  if (!folder || folder.trashed) throw new FinalProblem(FOLDER_DELETED);
  if (job.kind === "rename") {
    const name = driveProjectFolderName(customer, project.name);
    if (folder.name !== name) await renameFile(folder.id, name);
    return;
  }
  if (!driveStatusFolder(customer.stage) || (await newestProject(prisma, customer.id))?.id !== project.id) return;
  const home = await statusFolderId(folders, customer.stage);
  if (!folder.parents?.includes(home)) await moveFile(folder.id, folder.parents ?? [], home);
}

async function ensureTree(folders: Folders, parent: string, tree: FolderTree, isNew = false) {
  const names = Object.keys(tree);
  if (names.length === 0) return;
  const there = isNew ? [] : await listFolders(parent);
  for (const name of names) {
    const found = there.find((f) => sameFolderName(f.name, name));
    const id = found?.id ?? (await createFolder(parent, name)).id;
    folders.set(`${parent}/${name}`, id);
    await ensureTree(folders, id, tree[name], !found);
  }
}

async function addFolder(job: Claimed, folders: Folders): Promise<boolean> {
  const project = await prisma.customerProject.findUnique({ where: { id: job.projectId }, select: { customerId: true } });
  const customer = project && (await prisma.customer.findFirst({ where: { id: project.customerId, deletedAt: null }, select: { stage: true } }));
  if (!customer) return false;
  await assertRightDrive();
  const folder = await projectFolderId(folders, job.projectId);
  if (job.kind === "folder") return true;
  if (!wantsSubfolders(customer.stage)) return false;
  await ensureTree(folders, folder, DRIVE_CUSTOMER_FOLDERS);
  return true;
}

async function addSharedFolders(folders: Folders): Promise<boolean> {
  await assertRightDrive();
  await ensureTree(folders, driveId(), DRIVE_SHARED_FOLDERS);
  return true;
}

async function addStageFolders(folders: Folders): Promise<boolean> {
  await assertRightDrive();
  await ensureStageFolders(folders);
  return true;
}

async function folderJob(job: Claimed, folders: Folders): Promise<boolean> {
  if (job.kind === "shared") return addSharedFolders(folders);
  if (job.kind === "stages") return addStageFolders(folders);
  if (job.kind === "folder" || job.kind === "subfolders") return addFolder(job, folders);
  await placeFolder(job, folders);
  return true;
}

async function work(job: Claimed, folders: Folders): Promise<boolean> {
  const timer = setInterval(() => void beat(job).catch(() => {}), BEAT_MS);
  try {
    if (job.kind !== "copy") {
      if (await folderJob(job, folders)) await prisma.driveJob.updateMany({ where: mine(job), data: { status: "done", lastError: "" } });
      else await prisma.driveJob.deleteMany({ where: mine(job) });
      return true;
    }
    const driveFileId = await copyToDrive(job, folders);
    if (driveFileId) await prisma.driveJob.updateMany({ where: mine(job), data: { status: "done", driveFileId, lastError: "" } });
    else await prisma.driveJob.deleteMany({ where: mine(job) });
    return true;
  } catch (e) {
    const err = e as Error & { cause?: { code?: string } };
    console.error(`[drive] ${job.kind} ${job.id} try ${job.tries} failed:`, err?.message, err?.cause?.code ?? "");
    if (e instanceof FinalProblem) await giveBack(job, e.message, null);
    else await giveBack(job, job.kind === "copy" ? "Google Drive could not take the file." : "Google Drive could not update the folder.", driveRetryMinutes(job.tries));
    return false;
  } finally {
    clearInterval(timer);
  }
}

async function drain() {
  try {
    do {
      shared.driveAgain = false;
      let folders: Folders = new Map();
      for (let job = await claimNext(); job; job = await claimNext()) {
        if (!(await work(job, folders))) folders = new Map();
      }
    } while (shared.driveAgain);
  } finally {
    shared.driveRun = undefined;
  }
}

export function runDriveJobs(): Promise<void> {
  if (shared.driveRun) shared.driveAgain = true;
  else shared.driveRun = drain();
  return shared.driveRun;
}

export function startDriveJobs() {
  if (!driveReady()) return;
  after(() => runDriveJobs().catch((e) => console.error("[drive] run failed:", (e as Error)?.message)));
}

export async function retryDriveJobs(which: { id: string } | { projectId: string; kind: { not: "copy" } }) {
  await prisma.driveJob.updateMany({
    where: { ...which, status: { in: ["failed", "waiting"] } },
    data: { status: "waiting", tries: 0, lastError: "", nextTryAt: new Date() },
  });
}

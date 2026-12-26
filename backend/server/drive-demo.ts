import "server-only";
import { after } from "next/server";
import { prisma } from "./prisma";
import {
  createFolder,
  driveId,
  driveReady,
  ensureFolder,
  findFolder,
  findFolderByProperty,
  listFolder,
  moveFile,
  storageMark,
  uploadFromStorage,
} from "./google-drive";
import { DRIVE_PROJECTS_FOLDER, driveFileName, driveFolderPath, driveProjectFolderName, driveStatusFolder } from "@shared/drive-folders";
import { taskFileMime, type FileKind } from "@shared/file-types";

const CUSTOMER_MARK = "modusysCustomer";
const DEMO_PROJECT = "Test Project";
const DEMO_PRODUCT = "Kitchen";

type StoredFile = { name: string; type: string; key: string; sizeBytes: number; createdAt: Date };

const isDemoCustomer = (id: string | null | undefined): id is string =>
  Boolean(id && driveReady() && id === process.env.DRIVE_DEMO_CUSTOMER_ID?.trim());

const shared = globalThis as unknown as { driveQueue?: Promise<unknown> };

function runInOrder(label: string, job: () => Promise<void>) {
  after(() => {
    const next = (shared.driveQueue ?? Promise.resolve())
      .then(job)
      .catch((e) => console.error(`[drive] ${label} failed:`, (e as Error)?.message, (e as { cause?: { code?: string } })?.cause?.code ?? ""));
    shared.driveQueue = next;
    return next;
  });
}

async function statusFolderId(stage: string): Promise<string | null> {
  const name = driveStatusFolder(stage);
  if (!name) return null;
  const projects = await findFolder(driveId(), DRIVE_PROJECTS_FOLDER);
  const status = projects && (await findFolder(projects.id, name));
  if (!status) throw new Error(`Drive folder "${DRIVE_PROJECTS_FOLDER} / ${name}" is missing`);
  return status.id;
}

async function placeCustomerFolder(customerId: string, create: boolean): Promise<string | null> {
  const customer = await prisma.customer.findFirst({
    where: { id: customerId, deletedAt: null },
    select: { name: true, srNo: true, customerCode: true, stage: true },
  });
  if (!customer) return null;
  const existing = await findFolderByProperty(CUSTOMER_MARK, customerId);
  if (!existing && !create) return null;
  const home = await statusFolderId(existing ? customer.stage : driveStatusFolder(customer.stage) ? customer.stage : "inquiry-in-process");
  if (!existing) {
    const made = await createFolder(home!, driveProjectFolderName(customer, DEMO_PROJECT), { [CUSTOMER_MARK]: customerId });
    return made.id;
  }
  if (home && !existing.parents?.includes(home)) await moveFile(existing.id, existing.parents ?? [], home);
  return existing.id;
}

async function copyFile(root: string, file: StoredFile) {
  const kind = file.type as FileKind;
  let folder = root;
  for (const name of driveFolderPath(kind === "document" ? "design" : "measurement", DEMO_PRODUCT)) folder = (await ensureFolder(folder, name)).id;
  const there = await listFolder(folder);
  if (there.some((f) => f.appProperties?.modusysFile === storageMark(file.key))) return;
  const name = driveFileName({ name: file.name, type: kind, addedAt: file.createdAt }, DEMO_PRODUCT, there.map((f) => f.name));
  await uploadFromStorage(folder, name, file.key, file.sizeBytes, taskFileMime(file.name) ?? "application/octet-stream");
}

export function copyTaskFilesToDrive(customerId: string | null | undefined, files: StoredFile[]) {
  if (!isDemoCustomer(customerId) || files.length === 0) return;
  runInOrder("copy", async () => {
    const root = await placeCustomerFolder(customerId, true);
    if (!root) return;
    for (const f of files) await copyFile(root, f);
  });
}

export function moveCustomerInDrive(customerId: string | null | undefined) {
  if (!isDemoCustomer(customerId)) return;
  runInOrder("move", async () => {
    await placeCustomerFolder(customerId, false);
  });
}

import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { customersWithoutFolder } from "./customer-projects";
import { driveReady } from "./google-drive";
import { shortAddress } from "@shared/customer-address";
import { groupByStatusFolder } from "@shared/drive-folders";
import { DRIVE_OFF, toDriveSettings, type DriveSettings, type DriveSettingsView } from "@shared/drive-settings";

export const DRIVE_SETTINGS_ID = "singleton";

export const getDriveSettings = async (db: Prisma.TransactionClient): Promise<DriveSettings> =>
  toDriveSettings(await db.driveSettings.findUnique({ where: { id: DRIVE_SETTINGS_ID }, select: { mode: true, customerIds: true } }));

export const getDriveUse = async () => (driveReady() ? getDriveSettings(prisma) : DRIVE_OFF);

export async function driveJobCounts() {
  const rows = await prisma.driveJob.groupBy({ by: ["status"], where: { status: { not: "done" } }, _count: true });
  return Object.fromEntries(rows.map((r) => [r.status, r._count]));
}

export async function viewDriveSettings(): Promise<DriveSettingsView> {
  const [settings, jobs] = await Promise.all([getDriveSettings(prisma), driveJobCounts()]);
  const [customers, missing] = await Promise.all([
    prisma.customer.findMany({ where: { id: { in: settings.customerIds }, deletedAt: null }, orderBy: { name: "asc" } }),
    customersWithoutFolder(prisma, settings),
  ]);
  return {
    mode: settings.mode,
    customers: customers.map((c) => ({ id: c.id, name: c.name, hint: shortAddress(c) })),
    ready: driveReady(),
    jobs: { waiting: (jobs.waiting ?? 0) + (jobs.running ?? 0), paused: jobs.paused ?? 0, failed: jobs.failed ?? 0 },
    toAdd: groupByStatusFolder(missing),
  };
}

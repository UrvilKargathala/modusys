import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@backend/server/prisma";
import { requireRole } from "@backend/server/require-user";
import { logAudit } from "@backend/server/audit";
import { saveDriveSettings, startDriveJobs } from "@backend/server/drive-jobs";
import { viewDriveSettings } from "@backend/server/drive-settings";
import { DRIVE_MODES, driveModeText, driveSettingsProblem, type DriveSettings } from "@shared/drive-settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({ mode: z.enum(DRIVE_MODES), customerIds: z.array(z.string().min(1).max(60)).max(1000) });

export async function GET() {
  const auth = await requireRole(["super-admin"]);
  if (auth.response) return auth.response;
  return NextResponse.json(await viewDriveSettings());
}

export async function PUT(req: Request) {
  const auth = await requireRole(["super-admin"]);
  if (auth.response) return auth.response;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Pick Off, Chosen customers or Everyone" }, { status: 400 });
  const found = await prisma.customer.findMany({
    where: { id: { in: parsed.data.customerIds }, deletedAt: null },
    select: { id: true, name: true },
  });
  const next: DriveSettings = { mode: parsed.data.mode, customerIds: found.map((c) => c.id) };
  const problem = driveSettingsProblem(next);
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });
  const before = await saveDriveSettings(next);
  startDriveJobs();
  void logAudit({
    action: "DRIVE_SETTING_UPDATED",
    actor: { id: auth.user.id, email: auth.user.email, name: auth.user.name },
    details: { from: driveModeText[before.mode].label, to: driveModeText[next.mode].label, customers: found.map((c) => c.name) },
    req,
  });
  return NextResponse.json(await viewDriveSettings());
}

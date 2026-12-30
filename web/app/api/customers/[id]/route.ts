import { NextResponse } from "next/server";
import { prisma } from "@backend/server/prisma";
import { serializeCustomer } from "@backend/server/serialize";
import { requireUser, requireRole } from "@backend/server/require-user";
import { logAudit } from "@backend/server/audit";
import { queueDriveMove, queueDriveRename, startDriveJobs } from "@backend/server/drive-jobs";
import { isRetiredStage } from "@shared/constants/pipelineStages";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const { id } = await params;
  const c = await prisma.customer.findUnique({ where: { id } });
  if (!c) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(serializeCustomer(c));
}

export async function PATCH(req: Request, { params }: Ctx) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const { id } = await params;
  const b = await req.json();
  const data: Record<string, unknown> = {};
  for (const k of ["name","prefix","firstName","lastName","customerCode","mobile","email","gst","address","city","state","postcode","birthdayMonth","birthdayDay","birthdayYear","stage","assignee","daysInStage","finalOfferLakh"] as const) {
    if (b[k] !== undefined) data[k] = b[k];
  }
  if (Array.isArray(b.completedStages)) {
    data.completedStages = [...new Set(b.completedStages.filter((x: unknown): x is string => typeof x === "string" && x.length > 0 && x.length < 100))];
  }
  if (b.architectId !== undefined) data.architectId = b.architectId || null;
  if (b.siteManagerId !== undefined) data.siteManagerId = b.siteManagerId || null;
  if (b.firstName !== undefined || b.lastName !== undefined) {
    const first = (b.firstName ?? "").trim();
    const last = (b.lastName ?? "").trim();
    const composed = [first, last].filter(Boolean).join(" ");
    if (composed) data.name = composed;
  }
  if (b.deletedAt !== undefined) {
    if (auth.user.role !== "super-admin") {
      return NextResponse.json({ error: "Only a super admin can delete or restore a customer" }, { status: 403 });
    }
    data.deletedAt = b.deletedAt === null ? null : new Date(b.deletedAt);
  }
  if (typeof b.stage === "string" && isRetiredStage(b.stage)) {
    const current = await prisma.customer.findUnique({ where: { id }, select: { stage: true } });
    if (current?.stage !== b.stage) {
      return NextResponse.json({ error: "This stage is no longer used. Pick another one." }, { status: 400 });
    }
  }
  if (b.stage !== undefined || b.touch) data.lastActivity = new Date();
  const { c, folderChanged } = await prisma.$transaction(async (tx) => {
    const [before] = await tx.$queryRaw<{ stage: string; name: string; customerCode: string }[]>`
      SELECT "stage", "name", "customerCode" FROM "Customer" WHERE "id" = ${id} FOR UPDATE`;
    const after = await tx.customer.update({ where: { id }, data });
    const moved = before?.stage !== after.stage;
    const renamed = before?.name !== after.name || before?.customerCode !== after.customerCode;
    if (moved) await queueDriveMove(tx, after, auth.user.id);
    if (renamed) await queueDriveRename(tx, id);
    return { c: after, folderChanged: moved || renamed };
  });
  if (folderChanged) startDriveJobs();
  void logAudit({
    action: "CUSTOMER_UPDATED",
    actor: { id: auth.user.id, email: auth.user.email, name: auth.user.name },
    target: { type: "CUSTOMER", id: c.id, label: `${c.name}${c.city ? ` — ${c.city}` : ""}` },
    details: { fields: Object.keys(data) },
    req,
  });
  return NextResponse.json(serializeCustomer(c));
}

export async function DELETE(req: Request, { params }: Ctx) {
  const auth = await requireRole(["super-admin"]);
  if (auth.response) return auth.response;
  const { id } = await params;
  const c = await prisma.customer.findUnique({ where: { id } });
  await prisma.customer.update({ where: { id }, data: { deletedAt: new Date() } });
  void logAudit({
    action: "CUSTOMER_DELETED",
    actor: { id: auth.user.id, email: auth.user.email, name: auth.user.name },
    target: { type: "CUSTOMER", id, label: c ? `${c.name}${c.city ? ` — ${c.city}` : ""}` : id },
    req,
  });
  return NextResponse.json({ ok: true });
}

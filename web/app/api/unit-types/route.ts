import { NextResponse } from "next/server";
import { prisma } from "@backend/server/prisma";
import { readBulkRows, replaceCollection, toDate } from "@backend/server/bulk";
import { requireUser, requireRole } from "@backend/server/require-user";
import { logAudit } from "@backend/server/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const items = await prisma.unitType.findMany({ orderBy: { createdAt: "asc" } });
  return NextResponse.json(items.map((u) => ({
    id: u.id, name: u.name, shortCode: u.shortCode, active: u.active,
    categoryId: u.categoryId, brandId: u.brandId, description: u.description,
    cabinetTypeLinks: u.cabinetTypeLinks, components: u.components,
    externalFinishes: u.externalFinishes, otherPanels: u.otherPanels, hardware: u.hardware, countComponents: u.countComponents,
    deleted: u.deleted, createdAt: u.createdAt.toISOString(),
  })));
}

export async function PUT(req: Request) {
  const auth = await requireRole(["super-admin", "admin"]);
  if (auth.response) return auth.response;
  const rows = await readBulkRows(req);
  if (rows instanceof Response) return rows;
  await replaceCollection(prisma.unitType, rows.map((r) => ({
    id: String(r.id), name: String(r.name), shortCode: String(r.shortCode), active: Boolean(r.active),
    categoryId: String(r.categoryId ?? ""), brandId: String(r.brandId ?? ""), description: String(r.description ?? ""),
    cabinetTypeLinks: (r.cabinetTypeLinks ?? []) as object[], components: (r.components ?? []) as object[],
    externalFinishes: (r.externalFinishes ?? []) as object[], otherPanels: (r.otherPanels ?? []) as object[],
    hardware: (r.hardware ?? []) as object[], countComponents: r.countComponents !== false, deleted: Boolean(r.deleted), createdAt: toDate(r.createdAt),
  })));
  void logAudit({
    action: "UNIT_TYPE_UPDATED",
    actor: { id: auth.user.id, email: auth.user.email, name: auth.user.name },
    target: { type: "UNIT_TYPE", id: "collection", label: `${rows.length} unit type(s)` },
    details: { count: rows.length },
    req,
  });
  return NextResponse.json({ ok: true });
}

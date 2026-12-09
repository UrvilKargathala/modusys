import { NextResponse } from "next/server";
import { prisma } from "@backend/server/prisma";
import { serializeVendor } from "@backend/server/serialize";
import { requireRole } from "@backend/server/require-user";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };
const ROLES = ["super-admin", "admin"];

export async function PATCH(req: Request, { params }: Ctx) {
  const auth = await requireRole(ROLES);
  if (auth.response) return auth.response;
  const { id } = await params;
  const b = await req.json();
  const data: Record<string, unknown> = {};
  for (const k of ["name", "address", "city", "state"] as const) {
    if (b[k] !== undefined) data[k] = b[k];
  }
  if (b.gst !== undefined) data.gst = String(b.gst).trim().toUpperCase();
  if (Array.isArray(b.contacts)) {
    data.contacts = (b.contacts as { name?: string; phone?: string }[])
      .map((x) => ({ name: String(x.name ?? "").trim(), phone: String(x.phone ?? "").trim() }))
      .filter((x) => x.name || x.phone);
  }
  if (b.code !== undefined) data.code = String(b.code).trim();
  for (const k of ["category", "area", "salesPerson"] as const) if (b[k] !== undefined) data[k] = String(b[k]).trim();
  if (Array.isArray(b.emails)) data.emails = (b.emails as unknown[]).map((x) => String(x ?? "").trim()).filter(Boolean);
  if (b.deletedAt !== undefined) {
    if (auth.user.role !== "super-admin") {
      return NextResponse.json({ error: "Only a super admin can delete or restore a vendor" }, { status: 403 });
    }
    data.deletedAt = b.deletedAt === null ? null : new Date(b.deletedAt);
  }
  if (data.name !== undefined && !String(data.name).trim()) {
    return NextResponse.json({ error: "Vendor name is required" }, { status: 400 });
  }
  const vendor = await prisma.vendor.update({ where: { id }, data });
  return NextResponse.json(serializeVendor(vendor));
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const auth = await requireRole(["super-admin"]);
  if (auth.response) return auth.response;
  const { id } = await params;
  await prisma.vendor.update({ where: { id }, data: { deletedAt: new Date() } });
  return NextResponse.json({ ok: true });
}

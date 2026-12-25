import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@backend/server/prisma";
import { requireUser } from "@backend/server/require-user";
import { serializeLeadFile } from "@backend/server/serialize";
import { LeadInputError, updateLead } from "@backend/server/leads";
import { leadLostReasonKeys, leadStatusKeys, leadWantKeys } from "@shared/constants/leads";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const { id } = await params;
  const lead = await prisma.lead.findFirst({ where: { id, deletedAt: null }, include: { events: { orderBy: { createdAt: "desc" } }, files: { orderBy: { createdAt: "asc" } } } });
  if (!lead) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ lead: { ...lead, files: lead.files.map(serializeLeadFile) } });
}

const Patch = z.object({
  status: z.enum(leadStatusKeys as [string, ...string[]]).optional(),
  ownerId: z.string().nullable().optional(),
  lostReason: z.union([z.literal(""), z.enum(leadLostReasonKeys as [string, ...string[]])]).optional(),
  name: z.string().max(120).optional(),
  phone: z.string().max(30).optional(),
  email: z.union([z.literal(""), z.string().trim().email().max(160)]).optional(),
  area: z.string().max(120).optional(),
  wants: z.array(z.enum(leadWantKeys as [string, ...string[]])).max(10).optional(),
  message: z.string().max(4000).optional(),
  receivedAt: z.string().datetime().optional(),
});

export async function PATCH(req: Request, { params }: Ctx) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const { id } = await params;
  const parsed = Patch.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  const { receivedAt, status, ...rest } = parsed.data;
  try {
    const lead = await updateLead(id, { ...rest, status: status as never, receivedAt: receivedAt ? new Date(receivedAt) : undefined }, auth.user);
    if (!lead) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ lead });
  } catch (e) {
    if (e instanceof LeadInputError) return NextResponse.json({ error: e.message }, { status: 400 });
    throw e;
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  if (auth.user.role !== "super-admin") return NextResponse.json({ error: "Only Super Admin can delete leads" }, { status: 403 });
  const { id } = await params;
  const r = await prisma.lead.updateMany({ where: { id, deletedAt: null }, data: { deletedAt: new Date() } });
  if (!r.count) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}

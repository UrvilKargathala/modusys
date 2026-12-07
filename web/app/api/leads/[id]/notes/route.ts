import { NextResponse } from "next/server";
import { prisma } from "@backend/server/prisma";
import { requireUser } from "@backend/server/require-user";

export const dynamic = "force-dynamic";

// Internal note on a lead (team only, never sent to the customer).
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const { id } = await params;
  const b = await req.json().catch(() => ({}));
  const text = typeof b?.text === "string" ? b.text.trim().slice(0, 4000) : "";
  if (!text) return NextResponse.json({ error: "Note is empty" }, { status: 400 });
  const exists = await prisma.lead.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
  if (!exists) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const [event] = await prisma.$transaction([
    prisma.leadEvent.create({ data: { leadId: id, kind: "note", text, userId: auth.user.id } }),
    prisma.lead.update({ where: { id }, data: { lastActivity: new Date() } }),
  ]);
  return NextResponse.json({ event }, { status: 201 });
}

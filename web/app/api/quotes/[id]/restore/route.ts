import { NextResponse } from "next/server";
import { prisma } from "@backend/server/prisma";
import { requireRole } from "@backend/server/require-user";
import { logAudit } from "@backend/server/audit";
import { QUOTE_BIN_ROLES } from "@backend/server/quote-bin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Ctx) {
  const auth = await requireRole(QUOTE_BIN_ROLES);
  if (auth.response) return auth.response;
  const { id } = await params;
  const quote = await prisma.quote.findUnique({ where: { id }, select: { quoteNumber: true, deletedAt: true } });
  if (!quote) return NextResponse.json({ error: "Quote not found" }, { status: 404 });
  if (!quote.deletedAt) return NextResponse.json({ ok: true, alreadyLive: true });

  const restored = await prisma.quote.update({ where: { id }, data: { deletedAt: null, deletedById: null } });
  void logAudit({
    action: "QUOTE_RESTORED",
    actor: { id: auth.user.id, email: auth.user.email, name: auth.user.name },
    target: { type: "QUOTE", id, label: quote.quoteNumber },
    req,
  });
  return NextResponse.json({ ...restored, createdAt: restored.createdAt.toISOString(), updatedAt: restored.updatedAt.toISOString() });
}

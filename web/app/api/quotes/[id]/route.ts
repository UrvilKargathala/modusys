import { NextResponse } from "next/server";
import { prisma } from "@backend/server/prisma";
import { quoteNoReader } from "@backend/server/quote-no";
import { requireRole } from "@backend/server/require-user";
import { logAudit } from "@backend/server/audit";
import { QUOTE_BIN_ROLES } from "@backend/server/quote-bin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function DELETE(req: Request, { params }: Ctx) {
  const auth = await requireRole(QUOTE_BIN_ROLES);
  if (auth.response) return auth.response;
  const { id } = await params;
  const quote = await prisma.quote.findUnique({ where: { id }, select: { quoteNumber: true, productTypeId: true, deletedAt: true } });
  if (!quote) return NextResponse.json({ error: "Quote not found" }, { status: 404 });
  if (quote.deletedAt) return NextResponse.json({ ok: true, alreadyDeleted: true });

  const [requirementOrder, purchaseOrders] = await Promise.all([
    prisma.procurementQuote.findUnique({ where: { quoteId: id }, select: { id: true } }),
    prisma.purchaseOrder.count({ where: { quoteId: id, deletedAt: null } }),
  ]);
  if (requirementOrder || purchaseOrders > 0) {
    const what = [requirementOrder ? "a Requirement Order" : "", purchaseOrders > 0 ? "purchase orders" : ""].filter(Boolean).join(" and ");
    return NextResponse.json(
      { error: `${(await quoteNoReader())(quote)} has ${what}, so it can't be deleted. Cancel it instead.`, code: "QUOTE_IN_USE" },
      { status: 409 }
    );
  }

  await prisma.quote.update({ where: { id }, data: { deletedAt: new Date(), deletedById: auth.user.id } });
  void logAudit({
    action: "QUOTE_DELETED",
    actor: { id: auth.user.id, email: auth.user.email, name: auth.user.name },
    target: { type: "QUOTE", id, label: quote.quoteNumber },
    req,
  });
  return NextResponse.json({ ok: true });
}

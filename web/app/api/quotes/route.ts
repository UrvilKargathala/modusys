import { NextResponse } from "next/server";
import { prisma } from "@backend/server/prisma";
import { quoteNoReader } from "@backend/server/quote-no";
import { requireRole, requireUser } from "@backend/server/require-user";
import { logAudit } from "@backend/server/audit";
import { joinYearOfNewWork } from "@backend/server/years";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function serialize(q: Record<string, unknown> & { createdAt: Date; updatedAt: Date }) {
  return { ...q, createdAt: q.createdAt.toISOString(), updatedAt: q.updatedAt.toISOString() };
}

export async function GET() {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const quotes = await prisma.quote.findMany({ where: { deletedAt: null }, orderBy: { createdAt: "desc" } });
  return NextResponse.json(quotes.map(serialize));
}

export async function POST(req: Request) {
  const auth = await requireRole(["super-admin", "admin"]);
  if (auth.response) return auth.response;
  const b = await req.json();

  if (typeof b.id !== "string" || !b.id) return NextResponse.json({ error: "Quote id is required" }, { status: 400 });
  const existing = await prisma.quote.findUnique({ where: { id: b.id } });
  if (existing?.deletedAt) {
    return NextResponse.json(
      { error: `${(await quoteNoReader())(existing)} was deleted. Restore it from Deleted Quotes first.`, code: "QUOTE_DELETED" },
      { status: 409 }
    );
  }

  const data = {
    quoteNumber: b.quoteNumber, date: b.date ?? "", customerId: b.customerId ?? null,
    architectId: b.architectId ?? null, revision: b.revision ?? 0,
    propertyTypeId: b.propertyTypeId ?? "", salesExecutiveId: b.salesExecutiveId ?? "",
    designerId: b.designerId ?? "", siteEngineerId: b.siteEngineerId ?? "",
    productTypeId: b.productTypeId ?? "",
    status: b.status ?? "draft", markupMultiplier: b.markupMultiplier ?? 1,
    materialDescriptionId: b.materialDescriptionId ?? "", shutterFinishId: b.shutterFinishId ?? "",
    shutterFinishThicknessId: b.shutterFinishThicknessId ?? "",
    shutterFinishRawMaterialId: b.shutterFinishRawMaterialId ?? "",
    shutterFinishInternalColourId: b.shutterFinishInternalColourId ?? "",
    shutterFinishExternalColourId: b.shutterFinishExternalColourId ?? "",
    ...(Array.isArray(b.shutterFinishes) && { shutterFinishes: b.shutterFinishes }),
    handleTypeId: b.handleTypeId ?? "", hingesTypeId: b.hingesTypeId ?? "",
    clientResponsibilityId: b.clientResponsibilityId ?? "",
    tandemDrawerTypeId: b.tandemDrawerTypeId ?? "",
    units: b.units ?? [],
    specialDiscountPct: b.specialDiscountPct ?? 0,
    installationFreightIncluded: b.installationFreightIncluded ?? true,
    installationFreightCost: b.installationFreightCost ?? 0,
    remark: b.remark ?? "",
    finishOptions: b.finishOptions ?? [],
  };
  const quote = await prisma.quote.upsert({
    where: { id: b.id }, create: { id: b.id, ...data }, update: data,
  });
  await joinYearOfNewWork(quote.date, quote.customerId, quote.architectId).catch(() => undefined);

  const h = b.history && typeof b.history === "object" ? b.history : null;
  const history = h
    ? {
        remarks: String(h.remarks ?? "").slice(0, 2000),
        changes: (Array.isArray(h.changes) ? h.changes : []).slice(0, 300).map((c: unknown) => String(c).slice(0, 500)),
      }
    : null;

  const actor = { id: auth.user.id, email: auth.user.email, name: auth.user.name };
  if (!existing) {
    void logAudit({
      action: "QUOTE_CREATED",
      actor,
      target: { type: "QUOTE", id: quote.id, label: quote.quoteNumber },
      req,
    });
  } else {
    if (existing.status !== quote.status) {
      void logAudit({
        action: "QUOTE_STATUS_CHANGED",
        actor,
        target: { type: "QUOTE", id: quote.id, label: quote.quoteNumber },
        details: { field: "status", from: existing.status, to: quote.status },
        req,
      });
    }
    if (history || existing.status === quote.status) {
      void logAudit({
        action: "QUOTE_UPDATED",
        actor,
        target: { type: "QUOTE", id: quote.id, label: quote.quoteNumber },
        details: history,
        req,
      });
    }
  }

  return NextResponse.json(serialize(quote), { status: 201 });
}

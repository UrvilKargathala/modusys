import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@backend/server/prisma";
import { requireUser } from "@backend/server/require-user";
import { rateLimit } from "@backend/server/rate-limit";
import { verifyLeadApiKey } from "@backend/server/lead-api-keys";
import { intakeLeadWithRetry, logIntake } from "@backend/server/leads";
import { leadSourceKeys, leadWantKeys, type LeadSource } from "@shared/constants/leads";

export const dynamic = "force-dynamic";

// Leads board: every live lead (newest activity first).
export async function GET() {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const leads = await prisma.lead.findMany({
    where: { deletedAt: null },
    orderBy: { lastActivity: "desc" },
    take: 2000,
  });
  return NextResponse.json({ leads });
}

// Quick add (L4): a signed-in user records a call, WhatsApp, walk-in...
// Goes through intakeLead, so the same number merges into the open lead.
const QuickAdd = z
  .object({
    source: z.enum(leadSourceKeys as [string, ...string[]]),
    phone: z.string().max(30).default(""),
    email: z.union([z.literal(""), z.string().trim().email().max(160)]).default(""),
    name: z.string().max(120).default(""),
    area: z.string().max(120).default(""),
    wants: z.array(z.enum(leadWantKeys as [string, ...string[]])).max(10).default([]),
    message: z.string().max(4000).default(""),
    receivedAt: z.string().datetime().optional(),
    mergeIntoId: z.string().max(64).optional(),
  })
  .refine((v) => v.phone.replace(/\D/g, "").length >= 10 || v.email, { message: "Phone or email is needed" });

export async function POST(req: Request) {
  if (req.headers.has("x-api-key")) return apiKeyPost(req);
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const parsed = QuickAdd.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  }
  const { receivedAt, source, ...rest } = parsed.data;
  const at = receivedAt ? new Date(receivedAt) : new Date();
  if (at.getTime() > Date.now() + 5 * 60_000) return NextResponse.json({ error: "Received at is in the future" }, { status: 400 });
  const result = await intakeLeadWithRetry({ ...rest, source: source as LeadSource, receivedAt: at }, { userId: auth.user.id });
  void logIntake({ route: "quick-add", status: result.result === "created" ? 201 : 200, outcome: result.result, leadId: result.leadId });
  const lead = await prisma.lead.findUnique({ where: { id: result.leadId } });
  return NextResponse.json({ lead, result: result.result }, { status: result.result === "created" ? 201 : 200 });
}

// L6: other tools (ad forms via Zapier, landing pages...) with an X-API-Key.
// Same fields and the same intakeLead duplicate check; no user, no mergeIntoId.
// Replies as the spec names them: 201 { ticket_id, result }, 400, 401, 429.
async function apiKeyPost(req: Request) {
  const key = await verifyLeadApiKey(req.headers.get("x-api-key"));
  if (!key) {
    void logIntake({ route: "api", status: 401, outcome: "rejected" });
    return NextResponse.json({ error: "Invalid or revoked API key" }, { status: 401 });
  }
  const limit = rateLimit(`lead-api:${key.id}`, 60, 60_000);
  if (!limit.ok) {
    void logIntake({ route: "api", keyId: key.id, status: 429, outcome: "rejected" });
    return NextResponse.json(
      { error: "Too many requests (60 a minute per key)" },
      { status: 429, headers: { "Retry-After": String(Math.ceil(limit.retryAfterMs / 1000)) } },
    );
  }
  const parsed = QuickAdd.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success || parsed.data.mergeIntoId) {
    void logIntake({ route: "api", keyId: key.id, status: 400, outcome: "rejected" });
    const error = parsed.success ? "mergeIntoId is not accepted here" : (parsed.error.issues[0]?.message ?? "Invalid input");
    return NextResponse.json({ error }, { status: 400 });
  }
  const { receivedAt, source, mergeIntoId: _m, ...rest } = parsed.data;
  const at = receivedAt ? new Date(receivedAt) : new Date();
  if (at.getTime() > Date.now() + 5 * 60_000) {
    void logIntake({ route: "api", keyId: key.id, status: 400, outcome: "rejected" });
    return NextResponse.json({ error: "receivedAt is in the future" }, { status: 400 });
  }
  try {
    const result = await intakeLeadWithRetry({ ...rest, source: source as LeadSource, receivedAt: at });
    void logIntake({ route: "api", keyId: key.id, status: 201, outcome: result.result, leadId: result.leadId });
    return NextResponse.json({ ticket_id: result.leadId, result: result.result }, { status: 201 });
  } catch {
    void logIntake({ route: "api", keyId: key.id, status: 500, outcome: "error" });
    return NextResponse.json({ error: "Could not save the lead" }, { status: 500 });
  }
}

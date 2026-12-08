import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { pollEmailLeads } from "@backend/server/lead-email-intake";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Every 5 minutes (Coolify scheduled task): new info@ mails → Leads (L5).
// POST + "Authorization: Bearer $CRON_SECRET". Fails closed without CRON_SECRET.
function authorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

export async function POST(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const r = await pollEmailLeads();
    console.log(`[Modusys] cron:leads-email — ${JSON.stringify(r)}`);
    return NextResponse.json({ ok: true, ...r });
  } catch (e) {
    console.error("[Modusys] cron:leads-email failed:", e instanceof Error ? e.message : e);
    return NextResponse.json({ ok: false, error: "Email intake failed" }, { status: 500 });
  }
}

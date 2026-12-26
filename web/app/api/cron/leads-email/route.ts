import { NextRequest, NextResponse } from "next/server";
import { cronAuthorized } from "@backend/server/cron-auth";
import { pollEmailLeads } from "@backend/server/lead-email-intake";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  if (!cronAuthorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const r = await pollEmailLeads();
    console.log(`[Modusys] cron:leads-email — ${JSON.stringify(r)}`);
    return NextResponse.json({ ok: true, ...r });
  } catch (e) {
    console.error("[Modusys] cron:leads-email failed:", e instanceof Error ? e.message : e);
    return NextResponse.json({ ok: false, error: "Email intake failed" }, { status: 500 });
  }
}

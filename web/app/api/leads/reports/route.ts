import { NextResponse } from "next/server";
import { requireUser } from "@backend/server/require-user";
import { leadReportEvents } from "@backend/server/leads";
import { funnelPerMonth, visitsPerMonth, weeklyBySource } from "@shared/leads-reports";

export const dynamic = "force-dynamic";

// L7 Reports: three tables worked out from the lead history (IST).
export async function GET() {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const events = await leadReportEvents();
  return NextResponse.json({ tables: [weeklyBySource(events), visitsPerMonth(events), funnelPerMonth(events)] });
}

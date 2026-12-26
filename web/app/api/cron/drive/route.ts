import { NextResponse } from "next/server";
import { cronAuthorized } from "@backend/server/cron-auth";
import { startDriveJobs } from "@backend/server/drive-jobs";
import { driveJobCounts } from "@backend/server/drive-settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!cronAuthorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  startDriveJobs();
  return NextResponse.json({ ok: true, ...(await driveJobCounts()) });
}

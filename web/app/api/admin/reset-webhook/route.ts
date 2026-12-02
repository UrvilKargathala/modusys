import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// UniFi Access is not used: attendance is the app's own GPS + selfie check-in.
// This endpoint is switched off so it can never write data. The UniFi code is
// removed for good in a later cleanup (docs/health/REPORT.md, Phase 6).
const gone = () => NextResponse.json({ error: "UniFi integration is switched off" }, { status: 410 });

export const GET = gone;
export const POST = gone;

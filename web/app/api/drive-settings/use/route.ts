import { NextResponse } from "next/server";
import { requireUser } from "@backend/server/require-user";
import { getDriveUse } from "@backend/server/drive-settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  return NextResponse.json(await getDriveUse());
}

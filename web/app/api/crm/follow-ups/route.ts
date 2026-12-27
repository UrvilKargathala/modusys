import { NextResponse } from "next/server";
import { followUpCustomerIds } from "@backend/server/crm-follow-ups";
import { requireUser } from "@backend/server/require-user";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  return NextResponse.json({ customerIds: await followUpCustomerIds() });
}

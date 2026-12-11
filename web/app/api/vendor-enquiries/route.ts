import { NextResponse } from "next/server";
import { requireUser } from "@backend/server/require-user";
import { listVendorEnquiries } from "@backend/server/vendor-enquiries";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  return NextResponse.json({ vendors: await listVendorEnquiries() });
}

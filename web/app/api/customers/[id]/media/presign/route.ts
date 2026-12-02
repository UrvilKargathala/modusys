import { NextResponse } from "next/server";
import { handlePresign } from "@backend/server/presign";
import { prisma } from "@backend/server/prisma";
import { requireUser } from "@backend/server/require-user";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 100 * 1024 * 1024; // covers site-visit video clips, not just photos
const ACCEPT = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "video/mp4",
  "video/quicktime",
  "video/webm",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
];

// Gallery upload, step 1 of 3: the browser gets a short-lived presigned PUT here, uploads
// straight to Garage (so 100 MB videos never pass through Node), then saves the row via
// POST /api/customers/[id]/media with the returned key. Replaces the old Vercel Blob token route.
type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Ctx) {
  const { id: customerId } = await params;
  // Sign-in first, so a signed-out caller can't probe which customer ids exist.
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const customer = await prisma.customer.findFirst({ where: { id: customerId, deletedAt: null }, select: { id: true } });
  if (!customer) return NextResponse.json({ error: "Customer not found" }, { status: 404 });
  return handlePresign(req, { prefix: "customers", owner: customerId, accept: ACCEPT, maxBytes: MAX_BYTES });
}

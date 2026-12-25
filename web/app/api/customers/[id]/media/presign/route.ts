import { NextResponse } from "next/server";
import { handlePresign } from "@backend/server/presign";
import { prisma } from "@backend/server/prisma";
import { requireUser } from "@backend/server/require-user";
import { CAD_MIMES } from "@shared/file-types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 100 * 1024 * 1024;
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
  ...CAD_MIMES,
];

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Ctx) {
  const { id: customerId } = await params;
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const customer = await prisma.customer.findFirst({ where: { id: customerId, deletedAt: null }, select: { id: true } });
  if (!customer) return NextResponse.json({ error: "Customer not found" }, { status: 404 });
  return handlePresign(req, { prefix: "customers", owner: customerId, accept: ACCEPT, maxBytes: MAX_BYTES });
}

import { NextResponse } from "next/server";
import { handlePresign } from "@backend/server/presign";
import { prisma } from "@backend/server/prisma";
import { requireUser } from "@backend/server/require-user";
import { LEAD_FILE_MAX_BYTES, LEAD_FILE_MIMES, leadFileMime } from "@shared/file-types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const { id } = await params;
  const lead = await prisma.lead.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
  if (!lead) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return handlePresign(req, {
    prefix: "leads",
    owner: id,
    accept: LEAD_FILE_MIMES,
    maxBytes: LEAD_FILE_MAX_BYTES,
    allowName: (name) => leadFileMime(name) !== null,
  });
}

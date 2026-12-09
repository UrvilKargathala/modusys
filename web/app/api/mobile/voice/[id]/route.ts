import { NextResponse } from "next/server";
import { prisma } from "@backend/server/prisma";
import { requireUser } from "@backend/server/require-user";
import { presignGet } from "@backend/server/s3";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const { id } = await params;
  const m = await prisma.message.findUnique({ where: { id }, select: { audioKey: true } });
  if (!m?.audioKey) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ url: await presignGet(m.audioKey) });
}

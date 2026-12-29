import { NextResponse } from "next/server";
import { prisma } from "@backend/server/prisma";
import { requireUser } from "@backend/server/require-user";
import { findFile } from "@backend/server/file-refs";
import { presignGet } from "@backend/server/s3";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const q = new URL(req.url).searchParams;
  const ref = q.get("ref");
  if (ref) {
    const file = await findFile(ref, q);
    if ("error" in file) return NextResponse.json({ error: file.error }, { status: file.status });
    return NextResponse.json({ url: await presignGet(file.key) });
  }
  const messageId = q.get("message");
  const mediaId = q.get("media");
  if (messageId) {
    const m = await prisma.message.findUnique({ where: { id: messageId }, select: { pdfKey: true } });
    if (!m?.pdfKey) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ url: await presignGet(m.pdfKey, "application/pdf") });
  }
  if (mediaId) {
    const a = await prisma.mediaAttachment.findUnique({ where: { id: mediaId }, select: { pathname: true } });
    if (!a?.pathname) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ url: await presignGet(a.pathname) });
  }
  return NextResponse.json({ error: "ref, message or media is required" }, { status: 400 });
}

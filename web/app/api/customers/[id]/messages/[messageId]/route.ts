import { NextResponse } from "next/server";
import { prisma } from "@backend/server/prisma";
import { serializeMessage } from "@backend/server/serialize";
import { requireUser } from "@backend/server/require-user";
import { deleteKeyIfUnreferenced } from "@backend/server/s3";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string; messageId: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const { messageId } = await params;
  const existing = await prisma.message.findUnique({ where: { id: messageId } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (existing.senderId !== auth.user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const b = await req.json();

  if (typeof b.removeImageIndex === "number") {
    const i = b.removeImageIndex;
    const count = Math.max(existing.imageKeys.length, existing.imageUrls.length);
    if (!Number.isInteger(i) || i < 0 || i >= count) {
      return NextResponse.json({ error: "removeImageIndex out of range" }, { status: 400 });
    }
    const removedKey = existing.imageKeys[i];
    const keys = [...existing.imageKeys];
    const urls = [...existing.imageUrls];
    const names = [...existing.imageNames];
    keys.splice(i, 1);
    urls.splice(i, 1);
    names.splice(i, 1);

    let response: NextResponse;
    if (keys.length === 0 && urls.length === 0) {
      await prisma.message.delete({ where: { id: messageId } });
      response = NextResponse.json({ ok: true, deleted: true });
    } else {
      const message = await prisma.message.update({
        where: { id: messageId },
        data: {
          imageKeys: keys,
          imageUrls: urls,
          imageNames: names,
          imageUrl: urls[0] ?? null,
          imageName: names[0] ?? null,
        },
        include: { reactions: true },
      });
      response = NextResponse.json(serializeMessage(message, auth.user.id));
    }
    if (removedKey) await deleteKeyIfUnreferenced(removedKey);
    return response;
  }

  const text = String(b.text ?? "").trim();
  if (!text) return NextResponse.json({ error: "text is required" }, { status: 400 });

  const message = await prisma.message.update({
    where: { id: messageId },
    data: { text, editedAt: new Date() },
    include: { reactions: true },
  });
  return NextResponse.json(serializeMessage(message, auth.user.id));
}

export async function DELETE(req: Request, { params }: Ctx) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const { messageId } = await params;
  const existing = await prisma.message.findUnique({ where: { id: messageId } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const isOwnerOrAdmin = existing.senderId === auth.user.id || auth.user.role === "super-admin";
  const url = new URL(req.url);
  const requestedScope = url.searchParams.get("scope") === "me" ? "me" : "everyone";
  const scope = isOwnerOrAdmin ? requestedScope : "me";

  if (scope === "everyone") {
    const keys = Array.from(
      new Set([...existing.imageKeys, existing.audioKey, existing.pdfKey].filter((k): k is string => !!k))
    );
    await prisma.message.delete({ where: { id: messageId } });
    await Promise.all(keys.map((k) => deleteKeyIfUnreferenced(k)));
  } else {
    if (!existing.deletedForUserIds.includes(auth.user.id)) {
      await prisma.message.update({
        where: { id: messageId },
        data: { deletedForUserIds: { push: auth.user.id } },
      });
    }
  }
  return NextResponse.json({ ok: true, scope });
}

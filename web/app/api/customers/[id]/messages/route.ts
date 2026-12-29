import { NextResponse } from "next/server";
import { prisma } from "@backend/server/prisma";
import { serializeMessage } from "@backend/server/serialize";
import { requireUser } from "@backend/server/require-user";
import { headObject } from "@backend/server/s3";
import { createMentionTasks } from "@backend/server/mentions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const { id: customerId } = await params;
  const messages = await prisma.message.findMany({
    where: { customerId, NOT: { deletedForUserIds: { has: auth.user.id } } },
    orderBy: { createdAt: "asc" },
    include: { reactions: true },
  });
  return NextResponse.json(messages.map((m) => serializeMessage(m, auth.user.id)));
}

export async function POST(req: Request, { params }: Ctx) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const { id: customerId } = await params;
  const b = await req.json();
  const kind = ["chat", "system", "voice", "image", "pdf"].includes(b.kind) ? b.kind : "chat";

  const imageKeys: string[] = Array.isArray(b.imageKeys)
    ? b.imageKeys.filter((s: unknown): s is string => typeof s === "string" && s.length > 0)
    : [];
  const imageNames: string[] = Array.isArray(b.imageNames)
    ? b.imageNames.filter((s: unknown): s is string => typeof s === "string")
    : [];
  const audioKey = typeof b.audioKey === "string" && b.audioKey ? b.audioKey : undefined;
  const pdfKey = typeof b.pdfKey === "string" && b.pdfKey ? b.pdfKey : undefined;

  const keys = [...imageKeys, ...(audioKey ? [audioKey] : []), ...(pdfKey ? [pdfKey] : [])];
  if (keys.some((k) => !k.startsWith(`crm/${customerId}/`))) {
    return NextResponse.json({ error: "Invalid attachment key" }, { status: 400 });
  }
  const found = await Promise.all(keys.map((k) => headObject(k).catch(() => null)));
  if (found.includes(null)) {
    return NextResponse.json({ error: "Attachment not found in storage" }, { status: 400 });
  }

  const message = await prisma.message.create({
    data: {
      customerId,
      kind,
      senderId: kind === "system" ? null : auth.user.id,
      text: b.text ?? undefined,
      mentionedUserIds: Array.isArray(b.mentionedUserIds) ? b.mentionedUserIds : [],
      audioKey,
      durationSec: b.durationSec ?? undefined,
      imageKeys,
      imageName: imageNames[0] ?? undefined,
      imageNames,
      pdfKey,
      pdfName: b.pdfName ?? undefined,
      pdfSize: b.pdfSize ?? undefined,
      replyToMessageId: typeof b.replyToMessageId === "string" ? b.replyToMessageId : undefined,
      replyToImageIndex: typeof b.replyToImageIndex === "number" ? b.replyToImageIndex : undefined,
      forwardedFromId: typeof b.forwardedFromId === "string" ? b.forwardedFromId : undefined,
    },
  });

  if (message.kind !== "system") {
    const files = imageKeys.map((key, i) => ({
      type: "image",
      name: imageNames[i] || "Photo",
      key,
      sizeBytes: found[i]?.ContentLength ?? 0,
      uploadedById: auth.user.id,
    }));
    await createMentionTasks({ actor: auth.user, userIds: message.mentionedUserIds, text: message.text, kind: message.kind, customerId, files });
  }

  return NextResponse.json(serializeMessage(message, auth.user.id), { status: 201 });
}

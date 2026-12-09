import { NextResponse } from "next/server";
import { prisma } from "@backend/server/prisma";
import { requireUser } from "@backend/server/require-user";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const { id: customerId } = await params;

  const messages = await prisma.message.findMany({
    where: { customerId },
    select: { id: true },
  });

  if (messages.length > 0) {
    await Promise.all(
      messages.map((m) =>
        prisma.messageReadReceipt.upsert({
          where: { messageId_userId: { messageId: m.id, userId: auth.user.id } },
          create: { messageId: m.id, userId: auth.user.id },
          update: {},
        })
      )
    );
  }

  return NextResponse.json({ ok: true });
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const { id: customerId } = await params;

  const { searchParams } = new URL(req.url);
  const messageId = searchParams.get("messageId");
  if (messageId) {
    const receipts = await prisma.messageReadReceipt.findMany({
      where: { messageId },
      orderBy: { readAt: "asc" },
    });
    return NextResponse.json({ receipts });
  }

  const threadMessageIds = await prisma.message.findMany({
    where: { customerId },
    select: { id: true },
  });
  const grouped = await prisma.messageReadReceipt.groupBy({
    by: ["userId"],
    where: { messageId: { in: threadMessageIds.map((m) => m.id) } },
    _max: { readAt: true },
  });
  return NextResponse.json({
    summary: grouped.map((g) => ({ userId: g.userId, lastReadAt: g._max.readAt?.toISOString() ?? null })),
  });
}

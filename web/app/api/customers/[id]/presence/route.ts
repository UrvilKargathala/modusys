import { NextResponse } from "next/server";
import { prisma } from "@backend/server/prisma";
import { requireUser } from "@backend/server/require-user";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

const ONLINE_WINDOW_MS = 15_000;

export async function GET(_req: Request, { params }: Ctx) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const { id: customerId } = await params;
  const rows = await prisma.chatPresence.findMany({ where: { customerId } });
  const now = Date.now();
  return NextResponse.json(
    rows
      .filter((r) => r.userId !== auth.user.id)
      .map((r) => ({
        userId: r.userId,
        isTyping: r.isTyping && now - r.updatedAt.getTime() < ONLINE_WINDOW_MS,
        online: now - r.updatedAt.getTime() < ONLINE_WINDOW_MS,
        lastSeenAt: r.updatedAt.toISOString(),
      }))
  );
}

export async function POST(req: Request, { params }: Ctx) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const { id: customerId } = await params;
  const b = await req.json().catch(() => ({}));
  const isTyping = b.isTyping === true;

  await prisma.chatPresence.upsert({
    where: { customerId_userId: { customerId, userId: auth.user.id } },
    update: { isTyping },
    create: { customerId, userId: auth.user.id, isTyping },
  });
  return NextResponse.json({ ok: true });
}

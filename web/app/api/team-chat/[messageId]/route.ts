import { NextResponse } from "next/server";
import { prisma } from "@backend/server/prisma";
import { requireUser } from "@backend/server/require-user";
import { removeTeamMessage } from "@backend/server/team-chat";
import { canDeleteTeamMessage } from "@shared/team-chat";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(_req: Request, { params }: { params: Promise<{ messageId: string }> }) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const { messageId } = await params;
  const message = await prisma.teamMessage.findUnique({ where: { id: messageId } });
  if (!message) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!canDeleteTeamMessage(auth.user, message)) return NextResponse.json({ error: "You can delete only your own messages" }, { status: 403 });
  await removeTeamMessage(message);
  return NextResponse.json({ ok: true });
}

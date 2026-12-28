import { NextResponse } from "next/server";
import { requireUser } from "@backend/server/require-user";
import { markTeamRead, teamUnread } from "@backend/server/team-chat";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  return NextResponse.json({ unread: await teamUnread(auth.user.id) });
}

export async function POST() {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  await markTeamRead(auth.user.id);
  return NextResponse.json({ ok: true });
}

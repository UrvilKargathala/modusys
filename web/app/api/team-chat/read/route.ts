import { NextResponse } from "next/server";
import { requireUser } from "@backend/server/require-user";
import { markTeamRead, teamUnread } from "@backend/server/team-chat";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  return NextResponse.json(await teamUnread(auth.user.id));
}

export async function POST() {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const { lastReadAt } = await markTeamRead(auth.user.id);
  return NextResponse.json({ ok: true, lastReadAt });
}

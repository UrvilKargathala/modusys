import { NextResponse } from "next/server";
import { requireUser } from "@backend/server/require-user";
import { postTeamMessage, teamFeed } from "@backend/server/team-chat";
import { teamMessageInput } from "@shared/team-chat-input";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const date = (value: string | null) => {
  const d = value ? new Date(value) : undefined;
  return d && !Number.isNaN(d.getTime()) ? d : undefined;
};

export async function GET(req: Request) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const sp = new URL(req.url).searchParams;
  return NextResponse.json(
    await teamFeed(auth.user, {
      before: date(sp.get("before")),
      from: date(sp.get("from")),
      customerId: sp.get("customer") || undefined,
      personId: sp.get("person") || undefined,
      pendingOnly: sp.get("view") === "pending",
      search: sp.get("q")?.trim().slice(0, 100) || undefined,
    })
  );
}

export async function POST(req: Request) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const input = teamMessageInput.safeParse(await req.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: input.error.issues[0].message }, { status: 400 });
  const result = await postTeamMessage(auth.user, input.data);
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: 400 });
  return NextResponse.json(result, { status: 201 });
}

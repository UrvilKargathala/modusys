import { NextResponse } from "next/server";
import { requireUser } from "@backend/server/require-user";
import { removePushToken, savePushToken } from "@backend/server/push";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function readBody(req: Request): Promise<{ token: string; platform: string } | null> {
  const body = (await req.json().catch(() => null)) as { token?: unknown; platform?: unknown } | null;
  const token = typeof body?.token === "string" ? body.token.trim() : "";
  const platform = body?.platform === "ios" ? "ios" : "android";
  if (!token || token.length > 4096) return null;
  return { token, platform };
}

export async function POST(req: Request) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const body = await readBody(req);
  if (!body) return NextResponse.json({ error: "Missing token" }, { status: 400 });
  await savePushToken(auth.user.id, body.token, body.platform);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const body = await readBody(req);
  if (!body) return NextResponse.json({ error: "Missing token" }, { status: 400 });
  await removePushToken(auth.user.id, body.token);
  return NextResponse.json({ ok: true });
}

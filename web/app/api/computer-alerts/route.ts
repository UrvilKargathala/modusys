import { NextResponse } from "next/server";
import { requireUser } from "@backend/server/require-user";
import { computerAlertsConfig, removeComputer, saveComputer } from "@backend/server/push";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function readToken(req: Request): Promise<string | null> {
  const body = (await req.json().catch(() => null)) as { token?: unknown } | null;
  const token = typeof body?.token === "string" ? body.token.trim() : "";
  return token && token.length <= 4096 ? token : null;
}

export async function GET() {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  return NextResponse.json({ config: computerAlertsConfig() });
}

export async function POST(req: Request) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const token = await readToken(req);
  if (!token) return NextResponse.json({ error: "Missing token" }, { status: 400 });
  await saveComputer(auth.user.id, token);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const token = await readToken(req);
  if (!token) return NextResponse.json({ error: "Missing token" }, { status: 400 });
  await removeComputer(token);
  return NextResponse.json({ ok: true });
}

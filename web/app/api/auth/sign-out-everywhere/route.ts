import { NextResponse } from "next/server";
import { prisma } from "@backend/server/prisma";
import { SESSION_COOKIE_NAME } from "@backend/server/session-token";
import { requireUser } from "@backend/server/require-user";
import { removeComputersOf } from "@backend/server/push";
import { logAudit } from "@backend/server/audit";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  await prisma.user.update({ where: { id: auth.user.id }, data: { sessionVersion: { increment: 1 } } });
  await removeComputersOf(auth.user.id);
  void logAudit({
    action: "SIGN_OUT_ALL_DEVICES",
    actor: { id: auth.user.id, email: auth.user.email, name: auth.user.name },
    target: { type: "SESSION" },
    req,
  });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE_NAME, "", { httpOnly: true, path: "/", maxAge: 0 });
  return res;
}

import { NextResponse } from "next/server";
import { prisma } from "@backend/server/prisma";
import { verifyPassword } from "@backend/server/password";
import { createSessionToken, SESSION_COOKIE_NAME, SESSION_MAX_AGE_SECONDS } from "@backend/server/session-token";
import { logAudit } from "@backend/server/audit";
import { checkLoginAllowed, clearLoginFailures, recordLoginFailure } from "@backend/server/login-throttle";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const invalid = () => NextResponse.json({ error: "Incorrect email or password" }, { status: 401 });

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!email || !password) return invalid();

  const key = `sign-in:${email}`;
  const blocked = checkLoginAllowed(req, key);
  if (blocked) return blocked;

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.passwordHash || (user.status !== "active" && user.status !== "invited")) {
    recordLoginFailure(key);
    return invalid();
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    recordLoginFailure(key);
    void logAudit({ action: "SIGN_IN_FAILURE", actorEmail: email, target: { type: "SESSION" }, req, result: "FAILURE" });
    return invalid();
  }

  clearLoginFailures(key);
  await prisma.user.update({ where: { id: user.id }, data: { lastActive: new Date(), status: "active" } });
  user.status = "active";

  void logAudit({
    action: "SIGN_IN_SUCCESS",
    actor: { id: user.id, email: user.email, name: user.name },
    target: { type: "SESSION" },
    req,
  });

  const token = createSessionToken(user.id, user.sessionVersion);
  const sessionUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    mustChangePassword: user.mustChangePassword,
  };

  if (body?.client === "mobile") {
    return NextResponse.json({ user: sessionUser, token });
  }

  const res = NextResponse.json({ user: sessionUser });
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  return res;
}

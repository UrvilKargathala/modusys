import "server-only";
import { NextResponse } from "next/server";
import { rateLimit } from "./rate-limit";

// Brute-force protection for password checks (sign-in, change password).
//
//  - Per account: 5 WRONG passwords in 15 minutes locks that account's
//    password checks for the rest of the window. A correct password clears it.
//  - Per IP: 20 attempts of any kind in 15 minutes, which also catches one
//    machine trying many different emails.
//
// In memory, per process: right for the single Coolify container. A redeploy
// resets the counters, which is harmless.

const WINDOW_MS = 15 * 60_000;
const MAX_FAILURES = 5;
const MAX_ATTEMPTS_PER_IP = 20;

const failures = new Map<string, number[]>();

function recent(key: string, now: number) {
  const list = (failures.get(key) ?? []).filter((t) => t > now - WINDOW_MS);
  if (list.length) failures.set(key, list);
  else failures.delete(key);
  return list;
}

// Coolify's proxy sets X-Real-Ip to the connecting client. X-Forwarded-For's
// first entry can be written by the client, so only the last (proxy-added) one
// is used as a fallback.
export function clientIp(req: Request): string {
  const real = req.headers.get("x-real-ip")?.trim();
  if (real) return real;
  const xff = req.headers.get("x-forwarded-for");
  return xff?.split(",").at(-1)?.trim() || "unknown";
}

function tooMany(retryAfterMs: number) {
  const minutes = Math.max(1, Math.ceil(retryAfterMs / 60_000));
  return NextResponse.json(
    { error: `Too many attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.` },
    { status: 429, headers: { "Retry-After": String(Math.ceil(retryAfterMs / 1000)) } }
  );
}

// Call before checking the password. Returns a 429 response when blocked.
export function checkLoginAllowed(req: Request, accountKey: string): NextResponse | null {
  const ip = rateLimit(`login-ip:${clientIp(req)}`, MAX_ATTEMPTS_PER_IP, WINDOW_MS);
  if (!ip.ok) return tooMany(ip.retryAfterMs);
  const now = Date.now();
  const list = recent(accountKey, now);
  if (list.length >= MAX_FAILURES) return tooMany(list[0] + WINDOW_MS - now);
  return null;
}

export function recordLoginFailure(accountKey: string) {
  const now = Date.now();
  failures.set(accountKey, [...recent(accountKey, now), now]);
}

export function clearLoginFailures(accountKey: string) {
  failures.delete(accountKey);
}

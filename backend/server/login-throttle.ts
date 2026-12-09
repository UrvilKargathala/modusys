import "server-only";
import { NextResponse } from "next/server";
import { rateLimit } from "./rate-limit";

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

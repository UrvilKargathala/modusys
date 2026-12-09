import "server-only";

const hits = new Map<string, number[]>();
const MAX_WINDOW_MS = 60 * 60 * 1000;
let lastSweep = 0;

export function rateLimit(key: string, limit: number, windowMs: number): { ok: boolean; retryAfterMs: number } {
  const now = Date.now();
  if (now - lastSweep > 10 * 60_000) {
    lastSweep = now;
    for (const [k, v] of hits) if (!v.length || v[v.length - 1] < now - MAX_WINDOW_MS) hits.delete(k);
  }
  const cutoff = now - windowMs;
  const arr = (hits.get(key) ?? []).filter((t) => t > cutoff);
  if (arr.length >= limit) {
    const retryAfterMs = Math.max(0, arr[0] + windowMs - now);
    hits.set(key, arr);
    return { ok: false, retryAfterMs };
  }
  arr.push(now);
  hits.set(key, arr);
  return { ok: true, retryAfterMs: 0 };
}

export function validCoords(lat: number, lng: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return false;
  if (Math.abs(lat) < 0.0001 && Math.abs(lng) < 0.0001) return false;
  return true;
}

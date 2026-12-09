const IGNORE = [/^Script error\.?$/, /ResizeObserver loop/, /Failed to fetch/, /Load failed/, /NetworkError/, /aborted/i];
const recent = new Map<string, number>();

export function newClientErrorCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function reportClientError(error: unknown, code?: string): string {
  const sentCode = code ?? newClientErrorCode();
  try {
    const e = error instanceof Error ? error : new Error(typeof error === "string" ? error : JSON.stringify(error) ?? String(error));
    const message = e.message || "(no message)";
    if (!code && (e.name === "AbortError" || IGNORE.some((re) => re.test(message)))) return sentCode;
    if (e.stack?.includes("-extension://")) return sentCode;

    const key = code ?? message;
    const now = Date.now();
    if ((recent.get(key) ?? 0) > now - 10_000) return sentCode;
    recent.set(key, now);

    void fetch("/api/client-errors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: sentCode, message: message.slice(0, 1000), stack: e.stack?.slice(0, 8000), path: location.pathname }),
      keepalive: true,
    }).catch(() => {});
  } catch {
  }
  return sentCode;
}

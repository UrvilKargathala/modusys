export function keepAliveJson(work: () => Promise<unknown>, everyMs = 15_000) {
  const enc = new TextEncoder();
  let tick: ReturnType<typeof setInterval> | undefined;
  const body = new ReadableStream<Uint8Array>({
    async start(c) {
      const send = (s: string) => { try { c.enqueue(enc.encode(s)); } catch {} };
      tick = setInterval(() => send(" "), everyMs);
      try {
        send(JSON.stringify(await work()));
      } finally {
        clearInterval(tick);
        try { c.close(); } catch {}
      }
    },
    cancel() { clearInterval(tick); },
  });
  return new Response(body, { headers: { "Content-Type": "application/json", "Cache-Control": "no-store, no-transform" } });
}

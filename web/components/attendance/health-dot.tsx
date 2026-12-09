"use client";

import { useEffect, useState } from "react";

export function AttendanceHealthDot() {
  const [state, setState] = useState<"healthy" | "unhealthy" | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const r = await fetch("/api/attendance/health", { cache: "no-store" });
        if (!r.ok) {
          if (!cancelled) setState(null);
          return;
        }
        const j = await r.json();
        if (cancelled) return;
        setState(j.isHealthy ? "healthy" : "unhealthy");
      } catch {
        if (!cancelled) setState(null);
      }
    }
    load();
    const id = setInterval(load, 5 * 60_000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  if (state === null) return null;
  const color = state === "healthy" ? "bg-emerald-500" : "bg-red-500 animate-pulse";
  return (
    <span
      title={state === "healthy" ? "Webhook healthy" : "Webhook alert"}
      className={`inline-block h-2 w-2 rounded-full ${color}`}
      aria-label={state === "healthy" ? "Webhook healthy" : "Webhook alert"}
    />
  );
}

"use client";

import { useEffect, useState } from "react";

const NUM = /-?[\d,]*\d(?:\.\d+)?/;

export function CountUp({ value, durationMs = 900 }: { value: string; durationMs?: number }) {
  const [step, setStep] = useState<{ value: string; p: number } | null>(null);

  useEffect(() => {
    if (!NUM.test(value)) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t0 = performance.now();
    let frame = requestAnimationFrame(function tick(t) {
      const p = Math.min(1, (t - t0) / durationMs);
      setStep(p >= 1 ? null : { value, p });
      if (p < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [value, durationMs]);

  let shown = value;
  const match = value.match(NUM);
  if (step && step.value === value && match) {
    const raw = match[0];
    const target = Number(raw.replace(/,/g, ""));
    if (Number.isFinite(target)) {
      const decimals = raw.includes(".") ? raw.split(".")[1].length : 0;
      const n = target * (1 - Math.pow(1 - step.p, 3));
      const body = raw.includes(",") ? n.toLocaleString("en-IN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) : n.toFixed(decimals);
      shown = value.slice(0, match.index) + body + value.slice((match.index ?? 0) + raw.length);
    }
  }
  return <span aria-label={value}>{shown}</span>;
}

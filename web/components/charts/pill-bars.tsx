"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

// Rounded "pill" columns: a soft track with the value filled from the bottom. The last column (the current
// period) is the brand colour; hover any column to see its value in a small dark tooltip above it.
export function PillBars({ data, format, height = 180 }: { data: { label: string; value: number }[]; format: (n: number) => string; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  const active = hover ?? data.length - 1;
  return (
    <div className="flex items-end gap-2 sm:gap-3" style={{ height: height + 28 }} onMouseLeave={() => setHover(null)}>
      {data.map((d, i) => {
        const pct = d.value > 0 ? Math.max(8, (d.value / max) * 100) : 0;
        const on = i === active;
        return (
          <div key={d.label + i} className="relative flex min-w-0 flex-1 flex-col items-center gap-2" onMouseEnter={() => setHover(i)}>
            {on && (
              <div className="rise-in pointer-events-none absolute z-10 whitespace-nowrap rounded-lg bg-[#182634] px-2.5 py-1.5 text-center text-white shadow-lg" style={{ bottom: `calc(${(pct / 100) * height}px + 40px)` }}>
                <div className="text-[10px] font-body text-white/60">{d.label}</div>
                <div className="font-number text-xs font-semibold">{format(d.value)}</div>
              </div>
            )}
            <div className="relative w-full max-w-12 overflow-hidden rounded-full bg-light-600" style={{ height }}>
              <div
                className={cn("col-grow absolute inset-x-0 bottom-0 rounded-full transition-colors duration-200", on ? "bg-primary" : "bg-[#ADDEF5] dark:bg-[#2b5a73]")}
                style={{ height: `${pct}%`, animationDelay: `${i * 50}ms` }}
              />
            </div>
            <span className={cn("truncate text-[11px] font-body", on ? "font-semibold text-grey-900" : "text-grey-400")}>{d.label}</span>
          </div>
        );
      })}
    </div>
  );
}

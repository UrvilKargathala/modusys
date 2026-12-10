"use client";

import { useState, type CSSProperties } from "react";
import { cn } from "@/lib/utils";

const LABEL_SPACE = 40;

function fillHeight(ratio: number, height: number) {
  return `calc(var(--bar) + (${height}px - var(--bar)) * ${ratio})`;
}

export function PillBars({ data, format, height = 180 }: { data: { label: string; value: number }[]; format: (n: number) => string; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  const active = hover ?? data.length - 1;
  return (
    <div className="flex items-end gap-2 sm:gap-3" style={{ height: height + 28 }} onMouseLeave={() => setHover(null)}>
      {data.map((d, i) => {
        const ratio = d.value > 0 ? Math.min(1, d.value / max) : 0;
        const fill = d.value > 0 ? fillHeight(ratio, height) : "0px";
        const on = i === active;
        return (
          <div
            key={d.label + i}
            className="relative flex min-w-0 flex-1 flex-col items-center gap-2 [container-type:inline-size]"
            style={{ "--bar": "min(100cqw, 3rem)" } as CSSProperties}
            onMouseEnter={() => setHover(i)}
          >
            {on && (
              <div
                className="rise-in pointer-events-none absolute z-10 whitespace-nowrap rounded-lg bg-[#182634] px-2.5 py-1.5 text-center text-white shadow-lg"
                style={{ bottom: `calc(${fill} + ${LABEL_SPACE}px)` }}
              >
                <div className="text-[10px] font-body text-white/60">{d.label}</div>
                <div className="font-number text-xs font-semibold">{format(d.value)}</div>
              </div>
            )}
            <div className="relative w-full max-w-12 overflow-hidden rounded-full bg-light-600" style={{ height }}>
              <div
                className={cn("col-grow absolute inset-x-0 bottom-0 rounded-full transition-colors duration-200", on ? "bg-primary" : "bg-[#ADDEF5] dark:bg-[#2b5a73]")}
                style={{ height: fill, animationDelay: `${i * 50}ms` }}
              />
            </div>
            <span className={cn("truncate text-[11px] font-body", on ? "font-semibold text-grey-900" : "text-grey-400")}>{d.label}</span>
          </div>
        );
      })}
    </div>
  );
}

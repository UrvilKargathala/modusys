"use client";

import { cn } from "@/lib/utils";
import { useSnow } from "@/lib/layout/snow";

const SWAG = 36;
const COUNT = 6;
const WIDTH = SWAG * COUNT;
const WIRE = `M0 3${Array.from({ length: COUNT }, (_, i) => `Q${i * SWAG + SWAG / 2} 13 ${(i + 1) * SWAG} 3`).join("")}`;
const COLOURS = ["fill-error", "fill-warning", "fill-success", "fill-info"];
const BULBS = Array.from({ length: COUNT * 2 }, (_, i) => ({ x: SWAG / 4 + (i * SWAG) / 2, y: 7, colour: COLOURS[i % COLOURS.length], set: i % 2 }));

const layer = { viewBox: `0 0 ${WIDTH} 22`, preserveAspectRatio: "xMidYMin slice", className: "absolute inset-0 h-full w-full" };

export function FairyLights({ className }: { className?: string }) {
  const { on } = useSnow();
  if (!on) return null;
  return (
    <div aria-hidden data-fairy-lights className={cn("pointer-events-none relative h-[22px] shrink-0 overflow-hidden print:hidden", className)}>
      <svg {...layer}>
        <path d={WIRE} fill="none" strokeWidth="1" className="stroke-grey-300" />
        {BULBS.map((b) => (
          <ellipse key={b.x} cx={b.x} cy={b.y + 5} rx="2.6" ry="4" className={b.colour} opacity="0.35" />
        ))}
      </svg>
      {[0, 1].map((set) => (
        <svg key={set} {...layer} className={cn(layer.className, "fairy-glow")} style={{ animationDelay: `${set * -1.8}s` }}>
          {BULBS.filter((b) => b.set === set).map((b) => (
            <g key={b.x} className={b.colour}>
              <circle cx={b.x} cy={b.y + 5} r="6.5" opacity="0.2" />
              <ellipse cx={b.x} cy={b.y + 5} rx="2.6" ry="4" />
            </g>
          ))}
        </svg>
      ))}
    </div>
  );
}

"use client";

import { cn } from "@/lib/utils";
import { useSnow } from "@/lib/layout/snow";

export function SnowEdge({ className }: { className?: string }) {
  const { on } = useSnow();
  if (!on) return null;
  return (
    <svg
      aria-hidden
      data-snow-edge
      viewBox="0 0 240 16"
      preserveAspectRatio="none"
      className={cn("pointer-events-none absolute h-3.5 fill-white drop-shadow-[0_1px_1px_rgb(40_138_184/0.35)] print:hidden", className)}
    >
      <path d="M0 7C14 1 30 1 46 3C66 0 88 0 108 3C130 0 154 0 174 3C194 0 224 1 240 7C238 12 230 13 225 9C220 7 217 15 209 14C201 13 202 8 195 8C187 8 188 12 180 12C171 12 173 8 165 8C156 8 158 16 148 15C139 14 142 8 133 8C124 8 126 12 117 12C108 12 110 8 101 8C92 8 95 14 86 14C77 14 79 8 70 8C61 8 63 12 54 12C45 12 48 8 39 8C31 8 33 15 24 15C16 15 18 8 12 9C7 12 2 12 0 7Z" />
    </svg>
  );
}

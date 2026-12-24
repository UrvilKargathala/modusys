"use client";

import { cn } from "@/lib/utils";
import { useSnow } from "@/lib/layout/snow";

export function SantaHat({ className }: { className?: string }) {
  const { on } = useSnow();
  if (!on) return null;
  return (
    <svg aria-hidden data-santa-hat viewBox="0 0 66 50" className={cn("pointer-events-none absolute -rotate-[16deg] print:hidden", className)}>
      <path d="M10 37C12 18 24 5 38 5C50 5 57 14 58 27C53 21 48 20 45 22C48 27 50 32 50 37Z" className="fill-error" />
      <rect x="4" y="34" width="52" height="12" rx="6" strokeWidth="1.5" className="fill-white stroke-grey-200" />
      <circle cx="58" cy="29" r="6" strokeWidth="1.5" className="fill-white stroke-grey-200" />
    </svg>
  );
}

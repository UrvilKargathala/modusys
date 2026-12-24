"use client";

import { Snowflake } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSnow } from "@/lib/layout/snow";

export function SeasonGreeting({ pill = false, className }: { pill?: boolean; className?: string }) {
  const { on, greeting } = useSnow();
  if (!on) return null;
  return (
    <span
      data-season-greeting
      className={cn(
        "flex w-fit items-center gap-2 whitespace-nowrap text-sm font-body font-medium text-primary print:hidden",
        pill && "rounded-full bg-primary-transparent px-3 py-1",
        className
      )}
    >
      <Snowflake aria-hidden className="h-4 w-4" />
      {greeting}
      {!pill && <Snowflake aria-hidden className="h-4 w-4" />}
    </span>
  );
}

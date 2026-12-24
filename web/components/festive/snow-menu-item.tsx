"use client";

import { Snowflake } from "lucide-react";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { useSnow } from "@/lib/layout/snow";

export function SnowMenuItem() {
  const { inSeason, on, toggle } = useSnow();
  if (!inSeason) return null;
  return (
    <DropdownMenuItem onClick={toggle} className="flex items-center gap-2.5 whitespace-nowrap px-2.5 py-2 text-sm">
      <Snowflake className="h-4 w-4 shrink-0 text-grey-400" />
      Festive effects
      <span className="ml-auto pl-4 text-xs text-grey-400">{on ? "On" : "Off"}</span>
    </DropdownMenuItem>
  );
}

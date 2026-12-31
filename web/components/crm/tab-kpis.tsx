"use client";

import type { LucideIcon } from "lucide-react";
import { KpiCard } from "@/components/shared/kpi-card";
import { cn } from "@/lib/utils";

export type TabKpi = {
  label: string;
  value: number | null;
  icon: LucideIcon;
  accent: "primary" | "success" | "error" | "warning" | "info" | "orange" | "teal";
  active: boolean;
  onClick: () => void;
  hint?: string;
};

const shown = (k: TabKpi) => (k.value === null ? "—" : String(k.value));

export function TabKpis({ label, items, smallOnPhone = false }: { label: string; items: TabKpi[]; smallOnPhone?: boolean }) {
  return (
    <div role="group" aria-label={label} className={cn("grid grid-cols-2 gap-4 lg:grid-cols-4", smallOnPhone && "max-sm:gap-2")}>
      {items.map((k) => (
        <button
          key={k.label}
          type="button"
          aria-pressed={k.active}
          title={k.hint}
          onClick={k.onClick}
          className={cn("block rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-primary", k.active && "ring-2 ring-primary")}
        >
          {smallOnPhone && <KpiCard compact label={k.label} value={shown(k)} icon={k.icon} accent={k.accent} className="h-full sm:hidden" />}
          <KpiCard label={k.label} value={shown(k)} icon={k.icon} accent={k.accent} className={cn("h-full", smallOnPhone && "max-sm:hidden")} />
        </button>
      ))}
    </div>
  );
}

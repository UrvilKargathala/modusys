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

export function TabKpis({ label, items }: { label: string; items: TabKpi[] }) {
  return (
    <div role="group" aria-label={label} className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {items.map((k) => (
        <button
          key={k.label}
          type="button"
          aria-pressed={k.active}
          title={k.hint}
          onClick={k.onClick}
          className={cn("block rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-primary", k.active && "ring-2 ring-primary")}
        >
          <KpiCard label={k.label} value={k.value === null ? "—" : String(k.value)} icon={k.icon} accent={k.accent} className="h-full" />
        </button>
      ))}
    </div>
  );
}

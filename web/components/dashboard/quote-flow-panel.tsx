"use client";

import { Workflow } from "lucide-react";
import { FlowChart } from "@/components/charts/flow-chart";
import { statusChartColor, statusConfig, type StatusKey } from "@shared/status";

// Where this period's quotes are now: one "Quotes" node flowing to each status, thicker for more quotes.
// The one dark (navy) card on the dashboard.
export function QuoteFlowPanel({ distribution }: { distribution: { status: StatusKey; count: number }[] }) {
  const shown = distribution.filter((d) => d.count > 0).sort((a, b) => b.count - a.count).slice(0, 7);
  const total = distribution.reduce((s, d) => s + d.count, 0);
  return (
    <section className="flex flex-col gap-4 rounded-xl bg-[#182634] p-5 text-white shadow-[0_16px_40px_-18px_rgb(5_16_33/0.8)]">
      <header className="flex items-center gap-2.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10">
          <Workflow className="h-4 w-4" />
        </span>
        <div>
          <h3 className="font-heading text-base font-semibold">Quote flow</h3>
          <p className="text-xs font-body text-white/60">Where this period&apos;s quotes are now</p>
        </div>
      </header>
      {total === 0 ? (
        <p className="py-10 text-center text-sm font-body text-white/60">No quotes in this period.</p>
      ) : (
        <FlowChart
          source="Quotes"
          sourceSub={`${total} in period`}
          targets={shown.map((d) => ({
            label: statusConfig[d.status].label,
            value: d.count,
            sub: `${d.count} · ${Math.round((d.count / total) * 100)}%`,
            color: statusChartColor[d.status],
          }))}
        />
      )}
    </section>
  );
}

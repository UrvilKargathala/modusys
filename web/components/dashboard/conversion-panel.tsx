import { Target } from "lucide-react";
import { DashboardPanel } from "@/components/dashboard/dashboard-panel";
import type { StatusKey } from "@shared/status";
import { Gauge } from "@/components/charts/gauge";

const WON: StatusKey[] = ["approved", "in-procurement", "in-production", "manufacturing", "dispatched", "installation", "completed"];

export function ConversionPanel({
  ratePct,
  leads,
  converted,
  distribution,
}: {
  ratePct: number;
  leads: number;
  converted: number;
  distribution: { status: StatusKey; count: number }[];
}) {
  const won = distribution.filter((d) => WON.includes(d.status)).reduce((s, d) => s + d.count, 0);
  const open = distribution.find((d) => d.status === "draft")?.count ?? 0;
  const wonPct = won + open ? (won / (won + open)) * 100 : 0;
  return (
    <DashboardPanel icon={Target} tone="bg-success-transparent text-success" title="Conversion" className="h-auto">
      <div className="flex flex-col gap-6 py-1">
        <div className="flex flex-col gap-2">
          <Gauge pct={ratePct} label={`${ratePct.toFixed(1)}%`} sub="leads converted" />
          <p className="text-center text-sm font-body text-grey-500">
            {leads > 0 ? (
              <>
                <span className="font-number">{converted}</span> of <span className="font-number">{leads}</span> leads received in this period became customers.
              </>
            ) : (
              "No leads received in this period."
            )}
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-xs font-body font-medium text-grey-500">Quotes in this period</p>
          <div className="relative flex h-10 gap-1.5">
            <span className="h-full rounded-lg bg-gradient-to-r from-warning-200 to-success-400" style={{ width: `${wonPct}%` }} />
            <span
              className="h-full flex-1 rounded-lg"
              style={{ background: "repeating-linear-gradient(135deg, var(--color-grey-100) 0 6px, var(--card) 6px 12px)" }}
            />
            {won + open > 0 && <span className="absolute -top-2 h-[calc(100%+16px)] border-l-2 border-dashed border-success" style={{ left: `${wonPct}%` }} />}
          </div>
          <div className="flex items-end justify-between">
            <div>
              <p className="font-number text-2xl font-semibold text-grey-900">{won}</p>
              <p className="text-xs font-body text-grey-500">Confirmed & beyond</p>
            </div>
            <div className="text-right">
              <p className="font-number text-2xl font-semibold text-grey-900">{open}</p>
              <p className="text-xs font-body text-grey-500">Still in Draft</p>
            </div>
          </div>
        </div>
      </div>
    </DashboardPanel>
  );
}

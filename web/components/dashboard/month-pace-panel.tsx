"use client";

import { Gauge as GaugeIcon } from "lucide-react";
import { DashboardPanel } from "@/components/dashboard/dashboard-panel";
import { TickBar } from "@/components/charts/tick-bar";
import { formatInr } from "@/lib/format";

// This month's quoted value against all of last month: ticks filled up to the share, a dark marker where the
// month is by today (so you can see if you are ahead or behind last month's pace), and a simple forecast.
export function MonthPacePanel({ thisMonth, lastMonth }: { thisMonth: number; lastMonth: number }) {
  const now = new Date();
  const day = now.getDate();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const pct = lastMonth > 0 ? (thisMonth / lastMonth) * 100 : thisMonth > 0 ? 100 : 0;
  const forecast = day > 0 ? (thisMonth / day) * daysInMonth : 0;
  const diff = forecast - lastMonth;
  const month = now.toLocaleDateString("en-IN", { month: "long" });
  return (
    <DashboardPanel icon={GaugeIcon} tone="bg-primary-transparent text-primary" title="This month vs last month" className="h-auto" bodyClassName="py-5">
      <div className="flex flex-col gap-4">
        <p className="text-xs font-body text-grey-500">
          {month} · day <span className="font-number">{day}</span> of <span className="font-number">{daysInMonth}</span>
        </p>
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="font-number text-3xl font-semibold leading-none text-grey-900">{formatInr(thisMonth)}</span>
          <span className="text-sm font-body text-grey-500">
            of <span className="font-number">{formatInr(lastMonth)}</span> last month
          </span>
          <span className="ml-auto rounded-full bg-primary-transparent px-2 py-0.5 font-number text-xs font-semibold text-primary">{Math.round(pct)}%</span>
        </div>
        <TickBar pct={pct} markPct={(day / daysInMonth) * 100} />
        <p className="text-xs font-body text-grey-500">
          Forecast <span className="font-number font-semibold text-grey-800">{formatInr(forecast)}</span> by month end ·{" "}
          <span className={diff >= 0 ? "font-semibold text-success" : "font-semibold text-error"}>
            <span className="font-number">{formatInr(Math.abs(diff))}</span> {diff >= 0 ? "ahead of" : "behind"} last month
          </span>
        </p>
      </div>
    </DashboardPanel>
  );
}

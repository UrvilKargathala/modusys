"use client";

import { Area, AreaChart, ResponsiveContainer, Tooltip } from "recharts";
import { ChartTooltipCard } from "@/components/charts/chart-theme";
import { cn } from "@/lib/utils";

export type MiniDatum = { label: string; value: number; highlight?: boolean };

export function lastNDays(n: number) {
  const t = new Date();
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(t.getFullYear(), t.getMonth(), t.getDate() - (n - 1 - i));
    return { key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`, date: d };
  });
}

export function localDayKey(iso: string | number) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function MiniBars({ data, height = 44, tone = "bg-primary", className, unit = "", axis = false }: { data: MiniDatum[]; height?: number; tone?: string; className?: string; unit?: string; axis?: boolean }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className={cn("flex flex-col gap-1", className)}>
    <div className="flex items-end gap-1" style={{ height }}>
      {data.map((d, i) => (
        <div key={d.label + i} className="group relative flex h-full flex-1 flex-col justify-end" title={`${d.label}: ${d.value}${unit}`}>
          <div
            className={cn("col-grow w-full origin-bottom rounded-[4px] transition-opacity group-hover:opacity-80", d.value > 0 ? (d.highlight ? "bg-picked" : tone) : "bg-grey-100")}
            style={{ height: d.value > 0 ? `${Math.max(12, (d.value / max) * 100)}%` : "3px", animationDelay: `${i * 30}ms` }}
          />
        </div>
      ))}
    </div>
    {axis && (
      <div className="flex gap-1">
        {data.map((d, i) => (
          <span key={d.label + i} className={cn("flex-1 text-center text-[9px] font-body", d.highlight ? "font-semibold text-grey-900" : "text-grey-400")}>
            {d.label.slice(0, 1)}
          </span>
        ))}
      </div>
    )}
    </div>
  );
}

export function HBars({ data, tone = "bg-orange" }: { data: MiniDatum[]; tone?: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex flex-col gap-1">
      {data.map((d) => (
        <div key={d.label} className="flex items-center gap-2 text-[10px] font-body text-grey-500">
          <span className="w-12 shrink-0">{d.label}</span>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-light-600">
            <span className={cn("bar-grow block h-full rounded-full", d.highlight ? "bg-error" : tone)} style={{ width: `${(d.value / max) * 100}%` }} />
          </div>
          <span className="w-5 shrink-0 text-right font-number font-semibold text-grey-800">{d.value}</span>
        </div>
      ))}
    </div>
  );
}

export function Sparkline({ data, height = 52, color = "var(--color-primary)" }: { data: MiniDatum[]; height?: number; color?: string }) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 4, right: 2, bottom: 0, left: 2 }}>
          <defs>
            <linearGradient id="spark-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.3} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <Tooltip
            cursor={{ stroke: "var(--color-grey-200)" }}
            content={({ active, payload }) =>
              active && payload?.[0] ? <ChartTooltipCard rows={[{ label: String((payload[0].payload as MiniDatum).label), value: String(payload[0].value), color }]} /> : null
            }
          />
          <Area type="monotone" dataKey="value" stroke={color} strokeWidth={2} fill="url(#spark-fill)" isAnimationActive />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

"use client";

import { useMemo } from "react";
import Link from "next/link";
import { FileStack } from "lucide-react";
import { DashboardPanel } from "@/components/dashboard/dashboard-panel";
import { EmptyState } from "@/components/shared/empty-state";
import { useQuotes } from "@/lib/store/quotes-store";
import { useCustomers } from "@/lib/store/customers-store";
import { useFurniturePriceItems, useHardwarePriceItems } from "@/lib/store/pricing-list-store";
import { quoteRawTotal, quoteWaterfall } from "@/lib/quote-pricing";
import { formatInr } from "@/lib/format";
import { statusConfig, type StatusKey } from "@shared/status";
import { cn } from "@/lib/utils";

// "just now", "12 min ago", "3 h ago", then the date (DD Mon) after a week.
function timeAgo(d: string) {
  if (!d) return "—";
  const t = new Date(d).getTime();
  if (Number.isNaN(t)) return d;
  const min = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h ago`;
  const days = Math.round(h / 24);
  if (days < 7) return `${days} d ago`;
  return new Date(t).toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
}

export function RecentQuotesPanel() {
  const quotes = useQuotes();
  const customers = useCustomers();
  const furnitureItems = useFurniturePriceItems();
  const hardwareItems = useHardwarePriceItems();

  const recent = useMemo(
    () =>
      [...quotes]
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
        .slice(0, 6),
    [quotes]
  );

  const customerName = (id: string | null) => (id ? customers.find((c) => c.id === id)?.name ?? "—" : "—");
  const finalAmount = (q: (typeof recent)[number]) =>
    quoteWaterfall(
      quoteRawTotal(q.units, furnitureItems, hardwareItems),
      q.markupMultiplier,
      q.specialDiscountPct,
      q.installationFreightIncluded
    ).finalOffer;

  return (
    <DashboardPanel
      icon={FileStack}
      title={
        <span className="inline-flex items-center gap-2">
          {/* A live list: the dot pulses. */}
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success/60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
          </span>
          Recent Quotes
        </span>
      }
      actions={<Link href="/quotes" className="text-xs font-body font-medium text-primary hover:underline">View all</Link>}
    >
        {recent.length === 0 ? (
          <EmptyState icon={FileStack} message="No quotes yet." />
        ) : (
          <ul className="flex flex-col divide-y divide-grey-100">
            {recent.map((q, i) => {
              const cfg = statusConfig[q.status as StatusKey] ?? statusConfig.draft;
              return (
                <li key={q.id} className="rise-in -mx-2 rounded-lg px-2 transition-colors hover:bg-light-600" style={{ animationDelay: `${i * 60}ms` }}>
                  <Link href={`/quotes/new?id=${q.id}&mode=view`} className="flex items-center gap-3 py-2.5">
                    {/* Status chip first, like a status code. */}
                    <span className={cn("inline-flex w-[92px] shrink-0 justify-center truncate rounded-full px-2 py-1 text-[10px] font-semibold", cfg.bg, cfg.color)}>
                      {cfg.label}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-sm font-body font-medium text-grey-800">{customerName(q.customerId)}</span>
                      <span className="truncate font-number text-[11px] text-grey-400">{q.quoteNumber}</span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end">
                      <span className="font-number text-sm font-semibold text-grey-800">{formatInr(finalAmount(q))}</span>
                      <span className="text-[11px] font-body text-grey-400">{timeAgo(q.updatedAt)}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
    </DashboardPanel>
  );
}

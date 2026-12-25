"use client";

import { useQuoteNo } from "@/lib/quotes/quote-no";
import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, BellPlus, Check } from "lucide-react";
import { DashboardPanel } from "@/components/dashboard/dashboard-panel";
import { MiniTabs, inrShort } from "@/components/dashboard/dashboard-bits";
import { STALE_DAYS, useCustomerName, useFollowUp, useStaleQuotes } from "@/components/dashboard/dashboard-data";
import { EmptyState } from "@/components/shared/empty-state";
import { cn } from "@/lib/utils";

const FULL_BAR_DAYS = 90;
type Tab = "all" | "30" | "60";

export function StaleQuotesPanel() {
  const stale = useStaleQuotes();
  const quoteNo = useQuoteNo();
  const customerName = useCustomerName();
  const { followed, followUp } = useFollowUp();
  const [tab, setTab] = useState<Tab>("all");
  const stuck = stale.reduce((sum, s) => sum + s.amount, 0);
  const shown = stale.filter((s) => tab === "all" || s.days >= Number(tab)).slice(0, 8);

  return (
    <DashboardPanel icon={AlertTriangle} tone="bg-warning-100 text-warning-900" title="Stale Quotes" count={stale.length} bodyClassName="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <p className="text-xs font-body text-grey-500">
          <span className="font-number font-semibold text-grey-900">{stale.length}</span> quotes waiting ·{" "}
          <span className="font-number font-semibold text-orange">{inrShort(stuck)}</span> stuck
        </p>
        <MiniTabs<Tab>
          tabs={[
            { key: "all", label: `${STALE_DAYS}+ days`, count: stale.length },
            { key: "30", label: "30+ days", count: stale.filter((s) => s.days >= 30).length },
            { key: "60", label: "60+ days", count: stale.filter((s) => s.days >= 60).length },
          ]}
          value={tab}
          onChange={setTab}
        />
      </div>
      {shown.length === 0 ? (
        <EmptyState icon={AlertTriangle} message={`No quotes untouched for ${tab === "all" ? STALE_DAYS : tab}+ days.`} />
      ) : (
        <ul className="-mx-2 flex flex-col">
          {shown.map(({ q, days, amount }) => {
            const red = days >= 40;
            return (
              <li key={q.id} className="group flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-light-600">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <Link href={`/quotes/new?id=${q.id}`} className="truncate text-[13px] font-body font-medium text-grey-800 hover:text-primary">
                    {customerName(q.customerId)} <span className="font-number text-grey-400">· {quoteNo(q)}</span>
                  </Link>
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 w-24 overflow-hidden rounded-full bg-light-600">
                      <span className={cn("bar-grow block h-full rounded-full", red ? "bg-error" : "bg-orange")} style={{ width: `${Math.min(100, (days / FULL_BAR_DAYS) * 100)}%` }} />
                    </div>
                    <span className={cn("font-number text-[11px] font-semibold", red ? "text-error" : "text-orange")}>{days}d idle</span>
                  </div>
                </div>
                <span className="shrink-0 font-number text-[13px] font-semibold text-grey-800">{inrShort(amount)}</span>
                <button
                  type="button"
                  disabled={followed.has(q.id)}
                  onClick={() => followUp(q)}
                  title="Add a follow-up task for today"
                  className="flex shrink-0 items-center gap-1 rounded-md border border-grey-200 bg-white px-2 py-1 text-[11px] font-body font-medium text-grey-600 transition-colors hover:border-primary hover:text-primary disabled:border-success-200 disabled:text-success"
                >
                  {followed.has(q.id) ? <Check className="h-3 w-3" /> : <BellPlus className="h-3 w-3" />}
                  {followed.has(q.id) ? "Added" : "Follow up"}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </DashboardPanel>
  );
}

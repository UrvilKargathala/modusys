"use client";

import { CalendarRange } from "lucide-react";
import { setSelectedYear, useSelectedYear } from "@/lib/store/year-store";

export function YearBanner() {
  const { year, current, isCurrent } = useSelectedYear();
  if (isCurrent) return null;
  return (
    <div role="status" className="mx-4 mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-warning bg-warning-200 px-3 py-2 text-sm font-body text-grey-900 lg:mx-6">
      <CalendarRange className="h-4 w-4 shrink-0" />
      <span className="min-w-0 flex-1">
        Viewing <span className="font-number font-semibold">{year}</span>. Quotes, purchases and production show this year only.
      </span>
      <button type="button" onClick={() => setSelectedYear(current)} className="rounded-lg border border-grey-200 bg-card px-2.5 py-1 text-xs font-semibold text-grey-900 transition-colors hover:bg-light-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
        Back to <span className="font-number">{current}</span>
      </button>
    </div>
  );
}

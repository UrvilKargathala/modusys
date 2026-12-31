"use client";

import { useMemo } from "react";
import { CalendarRange, ChevronDown } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useQuotes } from "@/lib/store/quotes-store";
import { usePurchaseOrders } from "@/lib/store/purchase-orders-store";
import { setSelectedYear, useSelectedYear } from "@/lib/store/year-store";
import { useYears } from "@/lib/store/years-store";
import { recordYear, yearList } from "@shared/year";
import { cn } from "@/lib/utils";

export function YearSwitcher({ variant = "pill", collapsed = false }: { variant?: "pill" | "row"; collapsed?: boolean }) {
  const { year, current, isCurrent } = useSelectedYear();
  const quotes = useQuotes();
  const orders = usePurchaseOrders();
  const made = useYears().years;
  const years = useMemo(
    () => yearList([year, ...made.map((y) => y.year), ...quotes.map((q) => recordYear(q.date, q.createdAt)), ...orders.map((o) => recordYear(o.poDate, o.createdAt))], current),
    [quotes, orders, made, year, current]
  );
  const label = `Year ${year}${isCurrent ? "" : ", an earlier year"}. Change year`;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={label}
        title={collapsed || variant === "pill" ? `Year ${year}` : undefined}
        className={cn(
          "flex items-center font-body font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary",
          variant === "row"
            ? cn(
                "w-full gap-3 rounded-xl border px-3 py-2 text-sm",
                isCurrent ? "border-grey-100 bg-light-600 text-grey-500 hover:bg-light-500 hover:text-grey-900" : "border-warning bg-warning-200 text-grey-900",
                collapsed && "mx-auto h-10 w-10 justify-center gap-0 p-0",
                collapsed && isCurrent && "border-transparent bg-transparent text-grey-600 hover:bg-light-600"
              )
            : cn("h-9 gap-1 rounded-full border px-2.5 text-xs", isCurrent ? "border-grey-100 text-grey-700 hover:bg-light-600" : "border-warning bg-warning-200 text-grey-900")
        )}
      >
        {variant === "row" && collapsed ? (
          <span className="font-number text-xs font-semibold">{String(year).slice(2)}</span>
        ) : (
          <>
            <CalendarRange className={cn("shrink-0", variant === "row" ? "h-[18px] w-[18px]" : "h-3.5 w-3.5")} />
            {variant === "row" && <span className="flex-1 text-left">Year</span>}
            <span className="font-number font-semibold text-grey-900">{year}</span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-grey-400" />
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-44">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="px-2.5 py-2 text-xs font-medium text-grey-500">Show data for</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={String(year)} onValueChange={(v) => setSelectedYear(Number(v))}>
            {years.map((y) => (
              <DropdownMenuRadioItem key={y} value={String(y)} closeOnClick className="px-2.5 py-2 text-sm">
                <span className="font-number">{y}</span>
                {y === current && <span className="rounded-full bg-primary-transparent px-1.5 py-0.5 text-[10px] font-medium text-primary">Current</span>}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

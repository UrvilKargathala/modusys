"use client";

import { useMemo, useState } from "react";
import { CalendarRange, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { CarryForwardDialog } from "@/components/templates/carry-forward-dialog";
import { useCustomers } from "@/lib/store/customers-store";
import { useArchitects } from "@/lib/store/architects-store";
import { useQuotes } from "@/lib/store/quotes-store";
import { usePurchaseOrders } from "@/lib/store/purchase-orders-store";
import { useYears, yearsStore } from "@/lib/store/years-store";
import { currentYear, setSelectedYear, useSelectedYear } from "@/lib/store/year-store";
import { useCurrentUser } from "@/lib/auth/session";
import { memberCheck, recordYear, yearList } from "@shared/year";
import { cn } from "@/lib/utils";

export function YearsSection() {
  const years = useYears();
  const customers = useCustomers();
  const architects = useArchitects();
  const quotes = useQuotes();
  const orders = usePurchaseOrders();
  const user = useCurrentUser();
  const { year: selected } = useSelectedYear();
  const canManage = user.role === "super-admin" || user.role === "admin";
  const [carryYear, setCarryYear] = useState<number | null>(null);
  const current = currentYear();
  const next = current + 1;
  const nextExists = years.years.some((y) => y.year === next);

  const rows = useMemo(() => {
    const quoteYears = quotes.map((q) => recordYear(q.date, q.createdAt));
    const orderYears = orders.map((o) => recordYear(o.poDate, o.createdAt));
    const list = yearList([...quoteYears, ...orderYears, ...customers.map((c) => recordYear(c.createdAt)), ...architects.map((a) => recordYear(a.createdAt)), ...years.years.map((y) => y.year)], current);
    return [...(nextExists ? [next] : []), ...list].map((year) => {
      const customerIn = memberCheck(customers, years.customers[year], year);
      const architectIn = memberCheck(architects, years.architects[year], year);
      return {
        year,
        status: year === current ? "Current" : year > current ? "Upcoming" : "Past",
        customers: customers.filter((c) => customerIn(c.id)).length,
        carried: (years.customers[year] ?? []).length,
        architects: architects.filter((a) => architectIn(a.id)).length,
        quotes: quoteYears.filter((y) => y === year).length,
        orders: orderYears.filter((y) => y === year).length,
        saved: years.snapshots.find((s) => s.year === year)?.takenAt ?? null,
      };
    });
  }, [years, customers, architects, quotes, orders, current, next, nextExists]);

  if (years.state === "error") {
    return (
      <Card role="alert" className="flex flex-col items-start gap-3 p-4">
        <p className="text-sm font-body text-error">Could not load the years.</p>
        <Button type="button" variant="outline" size="sm" onClick={() => void yearsStore.refresh()}>
          Try again
        </Button>
      </Card>
    );
  }
  if (years.state === "loading") {
    return (
      <div role="status" aria-label="Loading years" className="flex flex-col gap-3">
        <Skeleton className="h-10 w-full rounded-xl" />
        <Skeleton className="h-10 w-full rounded-xl" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl">
          <h2 className="font-heading text-lg font-semibold text-grey-900">Years</h2>
          <p className="text-sm font-body text-grey-500">Each year shows its own customers, quotes, purchases and production. Carry customers forward to keep working with them in a new year. Earlier years stay open for viewing and editing.</p>
        </div>
        {canManage && !nextExists && (
          <Button type="button" onClick={() => setCarryYear(next)}>
            <Plus className="h-4 w-4" />
            Create year <span className="font-number">{next}</span>
          </Button>
        )}
      </div>

      {!canManage && <p role="status" className="rounded-lg border border-grey-100 bg-light-600 px-3 py-2 text-sm font-body text-grey-600">Only an admin can create a year or carry customers forward.</p>}

      <div className="overflow-x-auto rounded-lg border border-grey-100">
        <table className="w-full min-w-[760px] text-left text-sm font-body">
          <thead className="bg-light-600 text-xs text-grey-500">
            <tr>
              <th scope="col" className="px-3 py-2 font-medium">Year</th>
              <th scope="col" className="px-3 py-2 font-medium">Customers</th>
              <th scope="col" className="px-3 py-2 font-medium">Architects</th>
              <th scope="col" className="px-3 py-2 font-medium">Quotes</th>
              <th scope="col" className="px-3 py-2 font-medium">Purchases</th>
              <th scope="col" className="px-3 py-2 font-medium">Templates</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-grey-100 bg-card">
            {rows.map((r) => (
              <tr key={r.year}>
                <th scope="row" className="px-3 py-2.5 font-normal">
                  <span className="flex items-center gap-2">
                    <span className="font-number text-base font-semibold text-grey-900">{r.year}</span>
                    <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-medium", r.status === "Current" ? "bg-primary-transparent text-primary" : r.status === "Upcoming" ? "bg-info-transparent text-info" : "bg-grey-transparent text-grey-600")}>{r.status}</span>
                  </span>
                </th>
                <td className="px-3 py-2.5 text-grey-900">
                  <span className="font-number">{r.customers}</span>
                  {r.carried > 0 && (
                    <span className="text-xs text-grey-500">
                      {" "}
                      (<span className="font-number">{r.carried}</span> carried)
                    </span>
                  )}
                </td>
                <td className="px-3 py-2.5 font-number text-grey-900">{r.architects}</td>
                <td className="px-3 py-2.5 font-number text-grey-900">{r.quotes}</td>
                <td className="px-3 py-2.5 font-number text-grey-900">{r.orders}</td>
                <td className="px-3 py-2.5 text-xs text-grey-600">
                  {r.year >= current ? "Live" : r.saved ? (
                    <>
                      Saved <span className="font-number">{new Date(r.saved).toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" })}</span>
                    </>
                  ) : "Not saved"}
                </td>
                <td className="px-3 py-2.5">
                  <span className="flex flex-wrap items-center justify-end gap-2">
                    {r.year <= current && r.year !== selected && (
                      <Button type="button" variant="ghost" size="sm" onClick={() => setSelectedYear(r.year)}>
                        View
                      </Button>
                    )}
                    {canManage && (
                      <Button type="button" variant="outline" size="sm" onClick={() => setCarryYear(r.year)}>
                        <CalendarRange className="h-4 w-4" />
                        Carry forward
                      </Button>
                    )}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {carryYear !== null && <CarryForwardDialog open onOpenChange={(o) => !o && setCarryYear(null)} year={carryYear} />}
    </div>
  );
}

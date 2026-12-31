"use client";

import { useMemo, useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useCustomers } from "@/lib/store/customers-store";
import { useArchitects } from "@/lib/store/architects-store";
import { useQuotes } from "@/lib/store/quotes-store";
import { usePurchaseOrders } from "@/lib/store/purchase-orders-store";
import { useYears, yearsStore } from "@/lib/store/years-store";
import { toastStore } from "@/lib/store/toast-store";
import { carryCandidates, linkedArchitects } from "@shared/year";
import { shortAddress } from "@shared/customer-address";
import { fullName } from "@shared/models/architect";
import { cn } from "@/lib/utils";

type Kind = "customers" | "architects";
type Row = { id: string; name: string; hint: string; open: boolean };

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function CarryForwardDialog({ open, onOpenChange, year, show = "customers" }: { open: boolean; onOpenChange: (open: boolean) => void; year: number; show?: Kind }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] max-w-2xl flex-col gap-4">{open && <Body year={year} show={show} close={() => onOpenChange(false)} />}</DialogContent>
    </Dialog>
  );
}

function Body({ year, show, close }: { year: number; show: Kind; close: () => void }) {
  const customers = useCustomers();
  const architects = useArchitects();
  const quotes = useQuotes();
  const orders = usePurchaseOrders();
  const years = useYears();
  const isNew = !years.years.some((y) => y.year === year);
  const carriedCustomers = years.customers[year];
  const carriedArchitects = years.architects[year];

  const input = useMemo(
    () => ({ customers, architects, quotes, orders, carried: { customers: carriedCustomers ?? [], architects: carriedArchitects ?? [] } }),
    [customers, architects, quotes, orders, carriedCustomers, carriedArchitects]
  );
  const candidates = useMemo(() => carryCandidates(input, year), [input, year]);

  const [tab, setTab] = useState<Kind>(show);
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<{ customers: Set<string>; architects: Set<string> } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const start = useMemo(
    () => ({ customers: new Set(isNew ? candidates.tickedCustomers : []), architects: new Set(isNew ? candidates.tickedArchitects : []) }),
    [isNew, candidates]
  );
  const now = picked ?? start;

  const rows: Record<Kind, Row[]> = useMemo(() => {
    const openWork = new Set(candidates.tickedCustomers);
    const linked = new Set(linkedArchitects(input, [...now.customers], candidates.architects));
    const c = new Set(candidates.customers);
    const a = new Set(candidates.architects);
    return {
      customers: customers.filter((x) => c.has(x.id)).map((x) => ({ id: x.id, name: x.name || "Customer", hint: shortAddress(x), open: openWork.has(x.id) })),
      architects: architects.filter((x) => a.has(x.id)).map((x) => ({ id: x.id, name: fullName(x) || "Architect", hint: x.company, open: linked.has(x.id) })),
    };
  }, [candidates, customers, architects, input, now.customers]);

  const added: Record<Kind, Row[]> = useMemo(
    () => ({
      customers: (carriedCustomers ?? []).map((id) => customers.find((x) => x.id === id)).filter((x) => !!x).map((x) => ({ id: x.id, name: x.name || "Customer", hint: shortAddress(x), open: false })),
      architects: (carriedArchitects ?? []).map((id) => architects.find((x) => x.id === id)).filter((x) => !!x).map((x) => ({ id: x.id, name: fullName(x) || "Architect", hint: x.company, open: false })),
    }),
    [carriedCustomers, carriedArchitects, customers, architects]
  );

  const q = search.trim().toLowerCase();
  const visible = rows[tab].filter((r) => !q || `${r.name} ${r.hint}`.toLowerCase().includes(q));
  const allVisibleTicked = visible.length > 0 && visible.every((r) => now[tab].has(r.id));

  const toggle = (kind: Kind, ids: string[], on: boolean) => {
    const next = { customers: new Set(now.customers), architects: new Set(now.architects) };
    for (const id of ids) {
      if (on) next[kind].add(id);
      else next[kind].delete(id);
    }
    if (kind === "customers" && on) for (const id of linkedArchitects(input, ids, candidates.architects)) next.architects.add(id);
    setPicked(next);
  };

  const submit = async () => {
    setBusy("save");
    const result = await yearsStore.add(year, [...now.customers], [...now.architects]);
    setBusy(null);
    if (!result.ok) return toastStore.show(result.error, "error");
    toastStore.show(isNew ? `Year ${year} is ready` : `Added to ${year}: ${plural(now.customers.size, "customer")}, ${plural(now.architects.size, "architect")}`, "success");
    close();
  };

  const remove = async (kind: Kind, row: Row) => {
    setBusy(row.id);
    const result = await yearsStore.remove(year, kind === "customers" ? [row.id] : [], kind === "architects" ? [row.id] : []);
    setBusy(null);
    toastStore.show(result.ok ? `${row.name} removed from ${year}` : result.error, result.ok ? "success" : "error");
  };

  const nothingToAdd = rows.customers.length === 0 && rows.architects.length === 0;
  const count = now.customers.size + now.architects.size;

  return (
    <>
      <DialogHeader>
        <DialogTitle>{isNew ? `Create year ${year}` : `Add to ${year} from previous years`}</DialogTitle>
        <DialogDescription>
          {isNew
            ? "Customers with open work are ticked. Their open quotes, purchase orders and production come with them."
            : "Tick the customers and architects to show in this year. Their open quotes, purchase orders and production come with them."}
        </DialogDescription>
      </DialogHeader>

      <div role="tablist" aria-label="What to carry forward" className="flex w-fit rounded-lg border border-grey-100 bg-card p-0.5">
        {(["customers", "architects"] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => {
              setTab(k);
              setSearch("");
            }}
            className={cn("rounded-md px-3 py-1.5 text-xs font-body font-medium outline-none focus-visible:ring-2 focus-visible:ring-primary", tab === k ? "bg-primary text-white" : "text-grey-600 hover:bg-light-600")}
          >
            {k === "customers" ? "Customers" : "Architects"}{" "}
            <span className="font-number">
              ({now[k].size}/{rows[k].length})
            </span>
          </button>
        ))}
      </div>

      {rows[tab].length === 0 ? (
        <p className="rounded-lg border border-grey-100 bg-light-600 px-3 py-6 text-center text-sm font-body text-grey-500">
          {tab === "customers" ? "Every customer from earlier years is already in" : "Every architect from earlier years is already in"} <span className="font-number">{year}</span>.
        </p>
      ) : (
        <div className="flex min-h-0 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-40 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-grey-300" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label={`Search ${tab}`}
                placeholder={tab === "customers" ? "Search customers" : "Search architects"}
                className="w-full rounded-lg border border-grey-100 bg-card py-2 pl-9 pr-3 text-sm font-body text-grey-900 outline-none focus:border-primary"
              />
            </div>
            <Button type="button" variant="outline" size="sm" disabled={visible.length === 0} onClick={() => toggle(tab, visible.map((r) => r.id), !allVisibleTicked)}>
              {allVisibleTicked ? "Untick all" : "Tick all"}
            </Button>
          </div>
          <ul aria-label={tab === "customers" ? "Customers from earlier years" : "Architects from earlier years"} className="min-h-0 flex-1 divide-y divide-grey-100 overflow-y-auto rounded-lg border border-grey-100 bg-card">
            {visible.length === 0 && <li className="px-3 py-4 text-center text-sm font-body text-grey-500">No matches.</li>}
            {visible.map((r) => (
              <li key={r.id}>
                <label className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-light-600">
                  <input type="checkbox" checked={now[tab].has(r.id)} onChange={(e) => toggle(tab, [r.id], e.target.checked)} className="h-4 w-4 shrink-0 accent-primary" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-body text-grey-900">{r.name}</span>
                    {r.hint && <span className="truncate text-xs font-body text-grey-500">{r.hint}</span>}
                  </span>
                  {r.open && <span className="shrink-0 rounded-full bg-warning-200 px-2 py-0.5 text-[10px] font-body font-medium text-grey-900">{tab === "customers" ? "Open work" : "Linked"}</span>}
                </label>
              </li>
            ))}
          </ul>
        </div>
      )}

      {added[tab].length > 0 && (
        <details className="rounded-lg border border-grey-100 bg-card">
          <summary className="cursor-pointer px-3 py-2 text-xs font-body font-medium text-grey-700">
            Already carried into <span className="font-number">{year}</span> (<span className="font-number">{added[tab].length}</span>)
          </summary>
          <ul className="max-h-40 divide-y divide-grey-100 overflow-y-auto border-t border-grey-100">
            {added[tab].map((r) => (
              <li key={r.id} className="flex items-center gap-3 px-3 py-1.5">
                <span className="min-w-0 flex-1 truncate text-sm font-body text-grey-900">{r.name}</span>
                <Button type="button" variant="ghost" size="icon-sm" disabled={busy !== null} aria-label={`Remove ${r.name} from ${year}`} onClick={() => void remove(tab, r)}>
                  {busy === r.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />}
                </Button>
              </li>
            ))}
          </ul>
        </details>
      )}

      <DialogFooter className="items-center gap-3 sm:justify-between">
        <p role="status" className="text-xs font-body text-grey-500">
          {plural(now.customers.size, "customer")} and {plural(now.architects.size, "architect")} ticked
        </p>
        <div className="flex gap-2">
          <Button type="button" variant="outline" disabled={busy !== null} onClick={close}>
            Cancel
          </Button>
          <Button type="button" disabled={busy !== null || (!isNew && (count === 0 || nothingToAdd))} onClick={() => void submit()}>
            {busy === "save" && <Loader2 className="h-4 w-4 animate-spin" />}
            {isNew ? `Create ${year}` : `Add to ${year}`}
          </Button>
        </div>
      </DialogFooter>
    </>
  );
}

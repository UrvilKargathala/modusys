"use client";

import { useMemo, useSyncExternalStore } from "react";
import { fetchJson } from "@/lib/store/api-sync";
import { useCustomers } from "@/lib/store/customers-store";
import { useArchitects } from "@/lib/store/architects-store";
import { useSelectedYear } from "@/lib/store/year-store";
import { memberCheck, orderShowsInYear, quoteShowsInYear } from "@shared/year";

export type YearsData = {
  state: "loading" | "ready" | "error";
  current: number;
  years: { year: number; createdAt: string }[];
  customers: Record<string, string[]>;
  architects: Record<string, string[]>;
  snapshots: { year: number; takenAt: string }[];
};

const EMPTY: YearsData = { state: "loading", current: 0, years: [], customers: {}, architects: {}, snapshots: [] };
let data: YearsData = EMPTY;
let hydrated = false;
const listeners = new Set<() => void>();

function set(next: Omit<YearsData, "state">) {
  data = { state: "ready", current: next.current, years: next.years, customers: next.customers, architects: next.architects, snapshots: next.snapshots ?? [] };
  for (const l of listeners) l();
}

async function load() {
  const next = await fetchJson<YearsData>("/api/years");
  if (next) set(next);
  else if (data.state !== "ready") {
    data = { ...data, state: "error" };
    for (const l of listeners) l();
  }
}

async function change(method: "POST" | "DELETE", year: number, customerIds: string[], architectIds: string[]): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const res = await fetch(`/api/years/${year}/members`, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ customerIds, architectIds }) });
    const body = (await res.json().catch(() => null)) as (YearsData & { error?: string }) | null;
    if (!res.ok || !body) return { ok: false, error: body?.error ?? (res.status === 403 ? "Only an admin can change a year." : "The server could not save this. Try again.") };
    set(body);
    return { ok: true };
  } catch {
    return { ok: false, error: "No connection. Check the internet and try again." };
  }
}

export const yearsStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    if (!hydrated && typeof window !== "undefined") {
      hydrated = true;
      void load();
    }
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot: () => data,
  getServerSnapshot: () => EMPTY,
  refresh: load,
  add: (year: number, customerIds: string[], architectIds: string[]) => change("POST", year, customerIds, architectIds),
  remove: (year: number, customerIds: string[], architectIds: string[]) => change("DELETE", year, customerIds, architectIds),
};

export function useYears() {
  return useSyncExternalStore(yearsStore.subscribe, yearsStore.getSnapshot, yearsStore.getServerSnapshot);
}

export function useYearScope() {
  const { year, current, isCurrent } = useSelectedYear();
  const years = useYears();
  const customers = useCustomers();
  const architects = useArchitects();
  return useMemo(() => {
    const customerIn = memberCheck(customers, years.customers[year], year);
    const architectIn = memberCheck(architects, years.architects[year], year);
    return {
      year,
      current,
      isCurrent,
      customerIn,
      architectIn,
      customerCarried: (id: string) => (years.customers[year] ?? []).includes(id),
      architectCarried: (id: string) => (years.architects[year] ?? []).includes(id),
      showsQuote: (q: Parameters<typeof quoteShowsInYear>[0]) => quoteShowsInYear(q, year, current, customerIn),
      showsOrder: (o: Parameters<typeof orderShowsInYear>[0]) => orderShowsInYear(o, year, current, customerIn),
    };
  }, [year, current, isCurrent, years, customers, architects]);
}

"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { Customer } from "@shared/models/customer";
import { markEdited } from "@/lib/store/recent-edits";

const EMPTY_CUSTOMERS: Customer[] = [];
let all: Customer[] = EMPTY_CUSTOMERS;
let hydrated = false;
let hydratedOnce = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

let pendingWrites = 0;
let writeVersion = 0;

function trackWrite<T>(p: Promise<T>): Promise<T> {
  pendingWrites++;
  writeVersion++;
  return p.finally(() => {
    pendingWrites--;
    writeVersion++;
  });
}

async function refetch() {
  const version = writeVersion;
  try {
    const res = await fetch("/api/customers", { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as Customer[];
    if (pendingWrites > 0 || version !== writeVersion) return;
    if (hydratedOnce && JSON.stringify(data) === JSON.stringify(all)) return;
    hydratedOnce = true;
    all = data;
    emit();
  } catch {
  }
}

function ensureHydrated() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  void refetch();
}

export type NewCustomerInput = {
  prefix: string;
  firstName: string;
  lastName: string;
  customerCode: string;
  mobile: string;
  email: string;
  gst: string;
  address: string;
  city: string;
  state: string;
  postcode: string;
  birthdayMonth: string;
  birthdayDay: string;
  birthdayYear: string;
  architectId?: string;
  createdById: string;
};

export const customersStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot() {
    ensureHydrated();
    return all;
  },
  getServerSnapshot() {
    return EMPTY_CUSTOMERS;
  },
  async createCustomer(input: NewCustomerInput): Promise<Customer> {
    ensureHydrated();
    const res = await fetch("/api/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    if (!res.ok) throw new Error("Could not add the customer");
    const created = (await res.json()) as Customer;
    all = [created, ...all];
    emit();
    markEdited(created.id);
    return created;
  },
  updateStage(id: string, stage: string) {
    markEdited(id);
    ensureHydrated();
    all = all.map((c) => (c.id === id ? { ...c, stage: stage as Customer["stage"] } : c));
    emit();
    return trackWrite(fetch(`/api/customers/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stage }),
      keepalive: true,
    })).then((r) => {
      if (!r.ok) throw new Error("stage update failed");
    });
  },
  stageMovedOnServer(id: string, stage: string) {
    markEdited(id);
    writeVersion++;
    all = all.map((c) => (c.id === id ? { ...c, stage: stage as Customer["stage"] } : c));
    emit();
  },
  updateCustomer(id: string, fields: Partial<Customer>) {
    markEdited(id);
    ensureHydrated();
    all = all.map((c) => (c.id === id ? { ...c, ...fields } : c));
    emit();
    trackWrite(fetch(`/api/customers/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(fields),
      keepalive: true,
    })).catch(refetch);
  },
  deleteCustomer(id: string) {
    ensureHydrated();
    all = all.filter((c) => c.id !== id);
    emit();
    fetch(`/api/customers/${id}`, { method: "DELETE" }).catch(refetch);
  },
  restoreCustomer(id: string) {
    markEdited(id);
    ensureHydrated();
    fetch(`/api/customers/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deletedAt: null }),
    }).then(refetch, refetch);
  },
};

const MIN_GAP_MS = 10_000;
let lastFetch = Date.now();
let watchers = 0;

function refreshOnReturn() {
  if (document.hidden || Date.now() - lastFetch < MIN_GAP_MS) return;
  lastFetch = Date.now();
  void refetch();
}

function startWatching() {
  if (watchers++ > 0) return;
  document.addEventListener("visibilitychange", refreshOnReturn);
  window.addEventListener("focus", refreshOnReturn);
}

function stopWatching() {
  if (--watchers > 0) return;
  document.removeEventListener("visibilitychange", refreshOnReturn);
  window.removeEventListener("focus", refreshOnReturn);
}

export function useCustomers() {
  const customers = useSyncExternalStore(
    customersStore.subscribe,
    customersStore.getSnapshot,
    customersStore.getServerSnapshot
  );
  useEffect(() => {
    startWatching();
    return stopWatching;
  }, []);
  return customers;
}

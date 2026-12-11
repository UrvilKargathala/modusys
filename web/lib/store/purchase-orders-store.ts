"use client";

import { useSyncExternalStore } from "react";
import { asPoStatus, type PoStatus, type PurchaseOrder, type PurchaseOrderLine } from "@shared/purchase-order";
import { markEdited } from "@/lib/store/recent-edits";

const EMPTY: PurchaseOrder[] = [];
let orders: PurchaseOrder[] = EMPTY;
let loaded = false;
let hydrated = false;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

async function refetch() {
  try {
    const res = await fetch("/api/purchase-orders", { cache: "no-store" });
    if (!res.ok) return;
    orders = (await res.json()) as PurchaseOrder[];
    loaded = true;
    emit();
  } catch {
  }
}

function ensureHydrated() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  void refetch();
}

async function save(res: Response): Promise<PurchaseOrder> {
  if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Could not save purchase order");
  return (await res.json()) as PurchaseOrder;
}

function put(po: PurchaseOrder) {
  orders = orders.some((o) => o.id === po.id) ? orders.map((o) => (o.id === po.id ? po : o)) : [po, ...orders];
  emit();
}

export type PurchaseOrderInput = Omit<PurchaseOrder, "id" | "createdAt" | "vendorName" | "lines" | "status"> & { lines: Omit<PurchaseOrderLine, "id">[] };

export const purchaseOrdersStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot() {
    ensureHydrated();
    return orders;
  },
  getServerSnapshot() {
    return EMPTY;
  },
  isLoaded: () => loaded,
  refetch,
  async create(input: PurchaseOrderInput): Promise<PurchaseOrder> {
    ensureHydrated();
    const po = await save(
      await fetch("/api/purchase-orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) })
    );
    put(po);
    void import("@/lib/purchase-orders/job-flow").then((m) => m.advanceJobFromOrder(po, true));
    markEdited(po.id);
    return po;
  },
  async update(id: string, fields: Partial<PurchaseOrderInput> & { status?: PoStatus }): Promise<PurchaseOrder> {
    markEdited(id);
    const before = orders.find((o) => o.id === id)?.status;
    const po = await save(
      await fetch(`/api/purchase-orders/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(fields) })
    );
    put(po);
    if (po.material.proforma && (before === undefined || asPoStatus(before) !== asPoStatus(po.status))) void import("@/lib/purchase-orders/job-flow").then((m) => m.advanceJobFromOrder(po, false));
    markEdited(po.id);
    return po;
  },
  async remove(id: string) {
    const res = await fetch(`/api/purchase-orders/${id}`, { method: "DELETE" });
    if (!res.ok) throw new Error("Could not delete purchase order");
    orders = orders.filter((o) => o.id !== id);
    emit();
  },
};

export function usePurchaseOrders() {
  return useSyncExternalStore(purchaseOrdersStore.subscribe, purchaseOrdersStore.getSnapshot, purchaseOrdersStore.getServerSnapshot);
}

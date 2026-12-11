"use client";

import { useSyncExternalStore } from "react";
import type { PurchaseFurniturePriceItem } from "@shared/models/pricing";
import { fetchJson, makeDebouncedPut } from "@/lib/store/api-sync";
import { makeUniqueVariantId, normalizeVariantId } from "@shared/variant-id";
import { markEdited } from "@/lib/store/recent-edits";

const EMPTY: PurchaseFurniturePriceItem[] = [];
let items: PurchaseFurniturePriceItem[] = EMPTY;
let hydrated = false;
let idCounter = 0;
const listeners = new Set<() => void>();

const putAll = makeDebouncedPut("/api/pricing/purchase-furniture");
const persist = () => putAll(items);

function emit() {
  for (const l of listeners) l();
}

function load() {
  void fetchJson<PurchaseFurniturePriceItem[]>("/api/pricing/purchase-furniture").then((data) => {
    if (data) putAll.markLoaded();
    if (data && data.length > 0) {
      items = data;
      emit();
    }
  });
}

function ensureHydrated() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  load();
  window.addEventListener("focus", load);
}

export type NewPurchaseFurnitureInput = Omit<PurchaseFurniturePriceItem, "id" | "createdAt">;

export const purchaseFurnitureStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot() {
    ensureHydrated();
    return items;
  },
  getServerSnapshot() {
    return EMPTY;
  },
  takenVariantIds(excludeId?: string): Set<string> {
    ensureHydrated();
    return new Set(items.filter((i) => !i.deleted && i.id !== excludeId && i.variantId).map((i) => normalizeVariantId(i.variantId)));
  },
  isVariantIdTaken(variantId: string, excludeId?: string) {
    return purchaseFurnitureStore.takenVariantIds(excludeId).has(normalizeVariantId(variantId));
  },
  create(input: NewPurchaseFurnitureInput) {
    ensureHydrated();
    const variantId = makeUniqueVariantId(input.variantId, purchaseFurnitureStore.takenVariantIds());
    const created: PurchaseFurniturePriceItem = { ...input, variantId, id: `pfp-new-${Date.now()}-${++idCounter}`, createdAt: new Date().toISOString() };
    items = [...items, created];
    persist();
    emit();
    markEdited(created.id);
    return created;
  },
  update(id: string, fields: NewPurchaseFurnitureInput) {
    markEdited(id);
    ensureHydrated();
    items = items.map((i) => (i.id === id ? { ...i, ...fields } : i));
    persist();
    emit();
  },
  remove(id: string) {
    ensureHydrated();
    items = items.map((i) => (i.id === id ? { ...i, deleted: true } : i));
    persist();
    emit();
  },
  restore(id: string) {
    markEdited(id);
    ensureHydrated();
    const taken = purchaseFurnitureStore.takenVariantIds(id);
    items = items.map((i) => (i.id === id ? { ...i, deleted: false, variantId: makeUniqueVariantId(i.variantId, taken) } : i));
    persist();
    emit();
  },
};

export function usePurchaseFurniturePriceItems() {
  const all = useSyncExternalStore(purchaseFurnitureStore.subscribe, purchaseFurnitureStore.getSnapshot, purchaseFurnitureStore.getServerSnapshot);
  return all.filter((i) => !i.deleted);
}

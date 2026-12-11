"use client";

import { useSyncExternalStore } from "react";
import type { FurniturePriceItem, HardwarePriceItem } from "@shared/models/pricing";
import { fetchJson, makeDebouncedPut } from "@/lib/store/api-sync";
import { makeUniqueVariantId, normalizeVariantId } from "@shared/variant-id";
import { markEdited } from "@/lib/store/recent-edits";

const EMPTY_FURNITURE: FurniturePriceItem[] = [];
let furnitureItems: FurniturePriceItem[] = EMPTY_FURNITURE;
const EMPTY_HARDWARE: HardwarePriceItem[] = [];
let hardwareItems: HardwarePriceItem[] = EMPTY_HARDWARE;
let hydrated = false;
let idCounter = 0;
const listeners = new Set<() => void>();

const putFurniture = makeDebouncedPut("/api/pricing/furniture");
const putHardware = makeDebouncedPut("/api/pricing/hardware");
let furnitureLoaded = false;
let hardwareLoaded = false;
function persist() {
  if (furnitureLoaded) putFurniture(furnitureItems);
  if (hardwareLoaded) putHardware(hardwareItems);
}

function emit() {
  for (const listener of listeners) listener();
}

function ensureHydrated() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  void fetchJson<FurniturePriceItem[]>("/api/pricing/furniture").then((data) => {
    if (data) {
      furnitureLoaded = true;
      putFurniture.markLoaded();
    }
    if (data) {
      furnitureItems = data;
      emit();
    }
  });
  void fetchJson<HardwarePriceItem[]>("/api/pricing/hardware").then((data) => {
    if (data) {
      hardwareLoaded = true;
      putHardware.markLoaded();
    }
    if (data) {
      hardwareItems = data;
      emit();
    }
  });
}

export type NewFurniturePriceInput = Omit<FurniturePriceItem, "id" | "createdAt">;
export type NewHardwarePriceInput = Omit<HardwarePriceItem, "id" | "createdAt">;

export const pricingListStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getFurnitureSnapshot() {
    ensureHydrated();
    return furnitureItems;
  },
  getFurnitureServerSnapshot() {
    return EMPTY_FURNITURE;
  },
  getHardwareSnapshot() {
    ensureHydrated();
    return hardwareItems;
  },
  getHardwareServerSnapshot() {
    return EMPTY_HARDWARE;
  },

  findDuplicateFurniture(input: NewFurniturePriceInput, excludeId?: string): FurniturePriceItem | null {
    ensureHydrated();
    return (
      furnitureItems.find(
        (i) =>
          !i.deleted &&
          i.id !== excludeId &&
          i.thicknessId === input.thicknessId &&
          i.rawMaterialTypeId === input.rawMaterialTypeId &&
          i.internalColourId === input.internalColourId &&
          i.externalColourId === input.externalColourId
      ) ?? null
    );
  },
  takenVariantIds(excludeId?: string): Set<string> {
    ensureHydrated();
    return new Set(
      furnitureItems.filter((i) => !i.deleted && i.id !== excludeId && i.variantId).map((i) => normalizeVariantId(i.variantId))
    );
  },
  isVariantIdTaken(variantId: string, excludeId?: string) {
    return pricingListStore.takenVariantIds(excludeId).has(normalizeVariantId(variantId));
  },
  createFurnitureItem(input: NewFurniturePriceInput) {
    ensureHydrated();
    const variantId = makeUniqueVariantId(input.variantId, pricingListStore.takenVariantIds());
    const created: FurniturePriceItem = { ...input, variantId, id: `fpl-new-${Date.now()}-${++idCounter}`, createdAt: new Date().toISOString() };
    furnitureItems = [...furnitureItems, created];
    persist();
    emit();
    markEdited(created.id);
    return created;
  },
  updateFurnitureItem(id: string, fields: NewFurniturePriceInput) {
    markEdited(id);
    ensureHydrated();
    furnitureItems = furnitureItems.map((i) => (i.id === id ? { ...i, ...fields } : i));
    persist();
    emit();
  },
  deleteFurnitureItem(id: string) {
    ensureHydrated();
    furnitureItems = furnitureItems.map((i) => (i.id === id ? { ...i, deleted: true } : i));
    persist();
    emit();
  },
  restoreFurnitureItem(id: string) {
    markEdited(id);
    ensureHydrated();
    const taken = pricingListStore.takenVariantIds(id);
    furnitureItems = furnitureItems.map((i) =>
      i.id === id ? { ...i, deleted: false, variantId: makeUniqueVariantId(i.variantId, taken) } : i
    );
    persist();
    emit();
  },

  isArticleNoTaken(articleNo: string, excludeId?: string) {
    ensureHydrated();
    return hardwareItems.some(
      (i) => !i.deleted && i.id !== excludeId && i.articleNo.toLowerCase() === articleNo.toLowerCase()
    );
  },
  createHardwareItem(input: NewHardwarePriceInput) {
    ensureHydrated();
    const created: HardwarePriceItem = { ...input, id: `hpl-new-${Date.now()}-${++idCounter}`, createdAt: new Date().toISOString() };
    hardwareItems = [...hardwareItems, created];
    persist();
    emit();
    markEdited(created.id);
    return created;
  },
  updateHardwareItem(id: string, fields: Partial<NewHardwarePriceInput>) {
    markEdited(id);
    ensureHydrated();
    hardwareItems = hardwareItems.map((i) => (i.id === id ? { ...i, ...fields } : i));
    persist();
    emit();
  },
  deleteHardwareItem(id: string) {
    ensureHydrated();
    hardwareItems = hardwareItems.map((i) => (i.id === id ? { ...i, deleted: true } : i));
    persist();
    emit();
  },
  restoreHardwareItem(id: string) {
    markEdited(id);
    ensureHydrated();
    hardwareItems = hardwareItems.map((i) => (i.id === id ? { ...i, deleted: false } : i));
    persist();
    emit();
  },
  bulkSetCategory(ids: string[], categoryId: string) {
    markEdited(...ids);
    ensureHydrated();
    const idSet = new Set(ids);
    hardwareItems = hardwareItems.map((i) => (idSet.has(i.id) ? { ...i, categoryId } : i));
    persist();
    emit();
  },
  bulkSetBrand(ids: string[], brandId: string) {
    markEdited(...ids);
    ensureHydrated();
    const idSet = new Set(ids);
    hardwareItems = hardwareItems.map((i) => (idSet.has(i.id) ? { ...i, brandId } : i));
    persist();
    emit();
  },
  bulkAdjustDiscount(ids: string[], deltaPct: number) {
    markEdited(...ids);
    ensureHydrated();
    const idSet = new Set(ids);
    hardwareItems = hardwareItems.map((i) =>
      idSet.has(i.id) ? { ...i, discountPct: Math.min(100, Math.max(0, i.discountPct + deltaPct)) } : i
    );
    persist();
    emit();
  },
};

export function useFurniturePriceItems() {
  const all = useSyncExternalStore(
    pricingListStore.subscribe,
    pricingListStore.getFurnitureSnapshot,
    pricingListStore.getFurnitureServerSnapshot
  );
  return all.filter((i) => !i.deleted);
}

export function useHardwarePriceItems() {
  const all = useSyncExternalStore(
    pricingListStore.subscribe,
    pricingListStore.getHardwareSnapshot,
    pricingListStore.getHardwareServerSnapshot
  );
  return all.filter((i) => !i.deleted);
}

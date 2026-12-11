"use client";

import { useSyncExternalStore } from "react";
import type { UnitType, FurnitureLineItem } from "@shared/models/unit-type";
import { fetchJson, makeDebouncedPut } from "@/lib/store/api-sync";
import { markEdited } from "@/lib/store/recent-edits";

const EMPTY_ITEMS: UnitType[] = [];
let items: UnitType[] = EMPTY_ITEMS;
let hydrated = false;
const listeners = new Set<() => void>();

const putAll = makeDebouncedPut("/api/unit-types");
function persist() {
  putAll(items);
}

type UnitTypeLinePick = Pick<UnitType, "cabinetTypeLinks" | "components" | "externalFinishes" | "otherPanels" | "hardware">;

const FURNITURE_KEYS = ["componentTypeId", "thicknessId", "rawMaterialTypeId", "internalColourId", "externalColourId"] as const;

function furnitureMatches(pick: FurnitureLineItem, line: FurnitureLineItem) {
  const keys = FURNITURE_KEYS.filter((k) => pick[k]);
  return keys.length > 0 && keys.every((k) => pick[k] === line[k]);
}

function hardwareMatches(pick: UnitTypeLinePick["hardware"][number], line: UnitTypeLinePick["hardware"][number]) {
  if (pick.hardwareItemId) return pick.hardwareItemId === line.hardwareItemId;
  const keys = (["categoryId", "brandId"] as const).filter((k) => pick[k]);
  return keys.length > 0 && keys.every((k) => pick[k] === line[k]);
}

export function findMatchingLines(unit: UnitType, pick: UnitTypeLinePick) {
  const cabinetIds = new Set(pick.cabinetTypeLinks.map((l) => l.cabinetTypeId).filter(Boolean));
  const links = unit.cabinetTypeLinks.filter((l) => cabinetIds.has(l.cabinetTypeId));
  const linkIds = new Set(links.map((l) => l.id));
  const pickedComponents = pick.components.filter((c) => !c.sourceLinkId);
  const components = unit.components.filter((c) => (c.sourceLinkId && linkIds.has(c.sourceLinkId)) || pickedComponents.some((p) => furnitureMatches(p, c)));
  const externalFinishes = unit.externalFinishes.filter((l) => pick.externalFinishes.some((p) => furnitureMatches(p, l)));
  const otherPanels = unit.otherPanels.filter((l) => pick.otherPanels.some((p) => furnitureMatches(p, l)));
  const hardware = unit.hardware.filter((l) => pick.hardware.some((p) => hardwareMatches(p, l)));
  return {
    links,
    components,
    externalFinishes,
    otherPanels,
    hardware,
    count: links.length + components.length + externalFinishes.length + otherPanels.length + hardware.length,
  };
}

function emit() {
  for (const listener of listeners) listener();
}

function ensureHydrated() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  void fetchJson<UnitType[]>("/api/unit-types").then((data) => {
    if (data) putAll.markLoaded();
    if (data) {
      items = data;
      emit();
    }
  });
}

export type NewUnitTypeInput = Omit<UnitType, "id" | "createdAt">;

export const unitTypeStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot() {
    ensureHydrated();
    return items;
  },
  getServerSnapshot() {
    return EMPTY_ITEMS;
  },
  isShortCodeTaken(shortCode: string, excludeId?: string) {
    ensureHydrated();
    return items.some(
      (i) => !i.deleted && i.id !== excludeId && i.shortCode.trim().toLowerCase() === shortCode.trim().toLowerCase()
    );
  },
  createUnitType(input: NewUnitTypeInput) {
    ensureHydrated();
    const created: UnitType = { ...input, id: `ut-new-${Date.now()}`, createdAt: new Date().toISOString() };
    items = [...items, created];
    persist();
    emit();
    markEdited(created.id);
    return created;
  },
  updateUnitType(id: string, fields: NewUnitTypeInput) {
    markEdited(id);
    ensureHydrated();
    items = items.map((i) => (i.id === id ? { ...i, ...fields } : i));
    persist();
    emit();
  },
  bulkAddLines(unitIds: string[], add: Pick<UnitType, "cabinetTypeLinks" | "components" | "externalFinishes" | "otherPanels" | "hardware">) {
    markEdited(...unitIds);
    ensureHydrated();
    const ids = new Set(unitIds);
    let seq = 0;
    const freshId = (prefix: string) => `${prefix}-new-${Date.now()}-${(seq += 1)}-${Math.random().toString(36).slice(2, 6)}`;
    let added = 0;
    let skipped = 0;
    items = items.map((u) => {
      if (!ids.has(u.id)) return u;
      const linkIds = new Map(add.cabinetTypeLinks.map((l) => [l.id, freshId("utl")] as const));
      const links = add.cabinetTypeLinks.map((l) => ({ ...l, id: linkIds.get(l.id)! }));
      const components = add.components.map((c) => ({
        ...c,
        id: freshId("utc"),
        sourceLinkId: c.sourceLinkId ? linkIds.get(c.sourceLinkId) : undefined,
        ...(c.sourceLinkId ? {} : { isExtra: true }),
      }));
      const furniture = (list: FurnitureLineItem[]) => list.map((l) => ({ ...l, id: freshId("utc") }));
      const have = new Set(u.hardware.map((h) => h.hardwareItemId).filter(Boolean));
      const hardware = add.hardware
        .filter((h) => {
          if (h.hardwareItemId && have.has(h.hardwareItemId)) {
            skipped += 1;
            return false;
          }
          return true;
        })
        .map((h) => ({ ...h, id: freshId("uth") }));
      added += components.length + add.externalFinishes.length + add.otherPanels.length + hardware.length;
      return {
        ...u,
        cabinetTypeLinks: [...u.cabinetTypeLinks, ...links],
        components: [...u.components, ...components],
        externalFinishes: [...u.externalFinishes, ...furniture(add.externalFinishes)],
        otherPanels: [...u.otherPanels, ...furniture(add.otherPanels)],
        hardware: [...u.hardware, ...hardware],
      };
    });
    persist();
    emit();
    return { added, skipped };
  },
  bulkRemoveLines(unitIds: string[], pick: UnitTypeLinePick) {
    markEdited(...unitIds);
    ensureHydrated();
    const ids = new Set(unitIds);
    let removed = 0;
    items = items.map((u) => {
      if (!ids.has(u.id)) return u;
      const m = findMatchingLines(u, pick);
      if (m.count === 0) return u;
      removed += m.count;
      const drop = (list: { id: string }[]) => new Set(list.map((l) => l.id));
      const links = drop(m.links);
      const comps = drop(m.components);
      const ext = drop(m.externalFinishes);
      const panels = drop(m.otherPanels);
      const hw = drop(m.hardware);
      return {
        ...u,
        cabinetTypeLinks: u.cabinetTypeLinks.filter((l) => !links.has(l.id)),
        components: u.components.filter((l) => !comps.has(l.id)),
        externalFinishes: u.externalFinishes.filter((l) => !ext.has(l.id)),
        otherPanels: u.otherPanels.filter((l) => !panels.has(l.id)),
        hardware: u.hardware.filter((l) => !hw.has(l.id)),
      };
    });
    persist();
    emit();
    return { removed };
  },
  deleteUnitType(id: string) {
    ensureHydrated();
    items = items.map((i) => (i.id === id ? { ...i, deleted: true } : i));
    persist();
    emit();
  },
  restoreUnitType(id: string) {
    markEdited(id);
    ensureHydrated();
    items = items.map((i) => (i.id === id ? { ...i, deleted: false } : i));
    persist();
    emit();
  },
  duplicateUnitType(id: string) {
    ensureHydrated();
    const source = items.find((i) => i.id === id);
    if (!source) return null;

    let shortCode = `${source.shortCode}-COPY`;
    let n = 2;
    while (items.some((i) => !i.deleted && i.shortCode.toLowerCase() === shortCode.toLowerCase())) {
      shortCode = `${source.shortCode}-COPY${n}`;
      n += 1;
    }
    const freshId = (prefix: string) => `${prefix}-new-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const linkIdMap = new Map(source.cabinetTypeLinks.map((link) => [link.id, freshId("utl")]));
    const created: UnitType = {
      ...source,
      id: `ut-new-${Date.now()}`,
      name: `${source.name} (Copy)`,
      shortCode,
      deleted: false,
      createdAt: new Date().toISOString(),
      cabinetTypeLinks: source.cabinetTypeLinks.map((link) => ({ ...link, id: linkIdMap.get(link.id)! })),
      components: source.components.map((c) => ({
        ...c,
        id: freshId("utc"),
        sourceLinkId: c.sourceLinkId ? linkIdMap.get(c.sourceLinkId) : undefined,
      })),
      externalFinishes: source.externalFinishes.map((c) => ({ ...c, id: freshId("utc") })),
      otherPanels: source.otherPanels.map((c) => ({ ...c, id: freshId("utc") })),
      hardware: source.hardware.map((h) => ({ ...h, id: freshId("uth") })),
    };
    items = [...items, created];
    persist();
    emit();
    markEdited(created.id);
    return created;
  },
};

export function useUnitTypes() {
  const all = useSyncExternalStore(unitTypeStore.subscribe, unitTypeStore.getSnapshot, unitTypeStore.getServerSnapshot);
  return all.filter((i) => !i.deleted);
}

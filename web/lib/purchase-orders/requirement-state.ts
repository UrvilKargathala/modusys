"use client";

import { useMemo, useSyncExternalStore } from "react";
import type { Quote } from "@shared/models/quote";
import type { PurchaseOrder } from "@shared/purchase-order";
import { buildPoFromQuote } from "@/lib/purchase-orders/purchase-order-from-quote";
import { requirementProgress, sentLines } from "@/lib/purchase-orders/requirement-progress";
import { materialSpecStore } from "@/lib/store/material-spec-store";
import { useUnitTypes } from "@/lib/store/unit-type-store";
import { useHardwarePriceItems } from "@/lib/store/pricing-list-store";

type Ctx = Parameters<typeof buildPoFromQuote>[1];

export function requirementState(ro: { id: string; quoteId: string; data: Quote }, orders: PurchaseOrder[], ctx: Ctx) {
  const built = buildPoFromQuote(ro.data, ctx);
  const ids = [...new Set(built.lines.map((l) => l.sourceId ?? "").filter(Boolean))];
  const sent = sentLines(ro.id, ro.quoteId, orders, ids);
  return { built, ids, sent, progress: requirementProgress(ids, sent) };
}

export function useBuildCtx(): Ctx {
  const materials = useSyncExternalStore(materialSpecStore.subscribe, materialSpecStore.getSnapshot, materialSpecStore.getServerSnapshot);
  const unitTypes = useUnitTypes();
  const hardwareItems = useHardwarePriceItems();
  return useMemo(() => ({ materials, unitTypes, hardwareItems }), [materials, unitTypes, hardwareItems]);
}

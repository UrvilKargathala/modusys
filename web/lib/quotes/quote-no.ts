"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { materialSpecStore } from "@/lib/store/material-spec-store";
import { quoteNumberWithCode } from "@shared/quote-number";

type Numbered = { quoteNumber: string; productTypeId?: string | null };

export function quoteNoOf(q: Numbered): string {
  const type = materialSpecStore.getSnapshot().find((i) => i.category === "product-type" && i.id === q.productTypeId);
  return quoteNumberWithCode(q.quoteNumber, type?.description);
}

export function useQuoteNo(): (q: Numbered) => string {
  const items = useSyncExternalStore(materialSpecStore.subscribe, materialSpecStore.getSnapshot, materialSpecStore.getServerSnapshot);
  const codes = useMemo(() => new Map(items.filter((i) => i.category === "product-type").map((i) => [i.id, i.description])), [items]);
  return useCallback((q) => quoteNumberWithCode(q.quoteNumber, codes.get(q.productTypeId ?? "")), [codes]);
}

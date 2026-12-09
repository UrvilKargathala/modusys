"use client";

import { createProcurementCopy } from "@/lib/purchase-order-auto";
import { useSyncExternalStore } from "react";
import { mockQuotes, type Quote } from "@shared/mock/quote";
import { fetchJson } from "@/lib/store/api-sync";

let quotes: Quote[] = mockQuotes;
let hydrated = false;
let loading: Promise<unknown> = Promise.resolve();
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function ensureHydrated() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  loading = fetchJson<Quote[]>("/api/quotes").then((data) => {
    if (data && data.length > 0) {
      quotes = data;
      emit();
    }
  });
}

function pad(n: number, width: number) {
  return String(n).padStart(width, "0");
}

export function generateQuoteNumber(existing: Quote[], date = new Date()): string {
  const dd = pad(date.getDate(), 2);
  const mm = pad(date.getMonth() + 1, 2);
  const yy = pad(date.getFullYear() % 100, 2);
  const prefix = `QT-${dd}${mm}${yy}-`;
  const sameDay = new Set(existing.filter((q) => q.quoteNumber.startsWith(prefix)).map((q) => parseQuoteNumber(q.quoteNumber)?.base ?? q.quoteNumber));
  return `${prefix}${pad(sameDay.size + 1, 2)}`;
}

function uniqueQuoteNumber(desired: string, existing: Quote[], excludeId: string): string {
  const collides = (n: string) => existing.some((q) => q.quoteNumber === n && q.id !== excludeId);
  if (!collides(desired)) return desired;
  const match = desired.match(/^(.*-)(\d+)$/);
  if (!match) return desired;
  const [, prefix, digits] = match;
  let n = Number(digits);
  let candidate = desired;
  while (collides(candidate)) {
    n += 1;
    candidate = `${prefix}${pad(n, digits.length)}`;
  }
  return candidate;
}

import { parseQuoteNumber } from "@/lib/quote-number";
export { parseQuoteNumber };

export function subQuoteNumbers(siblingNumbers: string[]): { number: string; renameOldestTo?: string } | null {
  const oldest = parseQuoteNumber(siblingNumbers[0] ?? "");
  if (!oldest) return null;
  const letters = siblingNumbers.map(parseQuoteNumber).filter((p) => p && p.base === oldest.base && p.letter).map((p) => p!.letter);
  if (!oldest.letter) letters.push("A");
  const next = String.fromCharCode(Math.max(...letters.map((c) => c.charCodeAt(0))) + 1);
  if (next > "Z") return null;
  return { number: `${oldest.base}(${next})`, renameOldestTo: oldest.letter ? undefined : `${oldest.base}(A)` };
}

export const quotesStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot() {
    ensureHydrated();
    return quotes;
  },
  async ready() {
    ensureHydrated();
    await loading;
    return quotes;
  },
  getServerSnapshot() {
    return mockQuotes;
  },
  nextQuoteNumber() {
    ensureHydrated();
    return generateQuoteNumber(quotes);
  },
  assignSubQuoteNumber(quote: Quote): Quote {
    ensureHydrated();
    if (!quote.customerId) return quote;
    const siblings = quotes
      .filter((q) => q.customerId === quote.customerId && q.id !== quote.id)
      .sort((a, b) => (a.createdAt || a.date).localeCompare(b.createdAt || b.date));
    const result = subQuoteNumbers(siblings.map((q) => q.quoteNumber));
    if (!result) return quote;
    if (result.renameOldestTo) quotesStore.saveQuote({ ...siblings[0], quoteNumber: result.renameOldestTo });
    return { ...quote, quoteNumber: result.number };
  },
  saveQuote(quote: Quote, history?: { remarks: string; changes: string[] }) {
    ensureHydrated();
    const existingIndex = quotes.findIndex((q) => q.id === quote.id);
    const quoteNumber = uniqueQuoteNumber(quote.quoteNumber, quotes, quote.id);
    const updated = { ...quote, quoteNumber, updatedAt: new Date().toISOString() };
    const prevStatus = existingIndex >= 0 ? quotes[existingIndex].status : null;
    const wasInProduction = prevStatus === "in-production";
    quotes = existingIndex >= 0 ? quotes.map((q, i) => (i === existingIndex ? updated : q)) : [updated, ...quotes];
    emit();
    if (existingIndex >= 0 && !wasInProduction && updated.status === "in-production") void createProcurementCopy(updated);
    if (existingIndex >= 0 && prevStatus !== "in-procurement" && updated.status === "in-procurement") void createProcurementCopy(updated);
    fetch("/api/quotes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(history ? { ...updated, history } : updated),
    }).catch(() => {
    });
    return updated;
  },
  deleteQuote(id: string) {
    ensureHydrated();
    quotes = quotes.filter((q) => q.id !== id);
    emit();
    fetch(`/api/quotes/${id}`, { method: "DELETE" }).catch(() => {
    });
  },
};

export function useQuotes() {
  return useSyncExternalStore(quotesStore.subscribe, quotesStore.getSnapshot, quotesStore.getServerSnapshot);
}

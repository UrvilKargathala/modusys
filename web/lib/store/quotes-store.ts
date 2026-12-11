"use client";

import { createProcurementCopy } from "@/lib/purchase-orders/purchase-order-auto";
import { useSyncExternalStore } from "react";
import type { Quote } from "@shared/models/quote";
import { fetchJson } from "@/lib/store/api-sync";
import { toastStore } from "@/lib/store/toast-store";
import { markEdited } from "@/lib/store/recent-edits";

type ReservedQuote = { id: string; quoteNumber: string; customerId: string | null; createdAt: string; date: string };

const EMPTY_QUOTES: Quote[] = [];
let quotes: Quote[] = EMPTY_QUOTES;
let reserved: ReservedQuote[] = [];
let hydrated = false;
let loading: Promise<unknown> = Promise.resolve();
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function ensureHydrated() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  loading = Promise.all([
    fetchJson<Quote[]>("/api/quotes").then((data) => {
      if (data) {
        quotes = data;
        emit();
      }
    }),
    fetchJson<{ reserved: ReservedQuote[] }>("/api/quotes/deleted?reservedOnly=1").then((data) => {
      if (data?.reserved) reserved = data.reserved;
    }),
  ]);
}

function numbered(): { id: string; quoteNumber: string }[] {
  return [...quotes, ...reserved];
}

async function errorOf(res: Response, fallback: string): Promise<string> {
  const body = (await res.json().catch(() => null)) as { error?: string } | null;
  return body?.error ?? fallback;
}

function pad(n: number, width: number) {
  return String(n).padStart(width, "0");
}

export function generateQuoteNumber(existing: { quoteNumber: string }[], date = new Date()): string {
  const dd = pad(date.getDate(), 2);
  const mm = pad(date.getMonth() + 1, 2);
  const yy = pad(date.getFullYear() % 100, 2);
  const prefix = `QT-${dd}${mm}${yy}-`;
  const sameDay = new Set(existing.filter((q) => q.quoteNumber.startsWith(prefix)).map((q) => parseQuoteNumber(q.quoteNumber)?.base ?? q.quoteNumber));
  return `${prefix}${pad(sameDay.size + 1, 2)}`;
}

function uniqueQuoteNumber(desired: string, existing: { id: string; quoteNumber: string }[], excludeId: string): string {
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

import { parseQuoteNumber } from "@shared/quote-number";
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
    return EMPTY_QUOTES;
  },
  nextQuoteNumber() {
    ensureHydrated();
    return generateQuoteNumber(numbered());
  },
  assignSubQuoteNumber(quote: Quote): Quote {
    ensureHydrated();
    if (!quote.customerId) return quote;
    const siblings: (Quote | ReservedQuote)[] = [...quotes, ...reserved]
      .filter((q) => q.customerId === quote.customerId && q.id !== quote.id)
      .sort((a, b) => (a.createdAt || a.date).localeCompare(b.createdAt || b.date));
    const result = subQuoteNumbers(siblings.map((q) => q.quoteNumber));
    if (!result) return quote;
    const oldest = quotes.find((q) => q.id === siblings[0].id);
    if (result.renameOldestTo && oldest) quotesStore.saveQuote({ ...oldest, quoteNumber: result.renameOldestTo });
    return { ...quote, quoteNumber: result.number };
  },
  saveQuote(quote: Quote, history?: { remarks: string; changes: string[] }) {
    ensureHydrated();
    const existingIndex = quotes.findIndex((q) => q.id === quote.id);
    const quoteNumber = uniqueQuoteNumber(quote.quoteNumber, numbered(), quote.id);
    const updated = { ...quote, quoteNumber, updatedAt: new Date().toISOString() };
    const prevStatus = existingIndex >= 0 ? quotes[existingIndex].status : null;
    const wasInProduction = prevStatus === "in-production";
    quotes = existingIndex >= 0 ? quotes.map((q, i) => (i === existingIndex ? updated : q)) : [updated, ...quotes];
    emit();
    markEdited(updated.id);
    if (existingIndex >= 0 && !wasInProduction && updated.status === "in-production") void createProcurementCopy(updated);
    if (existingIndex >= 0 && prevStatus !== "in-procurement" && updated.status === "in-procurement") void createProcurementCopy(updated);
    fetch("/api/quotes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(history ? { ...updated, history } : updated),
    })
      .then(async (res) => {
        if (res.status !== 409) return;
        toastStore.show(await errorOf(res, "This quote was deleted. Restore it first."), "error");
        quotes = quotes.filter((q) => q.id !== updated.id);
        emit();
      })
      .catch(() => {
      });
    return updated;
  },
  async deleteQuote(id: string): Promise<{ ok: boolean; error?: string }> {
    ensureHydrated();
    const index = quotes.findIndex((q) => q.id === id);
    const removed = index >= 0 ? quotes[index] : null;
    quotes = quotes.filter((q) => q.id !== id);
    emit();
    const putBack = () => {
      if (removed && !quotes.some((q) => q.id === id)) {
        quotes = [...quotes.slice(0, index), removed, ...quotes.slice(index)];
        emit();
      }
    };
    const res = await fetch(`/api/quotes/${id}`, { method: "DELETE" }).catch(() => null);
    if (!res) {
      putBack();
      return { ok: false, error: "Could not delete the quote. Check your connection and try again." };
    }
    if (!res.ok) {
      putBack();
      return { ok: false, error: await errorOf(res, "Could not delete the quote.") };
    }
    if (removed) {
      reserved = [...reserved.filter((r) => r.id !== id), { id, quoteNumber: removed.quoteNumber, customerId: removed.customerId ?? null, createdAt: removed.createdAt ?? "", date: removed.date ?? "" }];
    }
    return { ok: true };
  },
  async restoreQuote(id: string): Promise<{ ok: boolean; error?: string }> {
    markEdited(id);
    ensureHydrated();
    const res = await fetch(`/api/quotes/${id}/restore`, { method: "POST" }).catch(() => null);
    if (!res) return { ok: false, error: "Could not restore the quote. Check your connection and try again." };
    if (!res.ok) return { ok: false, error: await errorOf(res, "Could not restore the quote.") };
    const restored = (await res.json().catch(() => null)) as (Quote & { alreadyLive?: boolean }) | null;
    reserved = reserved.filter((r) => r.id !== id);
    if (restored && !restored.alreadyLive && !quotes.some((q) => q.id === id)) {
      quotes = [restored, ...quotes].sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
      emit();
    }
    return { ok: true };
  },
};

export function useQuotes() {
  return useSyncExternalStore(quotesStore.subscribe, quotesStore.getSnapshot, quotesStore.getServerSnapshot);
}

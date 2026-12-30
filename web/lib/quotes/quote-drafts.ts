import { useSyncExternalStore } from "react";
import { quoteChanges } from "@/lib/quotes/quote-changes";
import type { Quote } from "@shared/models/quote";

export type QuoteDraft = { quote: Quote; base: Quote | null; at: string };

const PREFIX = "modusys.quoteDraft.";
const KEEP_MS = 30 * 24 * 60 * 60 * 1000;
const NONE: QuoteDraft[] = [];

const listeners = new Set<() => void>();
let cached: { userId: string; list: QuoteDraft[] } | null = null;

const keyOf = (userId: string, quoteId: string) => `${PREFIX}${userId}.${quoteId}`;

function changed() {
  cached = null;
  listeners.forEach((l) => l());
}

function onStorage(e: StorageEvent) {
  if (e.key === null || e.key.startsWith(PREFIX)) changed();
}

function parse(raw: string | null): QuoteDraft | null {
  try {
    const d = JSON.parse(raw ?? "null") as QuoteDraft | null;
    return d?.quote?.id && Array.isArray(d.quote.units) && !Number.isNaN(Date.parse(d.at)) ? d : null;
  } catch {
    return null;
  }
}

function readAll(userId: string): QuoteDraft[] {
  if (!userId || typeof window === "undefined") return NONE;
  try {
    const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i) ?? "").filter((k) => k.startsWith(PREFIX));
    const list: QuoteDraft[] = [];
    for (const key of keys) {
      const draft = parse(localStorage.getItem(key));
      if (!draft) continue;
      if (Date.now() - Date.parse(draft.at) > KEEP_MS) localStorage.removeItem(key);
      else if (key === keyOf(userId, draft.quote.id)) list.push(draft);
    }
    return list.length ? list.sort((a, b) => b.at.localeCompare(a.at)) : NONE;
  } catch {
    return NONE;
  }
}

export const quoteDrafts = {
  subscribe(l: () => void) {
    if (listeners.size === 0) window.addEventListener("storage", onStorage);
    listeners.add(l);
    return () => {
      listeners.delete(l);
      if (listeners.size === 0) window.removeEventListener("storage", onStorage);
    };
  },
  list(userId: string): QuoteDraft[] {
    if (cached?.userId !== userId || listeners.size === 0) cached = { userId, list: readAll(userId) };
    return cached.list;
  },
  get(userId: string, quoteId: string): QuoteDraft | null {
    return readAll(userId).find((d) => d.quote.id === quoteId) ?? null;
  },
  save(userId: string, draft: QuoteDraft): boolean {
    if (!userId) return false;
    try {
      localStorage.setItem(keyOf(userId, draft.quote.id), JSON.stringify(draft));
    } catch {
      return false;
    }
    changed();
    return true;
  },
  remove(userId: string, quoteId: string) {
    try {
      localStorage.removeItem(keyOf(userId, quoteId));
    } catch {}
    changed();
  },
};

export function useQuoteDrafts(userId: string): QuoteDraft[] {
  return useSyncExternalStore(quoteDrafts.subscribe, () => quoteDrafts.list(userId), () => NONE);
}

export function countChanges(before: Quote, after: Quote): number {
  return quoteChanges(before, { ...after, quoteNumber: before.quoteNumber }, () => "", () => 0).length;
}

export function draftNeedsSaving(draft: QuoteDraft, saved: Quote | undefined): boolean {
  return !saved || countChanges(saved, draft.quote) > 0;
}

export function savedSinceDraft(draft: QuoteDraft, saved: Quote): boolean {
  return !!draft.base && countChanges(draft.base, saved) > 0;
}

export function draftTime(draft: QuoteDraft): string {
  return new Date(draft.at).toLocaleString("en-IN", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

"use client";

import { useCallback, useEffect, useRef } from "react";
import { quoteDrafts } from "@/lib/quotes/quote-drafts";
import { toastStore } from "@/lib/store/toast-store";
import type { Quote } from "@shared/models/quote";

const WAIT_MS = 400;

export function useQuoteDraft(userId: string, quote: Quote | null, base: Quote | null, changed: boolean) {
  const latest = useRef({ userId, quote, base, changed });
  const discarded = useRef<Quote | null>(null);
  const keptId = useRef<string | null>(null);
  const warned = useRef(false);

  useEffect(() => {
    latest.current = { userId, quote, base, changed };
  }, [userId, quote, base, changed]);

  const keepNow = useCallback(() => {
    const now = latest.current;
    if (!now.userId || !now.quote || !now.changed || now.quote === discarded.current) return;
    if (quoteDrafts.save(now.userId, { quote: now.quote, base: now.base, at: new Date().toISOString() })) {
      keptId.current = now.quote.id;
    } else if (!warned.current) {
      warned.current = true;
      toastStore.show("This browser could not keep a backup of this quote. Save it now so nothing is lost.", "warning", { durationMs: 8000 });
    }
  }, []);

  const discard = useCallback(() => {
    const now = latest.current;
    if (!now.quote) return;
    discarded.current = now.quote;
    keptId.current = null;
    quoteDrafts.remove(now.userId, now.quote.id);
  }, []);

  useEffect(() => {
    if (!quote) return;
    if (!changed) {
      if (keptId.current === quote.id) {
        keptId.current = null;
        quoteDrafts.remove(userId, quote.id);
      }
      return;
    }
    const timer = setTimeout(keepNow, WAIT_MS);
    return () => clearTimeout(timer);
  }, [userId, quote, base, changed, keepNow]);

  useEffect(() => {
    window.addEventListener("pagehide", keepNow);
    return () => window.removeEventListener("pagehide", keepNow);
  }, [keepNow]);

  return { keepNow, discard };
}

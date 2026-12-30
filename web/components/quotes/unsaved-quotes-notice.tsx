"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useCurrentUser } from "@/lib/auth/session";
import { draftNeedsSaving, draftTime, quoteDrafts, useQuoteDrafts, type QuoteDraft } from "@/lib/quotes/quote-drafts";
import { useQuoteNo } from "@/lib/quotes/quote-no";
import { ask } from "@/lib/store/ask-store";
import { useCustomers } from "@/lib/store/customers-store";
import { quotesStore, useQuotes } from "@/lib/store/quotes-store";

export function UnsavedQuotesNotice({ newOnly = false, hideId, onContinue }: { newOnly?: boolean; hideId?: string; onContinue: (draft: QuoteDraft, isSaved: boolean) => void }) {
  const userId = useCurrentUser().id;
  const drafts = useQuoteDrafts(userId);
  const quotes = useQuotes();
  const customers = useCustomers();
  const quoteNo = useQuoteNo();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let live = true;
    void quotesStore.ready().then(() => {
      if (live) setReady(true);
    });
    return () => {
      live = false;
    };
  }, []);

  if (!ready) return null;
  const rows = drafts
    .map((draft) => ({ draft, saved: quotes.find((q) => q.id === draft.quote.id) }))
    .filter(({ draft, saved }) => draft.quote.id !== hideId && draftNeedsSaving(draft, saved) && (!newOnly || (!saved && !draft.base)));
  if (rows.length === 0) return null;

  const discard = async (draft: QuoteDraft, name: string) => {
    const ok = await ask.confirm({
      title: "Discard this unsaved work?",
      description: `What was typed for ${name} and never saved will be removed from this computer. This cannot be undone.`,
      confirmLabel: "Discard",
      cancelLabel: "Keep it",
      tone: "danger",
    });
    if (ok) quoteDrafts.remove(userId, draft.quote.id);
  };

  return (
    <section aria-label="Unsaved quotes" className="flex flex-col gap-2 rounded-lg border border-warning bg-warning-transparent px-3 py-2 font-body text-sm text-grey-700">
      <p className="font-medium text-grey-900">Not saved yet. This work is only on this computer.</p>
      <ul className="flex flex-col gap-2">
        {rows.map(({ draft, saved }) => {
          const customer = customers.find((c) => c.id === draft.quote.customerId)?.name ?? "No customer chosen";
          const missing = !saved && !!draft.base;
          const label = draft.base || saved ? `${quoteNo(saved ?? draft.quote)}, ${customer}` : `New quote, ${customer}`;
          const units = draft.quote.units.length;
          return (
            <li key={draft.quote.id} className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 break-words">
                <span className="font-medium text-grey-900">{label}</span>
                <span className="text-grey-500">
                  {" "}
                  · {units} {units === 1 ? "unit" : "units"} · typed {draftTime(draft)}
                </span>
                {missing && <p>This quote is not in the list. If it was deleted, restore it from Deleted Quotes, then continue here.</p>}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {!missing && (
                  <Button type="button" size="sm" aria-label={`Continue ${label}`} onClick={() => onContinue(draft, !!saved)}>
                    Continue
                  </Button>
                )}
                <Button type="button" size="sm" variant="outline" aria-label={`Discard ${label}`} onClick={() => void discard(draft, label)}>
                  Discard
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

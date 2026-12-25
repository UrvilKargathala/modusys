"use client";

import { useQuoteNo } from "@/lib/quotes/quote-no";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { quotesStore } from "@/lib/store/quotes-store";
import { useCustomers } from "@/lib/store/customers-store";
import { useFurniturePriceItems, useHardwarePriceItems } from "@/lib/store/pricing-list-store";
import { quoteRawTotal, quoteWaterfall } from "@/lib/quotes/quote-pricing";
import { formatInr } from "@/lib/format";
import { toastStore } from "@/lib/store/toast-store";
import { statusConfig, type StatusKey } from "@shared/status";
import type { Quote } from "@shared/models/quote";

type DeletedQuote = Quote & { deletedAt: string; deletedByName: string };
type BinResponse = { quotes: DeletedQuote[]; olderCount: number };

const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default function DeletedQuotesPage() {
  const quoteNo = useQuoteNo();
  const router = useRouter();
  const customers = useCustomers();
  const furnitureItems = useFurniturePriceItems();
  const hardwareItems = useHardwarePriceItems();
  const [showOlder, setShowOlder] = useState(false);
  const [data, setData] = useState<BinResponse | null>(null);
  const [failed, setFailed] = useState(false);
  const [restoring, setRestoring] = useState<string | null>(null);

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/quotes/deleted${showOlder ? "?all=1" : ""}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error(String(res.status));
        const body = (await res.json()) as BinResponse;
        if (!cancelled) {
          setFailed(false);
          setData(body);
        }
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [showOlder, attempt]);

  const customerName = (id: string | null | undefined) => (id ? customers.find((c) => c.id === id)?.name ?? "Unknown customer" : "No customer");
  const finalAmount = (q: Quote) =>
    quoteWaterfall(quoteRawTotal(q.units, furnitureItems, hardwareItems), q.markupMultiplier, q.specialDiscountPct, q.installationFreightIncluded).finalOffer;

  const restore = async (q: DeletedQuote) => {
    setRestoring(q.id);
    const result = await quotesStore.restoreQuote(q.id);
    setRestoring(null);
    if (!result.ok) {
      toastStore.show(result.error ?? "Could not restore the quote.", "error");
      return;
    }
    toastStore.show(`${quoteNo(q)} restored`);
    setData((prev) => (prev ? { ...prev, quotes: prev.quotes.filter((x) => x.id !== q.id) } : prev));
  };

  const rows = data?.quotes ?? [];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold text-grey-900">Deleted Quotes</h1>
          <p className="text-sm font-body text-grey-400">
            {showOlder ? "Every deleted quote." : "Quotes deleted in the last 30 days."} Restore brings a quote back exactly as it was.
          </p>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={() => router.push("/quotes")}>
          <ArrowLeft className="h-4 w-4" />
          All Quotes
        </Button>
      </div>

      {failed ? (
        <div className="flex flex-col items-start gap-3 rounded-xl border border-grey-100 bg-card p-4 text-sm font-body text-grey-600">
          Could not load deleted quotes.
          <Button type="button" size="sm" variant="outline" onClick={() => { setFailed(false); setAttempt((n) => n + 1); }}>
            Try again
          </Button>
        </div>
      ) : !data ? (
        <div className="flex items-center gap-2 text-sm font-body text-grey-400">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading…
        </div>
      ) : rows.length === 0 ? (
        <EmptyState icon={Trash2} message={showOlder ? "No deleted quotes." : "No quotes deleted in the last 30 days."} />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-grey-100 bg-card">
          <table className="w-full text-xs font-body">
            <thead>
              <tr className="bg-[var(--table-head)] text-left text-xs font-medium text-grey-900">
                <th className="px-3 py-2.5">Quote No.</th>
                <th className="px-3 py-2.5">Customer</th>
                <th className="px-3 py-2.5 text-right">Final Amount</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Deleted By</th>
                <th className="px-3 py-2.5">Deleted On</th>
                <th className="px-3 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((q) => (
                <tr key={q.id} className="border-t border-grey-100 text-grey-700">
                  <td className="px-3 py-2.5 font-medium text-grey-900">{quoteNo(q)}</td>
                  <td className="px-3 py-2.5">{customerName(q.customerId)}</td>
                  <td className="px-3 py-2.5 text-right">{formatInr(finalAmount(q))}</td>
                  <td className="px-3 py-2.5">{statusConfig[q.status as StatusKey]?.label ?? q.status}</td>
                  <td className="px-3 py-2.5">{q.deletedByName}</td>
                  <td className="px-3 py-2.5">{dateTime(q.deletedAt)}</td>
                  <td className="px-3 py-2.5 text-right">
                    <Button type="button" size="sm" variant="outline" disabled={restoring !== null} onClick={() => void restore(q)}>
                      {restoring === q.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}
                      Restore
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && !showOlder && data.olderCount > 0 && (
        <Button type="button" size="sm" variant="outline" className="self-start" onClick={() => setShowOlder(true)}>
          Show older ({data.olderCount})
        </Button>
      )}
    </div>
  );
}

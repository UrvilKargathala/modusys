"use client";

import { useQuoteNo } from "@/lib/quotes/quote-no";
import { useMemo } from "react";
import { useQuotes } from "@/lib/store/quotes-store";
import { useCustomers } from "@/lib/store/customers-store";
import { useFurniturePriceItems, useHardwarePriceItems } from "@/lib/store/pricing-list-store";
import { quoteRawTotal, quoteWaterfall } from "@/lib/quotes/quote-pricing";
import type { Quote } from "@shared/models/quote";
import type { StatusKey } from "@shared/status";

export type LinkedQuote = {
  id: string;
  quoteNumber: string;
  date: string;
  status: StatusKey;
  finalOffer: number;
  customerId: string | null;
  customerName: string;
};

export function useLinkedQuotes({ customerId, architectId }: { customerId?: string; architectId?: string }): LinkedQuote[] {
  const quotes = useQuotes();
  const quoteNo = useQuoteNo();
  const customers = useCustomers();
  const furniture = useFurniturePriceItems();
  const hardware = useHardwarePriceItems();

  return useMemo(() => {
    if (!customerId && !architectId) return [];
    const customerById = new Map(customers.map((c) => [c.id, c]));
    const matches = (q: Quote) => {
      if (customerId) return q.customerId === customerId;
      if (q.architectId === architectId) return true;
      const customer = q.customerId ? customerById.get(q.customerId) : undefined;
      return !q.architectId && customer?.architectId === architectId;
    };
    return quotes
      .filter(matches)
      .map((q) => ({
        id: q.id,
        quoteNumber: quoteNo(q),
        date: q.date || q.createdAt,
        status: q.status,
        finalOffer: quoteWaterfall(
          quoteRawTotal(q.units, furniture, hardware),
          q.markupMultiplier,
          q.specialDiscountPct,
          q.installationFreightIncluded,
          q.installationFreightCost
        ).finalOffer,
        customerId: q.customerId ?? null,
        customerName: (q.customerId && customerById.get(q.customerId)?.name) || "No customer",
      }))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [customerId, architectId, quotes, customers, furniture, hardware, quoteNo]);
}

export function lakh(amount: number): string {
  return `₹${(amount / 100000).toFixed(1)}L`;
}

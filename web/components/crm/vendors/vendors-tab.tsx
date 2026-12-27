"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarPlus, ExternalLink, Globe, Mail, Phone, ReceiptText, RefreshCw, Search, Store } from "lucide-react";
import { TabKpis } from "@/components/crm/tab-kpis";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { useVendorEnquiries, vendorEnquiriesStore } from "@/lib/store/vendor-enquiries-store";
import { cn } from "@/lib/utils";
import { isThisMonth } from "@shared/crm-kpis";
import type { VendorEnquiry } from "@shared/vendor-enquiry";

type Focus = "all" | "month" | "gst" | "website";

const inFocus: Record<Focus, (v: VendorEnquiry) => boolean> = {
  all: () => true,
  month: (v) => isThisMonth(v.submittedAt, new Date()),
  gst: (v) => v.gst.trim() !== "",
  website: (v) => v.website.trim() !== "",
};

const POLL_MS = 60_000;

function ddmmyyyy(iso: string) {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
}

function link(url: string) {
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

export function VendorsTab() {
  const vendors = useVendorEnquiries();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [focus, setFocus] = useState<Focus>("all");
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void vendorEnquiriesStore.refetch();
    }, POLL_MS);
    return () => clearInterval(t);
  }, []);

  const categories = useMemo(() => [...new Set(vendors.map((v) => v.category).filter(Boolean))].sort(), [vendors]);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return vendors.filter(
      (v) =>
        inFocus[focus](v) &&
        (category === "all" || v.category === category) &&
        (!q || [v.company, v.name, v.phone, v.email, v.city, v.state, v.category, v.supplies, v.gst].some((f) => f.toLowerCase().includes(q)))
    );
  }, [vendors, query, category, focus]);

  const card = (key: Focus) => ({
    value: vendorEnquiriesStore.isLoaded() ? vendors.filter(inFocus[key]).length : null,
    active: focus === key,
    onClick: () => setFocus(focus === key ? "all" : key),
  });

  return (
    <div className="flex flex-col gap-4">
      <TabKpis
        label="Vendor numbers"
        items={[
          { label: "All vendors", icon: Store, accent: "primary", ...card("all") },
          { label: "New this month", icon: CalendarPlus, accent: "info", ...card("month") },
          { label: "With GST number", icon: ReceiptText, accent: "success", ...card("gst") },
          { label: "With website", icon: Globe, accent: "teal", ...card("website") },
        ]}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col">
          <span className="font-heading text-base font-semibold text-grey-900">Vendor enquiries</span>
          <span className="text-xs font-body text-grey-400">
            Suppliers who wrote in from thefurn.co. They are not sales leads and are not counted in lead numbers.
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-grey-300" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search vendors" className="h-8 w-56 pl-8 text-xs" />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-8 rounded-md border border-grey-200 bg-card px-2 text-xs font-body text-grey-900 outline-none focus:border-primary"
            aria-label="Filter by supply category"
          >
            <option value="all">All categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <Button size="sm" variant="outline" onClick={() => void vendorEnquiriesStore.refetch()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>
      </div>

      {shown.length === 0 ? (
        <EmptyState
          icon={Store}
          message={
            vendors.length === 0
              ? "No vendor enquiries yet. When a supplier fills in the vendor form on thefurn.co/contact, it shows here."
              : "No vendors match. Try another search, category or card."
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-grey-100 bg-card">
          <table className="w-full min-w-[880px] text-left text-sm font-body">
            <thead className="bg-light-600 text-xs text-grey-500">
              <tr>
                <th className="px-3 py-2 font-medium">Date</th>
                <th className="px-3 py-2 font-medium">Company</th>
                <th className="px-3 py-2 font-medium">Category</th>
                <th className="px-3 py-2 font-medium">Contact</th>
                <th className="px-3 py-2 font-medium">City</th>
                <th className="px-3 py-2 font-medium">GST</th>
                <th className="px-3 py-2 font-medium">Website</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((v) => (
                <VendorRow key={v.id} v={v} open={openId === v.id} onToggle={() => setOpenId(openId === v.id ? null : v.id)} />
              ))}
            </tbody>
          </table>
        </div>
      )}
      <span className="text-xs font-body text-grey-400">
        <span className="font-number">{shown.length}</span> of <span className="font-number">{vendors.length}</span> vendor enquir{vendors.length === 1 ? "y" : "ies"}
      </span>
    </div>
  );
}

function VendorRow({ v, open, onToggle }: { v: VendorEnquiry; open: boolean; onToggle: () => void }) {
  return (
    <>
      <tr onClick={onToggle} className={cn("cursor-pointer border-t border-grey-100 align-top hover:bg-light-600", open && "bg-primary-transparent")}>
        <td className="whitespace-nowrap px-3 py-2.5 font-number text-grey-600">{ddmmyyyy(v.submittedAt)}</td>
        <td className="px-3 py-2.5">
          <span className="block font-medium text-grey-900">{v.company || "—"}</span>
          {v.supplies && <span className="block text-xs text-grey-400">{v.supplies}</span>}
        </td>
        <td className="px-3 py-2.5">
          {v.category ? <span className="rounded-full bg-secondary-transparent px-2 py-0.5 text-xs text-secondary">{v.category}</span> : "—"}
        </td>
        <td className="px-3 py-2.5">
          <span className="block text-grey-900">{v.name}</span>
          <span className="block font-number text-xs text-grey-500">{v.phone}</span>
        </td>
        <td className="px-3 py-2.5 text-grey-700">{[v.city, v.state].filter(Boolean).join(", ") || "—"}</td>
        <td className="px-3 py-2.5 font-number text-xs text-grey-700">{v.gst || "—"}</td>
        <td className="px-3 py-2.5">
          {v.website ? (
            <a
              href={link(v.website)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1 text-xs text-secondary hover:underline"
            >
              Open
              <ExternalLink className="h-3 w-3" />
            </a>
          ) : (
            "—"
          )}
        </td>
      </tr>
      {open && (
        <tr className="border-t border-grey-100 bg-light-600">
          <td colSpan={7} className="px-4 py-3">
            <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-grey-600">
              <a href={`tel:${v.phone}`} className="inline-flex items-center gap-1 hover:text-grey-900">
                <Phone className="h-3.5 w-3.5" />
                <span className="font-number">{v.phone}</span>
              </a>
              {v.email && (
                <a href={`mailto:${v.email}`} className="inline-flex items-center gap-1 hover:text-grey-900">
                  <Mail className="h-3.5 w-3.5" />
                  {v.email}
                </a>
              )}
            </div>
            <p className="mt-2 whitespace-pre-wrap text-sm text-grey-800">{v.message || "No message."}</p>
          </td>
        </tr>
      )}
    </>
  );
}

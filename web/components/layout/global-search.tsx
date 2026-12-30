"use client";

import { useQuoteNo } from "@/lib/quotes/quote-no";
import { cn } from "@/lib/utils";
import { useMemo, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Search, FileText, Users, Building2 } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { GlassSearch, type GlassSearchLayer } from "@/components/liquid-glass/glass-search";
import { useCustomers } from "@/lib/store/customers-store";
import { useArchitects } from "@/lib/store/architects-store";
import { useQuotes } from "@/lib/store/quotes-store";
import { customerPanelStore } from "@/lib/store/customer-panel-store";
import { architectPanelStore } from "@/lib/store/architect-panel-store";
import { fullName } from "@shared/models/architect";
import { unsaved } from "@/lib/unsaved/unsaved-store";

export function GlobalSearch({ variant = "icon", collapsed = false }: { variant?: "icon" | "row"; collapsed?: boolean }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  const customers = useCustomers();
  const architects = useArchitects();
  const quotes = useQuotes();
  const quoteNo = useQuoteNo();

  useEffect(() => {
    if (variant !== "row") return;
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [variant]);

  const customerName = (id: string | null) => (id ? customers.find((c) => c.id === id)?.name ?? "" : "");

  const layers = useMemo<GlassSearchLayer[]>(
    () => [
      {
        value: "customers",
        label: "Customers",
        icon: <Users />,
        items: customers.map((c) => ({ value: c.id, label: c.name, description: c.address || undefined, keywords: c.address ? [c.address] : undefined })),
      },
      {
        value: "architects",
        label: "Architects",
        icon: <Building2 />,
        items: architects.map((a) => ({ value: a.id, label: fullName(a), description: a.company || undefined, keywords: a.company ? [a.company] : undefined })),
      },
      {
        value: "quotes",
        label: "Quotes",
        icon: <FileText />,
        items: quotes.map((q) => {
          const name = customerName(q.customerId);
          return { value: q.id, label: quoteNo(q), description: name || undefined, keywords: name ? [name] : undefined };
        }),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [customers, architects, quotes, quoteNo]
  );

  const goToCustomer = (id: string) => {
    setOpen(false);
    customerPanelStore.open(id);
  };
  const goToArchitect = (id: string) => {
    setOpen(false);
    architectPanelStore.open(id);
  };
  const goToQuote = (id: string) => {
    setOpen(false);
    void unsaved.leave(() => router.push(`/quotes/new?id=${id}`));
  };

  return (
    <>
      {variant === "row" ? (
        <button
          type="button"
          aria-label="Search"
          title={collapsed ? "Search (Ctrl/Cmd + K)" : undefined}
          onClick={() => setOpen(true)}
          className={cn("flex w-full items-center gap-3 rounded-xl border border-grey-100 bg-light-600 px-3 py-2 text-sm font-body font-medium text-grey-500 transition-colors hover:bg-light-500 hover:text-grey-900", collapsed && "mx-auto h-10 w-10 justify-center border-transparent bg-transparent p-0 text-grey-600 hover:bg-light-600")}
        >
          <Search className="h-[18px] w-[18px] shrink-0" />
          {!collapsed && (
            <>
              <span className="flex-1 text-left">Search</span>
              <kbd className="rounded-md border border-grey-100 bg-card px-1.5 py-0.5 font-number text-[10px] text-grey-400">Ctrl K</kbd>
            </>
          )}
        </button>
      ) : (
        <button
          type="button"
          aria-label="Search"
          onClick={() => setOpen(true)}
          className="flex h-9 w-9 items-center justify-center rounded-full text-primary transition-colors hover:bg-primary-100"
        >
          <Search className="h-4 w-4" />
        </button>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="top-24 max-w-lg translate-y-0 gap-0 border-0 bg-transparent p-0 shadow-none ring-0" showCloseButton={false}>
          <DialogTitle className="sr-only">Search</DialogTitle>
          <GlassSearch
            arrive
            label="Search"
            placeholder="Search customers, architects, quotes…"
            className="w-full font-body"
            limit={15}
            layers={layers}
            empty={<span className="text-sm font-body text-grey-400">No matches</span>}
            onAction={(item, layer) => {
              if (layer.value === "customers") goToCustomer(item.value);
              else if (layer.value === "architects") goToArchitect(item.value);
              else goToQuote(item.value);
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

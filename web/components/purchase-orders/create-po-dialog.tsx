"use client";

import { useQuoteNo } from "@/lib/quotes/quote-no";
import { SelectField } from "@/components/shared/select-field";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { useVendors } from "@/lib/store/vendors-store";
import { purchaseOrdersStore } from "@/lib/store/purchase-orders-store";
import { materialSpecStore } from "@/lib/store/material-spec-store";
import { unitTypeStore } from "@/lib/store/unit-type-store";
import { pricingListStore } from "@/lib/store/pricing-list-store";
import { toastStore } from "@/lib/store/toast-store";
import { procurementStore } from "@/lib/store/procurement-store";
import { buildPoFromQuote } from "@/lib/purchase-orders/purchase-order-from-quote";
import { sentLines } from "@/lib/purchase-orders/requirement-progress";
import { buildPoNumber, customerCode, gstModeFor } from "@shared/purchase-order";
import { useCustomers } from "@/lib/store/customers-store";
import { usePurchaseOrders } from "@/lib/store/purchase-orders-store";
import { addDaysIso } from "@/components/purchase-orders/po-dates";
import type { Quote } from "@shared/models/quote";
import { useCloseGuard } from "@/lib/unsaved/use-unsaved";

const today = () => new Date().toISOString().slice(0, 10);

export function CreatePoDialog({ quote, onOpenChange }: { quote: Quote | null; onOpenChange: (open: boolean) => void }) {
  const router = useRouter();
  const vendors = useVendors();
  const [vendorId, setVendorId] = useState("");
  const customers = useCustomers();
  const quoteNo = useQuoteNo();
  const orders = usePurchaseOrders();
  const [typedNumber, setTypedNumber] = useState<string | null>(null);
  const quoteCustomer = customers.find((c) => c.id === quote?.customerId);
  const poNumber = typedNumber ?? (quote ? buildPoNumber({ customer: quoteCustomer ? customerCode(quoteCustomer) : undefined }, orders.map((o) => o.poNumber)) : "");
  const [poDate, setPoDate] = useState(today());
  const [requiredDate, setRequiredDate] = useState(addDaysIso(today(), 10));
  const [busy, setBusy] = useState(false);

  const change = useCloseGuard(!!quote, { vendorId, typedNumber, poDate, requiredDate }, "this order", onOpenChange);

  useEffect(() => {
    if (!quote) return;
    setVendorId("");
    setTypedNumber(null);
    setPoDate(today());
    setRequiredDate(addDaysIso(today(), 10));
  }, [quote]);

  const vendor = vendors.find((v) => v.id === vendorId);
  const canSubmit = !!quote && !!vendor && poNumber.trim() !== "" && !busy;

  const submit = async () => {
    if (!quote || !vendor) return;
    setBusy(true);
    try {
      const ro = await procurementStore.forQuote(quote.id);
      const built = buildPoFromQuote(ro?.data ?? quote, {
        materials: materialSpecStore.getSnapshot(),
        unitTypes: unitTypeStore.getSnapshot(),
        hardwareItems: pricingListStore.getHardwareSnapshot(),
      });
      const sent = ro ? sentLines(ro.id, quote.id, purchaseOrdersStore.getSnapshot(), built.lines.map((l) => l.sourceId ?? "")) : new Map();
      const kept = built.lines.filter((l) => !sent.has(l.sourceId ?? ""));
      if (kept.length === 0) {
        toastStore.show(built.lines.length ? "Every line of its requirement order is on a purchase order already." : "This quote has no cut-list rows yet — Auto Populate its units first.", "error");
        return;
      }
      const lines = kept.map(({ sourceId: _s, ...l }, i) => ({ ...l, position: i }));
      const used = new Set(lines.map((l) => String(l.srNo)));
      const material = {
        ...built.material,
        cabinets: Object.fromEntries(Object.entries(built.material.cabinets).filter(([k]) => used.has(k))),
        ...(ro ? { fromRequirement: { roId: ro.id, lines: kept.map((l) => l.sourceId ?? "").filter(Boolean) } } : {}),
      };
      const po = await purchaseOrdersStore.create({
        poNumber: poNumber.trim(),
        poDate,
        requiredDate,
        vendorId: vendor.id,
        quoteId: quote.id,
        customerId: quote.customerId,
        material,
        discountPct: 0,
        gstMode: gstModeFor(vendor.state),
        roundOff: 0,
        remarks: "",
        lines,
      });
      toastStore.show(`${po.poNumber} created with ${lines.length} lines`, "success");
      onOpenChange(false);
      router.push(`/purchase-orders/${po.id}`);
    } catch (e) {
      toastStore.show(e instanceof Error ? e.message : "Could not create purchase order", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={!!quote} onOpenChange={change}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Create Purchase Order</DialogTitle>
          <DialogDescription>
            From quote <span className="font-number">{quote && quoteNo(quote)}</span>. The cut-list is copied now; you add rates in the next screen.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="po-vendor">Vendor *</Label>
            <SelectField
              id="po-vendor"
              value={vendorId}
              onChange={(e) => setVendorId(e.target.value)}
              className="h-9 rounded-lg border border-grey-100 bg-card px-3 text-sm font-body text-grey-900 outline-none focus:border-primary"
            >
              <option value="">Select a vendor…</option>
              {vendors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                  {v.city ? ` — ${v.city}` : ""}
                </option>
              ))}
            </SelectField>
            {vendors.length === 0 && (
              <span className="text-xs font-body text-grey-500">No vendors yet — add one under Purchase Orders → Vendors.</span>
            )}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="po-number">PO Number *</Label>
            <Input id="po-number" value={poNumber} onChange={(e) => setTypedNumber(e.target.value)} placeholder="Type the PO number" className="font-number" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="po-date">PO Date</Label>
              <Input
                id="po-date"
                type="date"
                value={poDate}
                onChange={(e) => {
                  setPoDate(e.target.value);
                  if (e.target.value) setRequiredDate(addDaysIso(e.target.value, 10));
                }}
                className="font-number"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="po-required">Required Date</Label>
              <Input id="po-required" type="date" value={requiredDate} onChange={(e) => setRequiredDate(e.target.value)} className="font-number" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => change(false)}>
              Cancel
            </Button>
            <Button type="button" disabled={!canSubmit} onClick={submit}>
              {busy ? "Creating…" : "Create Purchase Order"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

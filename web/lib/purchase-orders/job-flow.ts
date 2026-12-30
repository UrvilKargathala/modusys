"use client";

import { quoteNoOf } from "@/lib/quotes/quote-no";
import { asPoStatus, type PurchaseOrder } from "@shared/purchase-order";
import { requirementState } from "@/lib/purchase-orders/requirement-state";
import { poDoneByPis } from "@/lib/purchase-orders/pi-progress";
import { jobMoveFor, remarkWithStatusNote, statusConfig } from "@shared/status";
import { materialSpecStore } from "@/lib/store/material-spec-store";
import { pricingListStore } from "@/lib/store/pricing-list-store";
import { procurementStore } from "@/lib/store/procurement-store";
import { purchaseOrdersStore } from "@/lib/store/purchase-orders-store";
import { quoteTemplateStore } from "@/lib/store/quote-template-store";
import { quotesStore } from "@/lib/store/quotes-store";
import { toastStore } from "@/lib/store/toast-store";
import { unitTypeStore } from "@/lib/store/unit-type-store";

export async function advanceJobFromOrder(po: PurchaseOrder, created: boolean) {
  const ownFactory = (await quoteTemplateStore.ready()).layout.ownFactory !== false;
  const orders = purchaseOrdersStore.getSnapshot();
  const isPi = !!po.material.proforma;
  const quoteId = isPi ? orders.find((o) => o.id === po.material.fromPoId)?.quoteId : po.quoteId;
  if (!quoteId) return;
  const quote = (await quotesStore.ready()).find((q) => q.id === quoteId);
  if (!quote) return;
  const delivered = (o: PurchaseOrder) => asPoStatus(o.status) === "delivered";
  let dispatched = delivered(po);
  if (dispatched) {
    const jobPos = orders.filter((o) => !o.material.proforma && o.quoteId === quoteId);
    const ro = await procurementStore.forQuote(quoteId);
    const progress = ro && requirementState(ro, orders, { materials: materialSpecStore.getSnapshot(), unitTypes: unitTypeStore.getSnapshot(), hardwareItems: pricingListStore.getHardwareSnapshot() }).progress;
    const roFull = !progress || progress.total === 0 || progress.status === "full";
    const allDone = jobPos.length > 0 && jobPos.every((p) => (ownFactory ? poDoneByPis(p, orders, delivered) : delivered(p)));
    dispatched = roFull && allDone;
  }
  const target = jobMoveFor({ ownFactory, isPi, created, dispatched, current: quote.status });
  if (!target) return;
  const why = target === "in-production" ? `Purchase Order ${po.poNumber || "(no number yet)"} made` : target === "manufacturing" ? `Proforma Invoice ${po.poNumber} made` : `every ${ownFactory ? "Proforma Invoice" : "Purchase Order"} of the job dispatched (last: ${po.poNumber})`;
  const result = await quotesStore.saveQuote({ ...quote, status: target, remark: remarkWithStatusNote(quote.remark, target, { date: new Date().toISOString().slice(0, 10), remark: why }) });
  if (!result.ok) {
    toastStore.show(`${quoteNoOf(quote)} could not be moved to ${statusConfig[target].label}. ${result.error}`, "error", { durationMs: 8000 });
    return;
  }
  toastStore.show(`${quoteNoOf(quote)} is now ${statusConfig[target].label}`, "success");
}

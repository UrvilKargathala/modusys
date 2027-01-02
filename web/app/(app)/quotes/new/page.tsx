"use client";

import { useQuoteNo } from "@/lib/quotes/quote-no";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Calculator, ChevronsDown, ChevronsUp, FileText, FileUp, Layers, Plus, User } from "lucide-react";
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { QuoteSaveRemarksDialog } from "@/components/quotes/quote-save-remarks-dialog";
import { ImportDrawingDialog } from "@/components/quotes/import-drawing-dialog";
import { quoteChanges } from "@/lib/quotes/quote-changes";
import { QuotePoActions } from "@/components/purchase-orders/quote-po-actions";
import { ClientDetailsSection } from "@/components/quotes/create/client-details-section";
import { MaterialSpecificationSection } from "@/components/quotes/create/material-specification-section";
import { UnitsSection } from "@/components/quotes/create/units-section";
import { PanelCalculatorContext } from "@/components/shared/panel-calculator-context";
import { PanelCalculatorForm } from "@/components/templates/panel-calculator-form";
import { QuoteSummarySection } from "@/components/quotes/create/quote-summary-section";
import { RemarkAndFinishesSection } from "@/components/quotes/create/remark-and-finishes-section";
import { blankQuote, blankQuoteUnit, type Quote, type QuoteUnit } from "@shared/models/quote";
import { applyShutterFinishToUnits } from "@/lib/quotes/quote-pricing";
import { quotesStore, useQuotes, type SaveQuoteResult } from "@/lib/store/quotes-store";
import { quoteTemplateStore } from "@/lib/store/quote-template-store";
import { FollowPriceListContext } from "@/components/templates/furniture-line-item-row";
import { toastStore } from "@/lib/store/toast-store";
import { QuoteInfoStrip, QuoteTotalsBar } from "@/components/quotes/create/quote-info-strip";
import { cn } from "@/lib/utils";
import { unsaved } from "@/lib/unsaved/unsaved-store";
import { useEdited, useUnsaved } from "@/lib/unsaved/use-unsaved";
import { useCurrentUser } from "@/lib/auth/session";
import { countChanges, draftNeedsSaving, draftTime, quoteDrafts, savedSinceDraft, type QuoteDraft } from "@/lib/quotes/quote-drafts";
import { useQuoteDraft } from "@/lib/quotes/use-quote-draft";
import { UnsavedQuotesNotice } from "@/components/quotes/unsaved-quotes-notice";
import { ask } from "@/lib/store/ask-store";
import { SAVE_BUTTON } from "@/lib/layout/save-shortcut";

function initialQuote() {
  const defaultMarkup = quoteTemplateStore.getSnapshot().branding.defaultMarkupMultiplier;
  return blankQuote(quotesStore.nextQuoteNumber(), defaultMarkup);
}

const UNDO_LIMIT = 20;

const TABS = [
  { key: "client", label: "Customer Details", icon: User },
  { key: "material", label: "Material Specification", icon: Layers },
  { key: "items", label: "Units", icon: FileText },
  { key: "summary", label: "Quote Summary", icon: Calculator },
] as const;
type TabKey = (typeof TABS)[number]["key"];
const CLIENT_REQUIRED = ["Customer Name", "Architect Name", "Property Type", "Sales Executive", "Designer", "Site Engineer"];

function CreateQuotePage() {
  const router = useRouter();
  const params = useSearchParams();
  const editId = params.get("id");
  const readonly = params.get("mode") === "view";
  const draftId = params.get("draft");
  const userId = useCurrentUser().id;

  const quotes = useQuotes();
  const quoteNo = useQuoteNo();
  const [restored, setRestored] = useState<QuoteDraft | null>(() => (!editId && draftId ? quoteDrafts.get(userId, draftId) : null));
  const [quote, setQuote] = useState<Quote | null>(() => (editId ? null : restored?.quote ?? initialQuote()));
  const [clearOpen, setClearOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [remarksFor, setRemarksFor] = useState<{ leave: boolean } | null>(null);
  const [tab, setTab] = useState<TabKey>(editId || restored ? "items" : "client");
  const [saving, setSaving] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const loaded = useRef<"view" | "edit" | null>(null);
  const unitsHistory = useRef<QuoteUnit[][]>([]);
  const rootRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const hasQuote = quote !== null;
  useEffect(() => {
    const header = headerRef.current;
    const root = rootRef.current;
    if (!header || !root) return;
    const set = () => root.style.setProperty("--quote-header-h", `${header.offsetHeight}px`);
    set();
    const observer = new ResizeObserver(set);
    observer.observe(header);
    return () => observer.disconnect();
  }, [hasQuote]);

  useEffect(() => {
    if (readonly) return;
    function onKey(e: KeyboardEvent) {
      const isUndo = (e.metaKey || e.ctrlKey) && !e.shiftKey && (e.key === "z" || e.key === "Z");
      if (!isUndo) return;
      const el = document.activeElement as HTMLElement | null;
      const tag = el?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el?.isContentEditable) return;
      const prev = unitsHistory.current.pop();
      if (!prev) return;
      e.preventDefault();
      setQuote((q) => (q ? { ...q, units: prev } : q));
      toastStore.show("Reverted last unit change");
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [readonly]);

  useEffect(() => {
    if (!editId || loaded.current === "edit" || (readonly && loaded.current)) return;
    const found = quotes.find((q) => q.id === editId);
    if (!found) return;
    const draft = readonly ? null : quoteDrafts.get(userId, editId);
    if (draft && draftNeedsSaving(draft, found)) {
      setQuote(draft.quote);
      setRestored(draft);
    } else if (!loaded.current) {
      setQuote({ ...found });
    }
    loaded.current = readonly ? "view" : "edit";
  }, [editId, quotes, readonly, userId]);

  const shutterKeys = ["shutterFinishId", "shutterFinishThicknessId", "shutterFinishRawMaterialId", "shutterFinishInternalColourId", "shutterFinishExternalColourId"] as const;

  const patchQuote = (patch: Partial<Quote>) =>
    setQuote((q) => {
      if (!q) return q;
      const next = { ...q, ...patch };
      const changed = shutterKeys.some((k) => patch[k] !== undefined && patch[k] !== q[k]);
      if (changed) {
        const overrides: Record<string, string> = {};
        for (const k of shutterKeys) overrides[k] = next[k];
        next.units = applyShutterFinishToUnits(next.units, overrides);
      }
      if (patch.productTypeId !== undefined && patch.productTypeId !== q.productTypeId && q.productTypeId && (next.finishOptions ?? []).some((o) => !o.productTypeId)) {
        next.finishOptions = (next.finishOptions ?? []).map((o) => (o.productTypeId ? o : { ...o, productTypeId: q.productTypeId }));
      }
      return next;
    });

  const finishSave = async (save: Promise<SaveQuoteResult>, message: (saved: Quote) => string, leave: boolean) => {
    setSaving(true);
    const result = await save;
    setSaving(false);
    if (!result.ok) {
      toastStore.show(`Not saved. ${result.error}`, "error", { durationMs: 8000 });
      return false;
    }
    discardDraft();
    setRestored(null);
    toastStore.show(message(result.quote));
    if (leave && mounted.current) router.push("/quotes");
    return true;
  };

  const handleSave = () => {
    if (!quote) return;
    const missing: string[] = [];
    if (!quote.customerId) missing.push("Customer Name");
    if (!quote.architectId) missing.push("Architect Name");
    if (!quote.propertyTypeId) missing.push("Property Type");
    if (!quote.salesExecutiveId) missing.push("Sales Executive");
    if (!quote.designerId) missing.push("Designer");
    if (!quote.siteEngineerId) missing.push("Site Engineer");
    if (!quote.productTypeId) missing.push("Product Type");
    if (!quote.materialDescriptionId) missing.push("Cabinet Description");
    if (!quote.shutterFinishId) missing.push("Variant ID");
    if (!quote.handleTypeId) missing.push("Handle");
    if (!quote.hingesTypeId) missing.push("Hinges");
    if (!quote.tandemDrawerTypeId) missing.push("Tandem Drawer Type");
    if (missing.length > 0) {
      setTab(missing[0] && CLIENT_REQUIRED.includes(missing[0]) ? "client" : "material");
      toastStore.show(`Required: ${missing.join(", ")}`, "error", { durationMs: 6000 });
      return;
    }
    if (editId) {
      askRemarks(true);
      return;
    }
    void finishSave(quotesStore.saveNewQuote(quote), (saved) => `${quoteNo(saved)} saved`, true);
  };

  const handleSaveRemark = () => {
    if (!quote) return;
    if (editId) {
      askRemarks(false);
      return;
    }
    void finishSave(quotesStore.saveQuote(quote), () => "Remark saved", false);
  };

  const savedQuote = editId ? quotes.find((q) => q.id === editId) : undefined;
  const stored = quotes.find((q) => q.id === quote?.id);
  const typed = useMemo(() => quote && { ...quote, units: quote.units.map((u) => ({ ...u, collapsed: false })) }, [quote]);
  const edited = useEdited(!readonly && !!quote && quote.id, typed);
  const restoredHere = restored && !readonly && restored.quote.id === quote?.id ? restored : null;
  const changed = useMemo(
    () => (edited || !!restoredHere) && !!quote && (!stored || countChanges(stored, quote) > 0),
    [edited, restoredHere, quote, stored]
  );
  const { keepNow, discard: discardDraft } = useQuoteDraft(userId, quote, restoredHere ? restoredHere.base : stored ?? null, changed);
  useUnsaved(changed, "this quote", discardDraft);
  const continueDraft = (draft: QuoteDraft) => {
    keepNow();
    unitsHistory.current = [];
    setQuote(draft.quote);
    setRestored(draft);
    setTab("items");
  };
  const backToSaved = async () => {
    if (!stored) return;
    const ok = await ask.confirm({
      title: "Go back to the saved quote?",
      description: "The changes that were not saved will be removed. This cannot be undone.",
      confirmLabel: "Use saved quote",
      cancelLabel: "Keep my changes",
      tone: "danger",
    });
    if (!ok) return;
    discardDraft();
    unitsHistory.current = [];
    setRestored(null);
    setQuote({ ...stored });
  };
  const askRemarks = (leave: boolean) => {
    if (!quote) return;
    if (!savedQuote) {
      toastStore.show("Not saved. This quote was deleted. Restore it from Deleted Quotes first.", "error", { durationMs: 8000 });
      return;
    }
    if (quoteChanges(savedQuote, quote, () => "", () => 0).length === 0) {
      toastStore.show("No changes to save");
      if (leave) router.push("/quotes");
      return;
    }
    setRemarksFor({ leave });
  };
  const saveWithRemarks = async (history: { remarks: string; changes: string[] }) => {
    if (!quote || !remarksFor) return;
    const saved = await finishSave(quotesStore.saveQuote(quote, history), (q) => `${quoteNo(q)} saved`, remarksFor.leave);
    if (saved) setRemarksFor(null);
  };

  const title = readonly ? "View Quote" : editId ? "Edit Quote" : "Create New Quote";

  if (!quote) {
    return <p className="p-6 text-sm font-body text-grey-400">Loading quote…</p>;
  }

  const changeUnits = (units: QuoteUnit[]) => {
    unitsHistory.current.push(quote.units);
    if (unitsHistory.current.length > UNDO_LIMIT) unitsHistory.current.shift();
    patchQuote({ units });
  };
  const setAllUnitsCollapsed = (collapsed: boolean) => changeUnits(quote.units.map((u) => ({ ...u, collapsed })));
  const fillFromDrawing = (patch: Partial<Quote>, toCheck: number) => {
    unitsHistory.current.push(quote.units);
    setQuote((q) => (q ? { ...q, ...patch } : q));
    setTab("items");
    toastStore.show(`Filled ${patch.units?.length ?? 0} units from the drawing${toCheck ? `, ${toCheck} to check` : ""}`);
  };

  const panelCls = (key: TabKey) => (tab === key ? "block" : "hidden");

  return (
    <FollowPriceListContext.Provider value={!editId}>
    <div ref={rootRef} inert={saving} className="-mx-2 -mt-4 flex flex-col gap-2 lg:-mx-4 lg:-mt-6">
      <div ref={headerRef} className="sticky -top-4 z-20 -mx-2 flex flex-col gap-3 border-b border-grey-100 bg-light px-2 pb-3 pt-2 lg:-top-4 lg:-mx-2 lg:pt-4">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<Link href="/dashboard" />}>Dashboard</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink render={<Link href="/quotes" />}>Quotes</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>{readonly ? "View" : editId ? "Edit" : "Create"}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <h1 className="font-heading text-2xl font-semibold text-grey-900">{title}</h1>
            <span className="rounded-md bg-primary-transparent px-2.5 py-1 font-number text-xs font-medium text-primary">{quoteNo(quote)}</span>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            {editId && <QuotePoActions quoteId={editId} />}
            {readonly ? (
              <Button type="button" variant="outline" onClick={() => router.push(`/quotes/new?id=${quote.id}`)}>
                Edit
              </Button>
            ) : (
              <>
                {!editId && (
                  <>
                    <Button type="button" variant="outline" onClick={() => setImportOpen(true)}>
                      <FileUp className="h-3.5 w-3.5" />
                      Import from drawing
                    </Button>
                    <Button type="button" variant="outline" onClick={() => setClearOpen(true)}>
                      Clear Draft
                    </Button>
                  </>
                )}
                {editId && (
                  <Button type="button" variant="outline" onClick={() => void unsaved.leave(() => router.push("/quotes"))}>
                    Cancel
                  </Button>
                )}
                <Button {...SAVE_BUTTON} type="button" disabled={saving} onClick={handleSave}>
                  {saving ? "Saving…" : editId ? "Save Changes" : "Save Quote"}
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      {!editId && !readonly && <UnsavedQuotesNotice newOnly hideId={quote.id} onContinue={continueDraft} />}
      {restoredHere && changed && (
        <div role="status" className="flex flex-col gap-2 rounded-lg border border-warning bg-warning-transparent px-3 py-2 font-body text-sm text-grey-700 sm:flex-row sm:items-center sm:justify-between">
          <p>
            <span className="font-medium text-grey-900">Your unsaved work from {draftTime(restoredHere)} is back.</span> It is only on this computer until you save it.
            {stored && savedSinceDraft(restoredHere, stored) && " This quote was also saved by someone after you typed this, and saving now replaces that version. Check it first."}
          </p>
          {stored && (
            <Button type="button" size="sm" variant="outline" className="shrink-0" onClick={() => void backToSaved()}>
              Use saved quote
            </Button>
          )}
        </div>
      )}

      <QuoteInfoStrip quote={quote} />

      <div className="rounded-xl border border-grey-100 bg-card">
        <div className="sticky top-[calc(var(--quote-header-h,0px)-1rem)] z-10 flex items-center justify-between gap-3 rounded-t-xl border-b border-grey-100 bg-card px-3 lg:top-[calc(var(--quote-header-h,0px)-1.5rem)]">
          <div role="tablist" className="flex gap-1 overflow-x-auto">
            {TABS.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={cn(
                  "-mb-px flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-body font-medium transition-colors",
                  tab === key ? "border-primary text-primary" : "border-transparent text-grey-500 hover:text-grey-800"
                )}
              >
                <Icon className="h-4 w-4" />
                {label}
                {key === "items" && (
                  <span className="rounded-full bg-primary-transparent px-2 py-0.5 font-number text-xs font-semibold text-primary">{quote.units.length}</span>
                )}
              </button>
            ))}
          </div>
          {tab === "items" && (
            <div className="flex shrink-0 items-center gap-2 py-2">
              {quote.units.length > 0 && (
                <>
                  <Button type="button" size="sm" variant="outline" onClick={() => setAllUnitsCollapsed(false)}>
                    <ChevronsDown className="h-3.5 w-3.5" />
                    Expand All
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => setAllUnitsCollapsed(true)}>
                    <ChevronsUp className="h-3.5 w-3.5" />
                    Collapse All
                  </Button>
                </>
              )}
              {!readonly && (
                <Button type="button" size="sm" onClick={() => changeUnits([...quote.units, blankQuoteUnit()])}>
                  <Plus className="h-3.5 w-3.5" />
                  Add Unit
                </Button>
              )}
            </div>
          )}
        </div>

        <div
          className={cn(
            "px-2 py-2",
            readonly &&
              "quote-view pointer-events-none [&_button[aria-label^='Collapse'],&_button[aria-label^='Expand'],&_[role=tab],&_input[aria-label^=Search]]:pointer-events-auto"
          )}
          onClickCapture={(e) => {
            if (!readonly || !(e.target as HTMLElement).closest(".unit-row button[aria-haspopup]")) return;
            e.preventDefault();
            e.stopPropagation();
          }}
        >
          <div role="tabpanel" className={cn("flex-col gap-5", tab === "items" ? "flex" : "hidden")}>
            <PanelCalculatorContext.Provider value={PanelCalculatorForm}>
            <UnitsSection
              bare
              canAdd={!readonly}
              units={quote.units}
              shutterFinishId={quote.shutterFinishId}
              shutterFinishOverrides={{
                shutterFinishId: quote.shutterFinishId,
                shutterFinishThicknessId: quote.shutterFinishThicknessId,
                shutterFinishRawMaterialId: quote.shutterFinishRawMaterialId,
                shutterFinishInternalColourId: quote.shutterFinishInternalColourId,
                shutterFinishExternalColourId: quote.shutterFinishExternalColourId,
              }}
              onChange={changeUnits}
            />
            </PanelCalculatorContext.Provider>
            <QuoteTotalsBar quote={quote} />
          </div>
          <div role="tabpanel" className={panelCls("client")}>
            <ClientDetailsSection bare quote={quote} onChange={patchQuote} confirmChanges={!!editId} />
          </div>
          <div role="tabpanel" className={panelCls("material")}>
            <MaterialSpecificationSection bare readonly={readonly} quote={quote} onChange={patchQuote} confirmChanges={!!editId} />
          </div>
          <div role="tabpanel" className={cn("flex-col gap-2", tab === "summary" ? "flex" : "hidden")}>
            <QuoteSummarySection bare quote={quote} onChange={patchQuote} onSaveRemark={handleSaveRemark} />
            <RemarkAndFinishesSection bare quote={quote} onChange={patchQuote} />
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={clearOpen}
        onOpenChange={setClearOpen}
        title="Clear this draft?"
        description="This discards every Client Detail, Material Specification, and Unit entered so far. This cannot be undone."
        confirmLabel="Clear Draft"
        onConfirm={() => {
          discardDraft();
          setRestored(null);
          setQuote(initialQuote());
        }}
      />
      {!editId && !readonly && (
        <ImportDrawingDialog open={importOpen} onOpenChange={setImportOpen} unitsInDraft={quote.units.length} onFill={fillFromDrawing} />
      )}
      {remarksFor && savedQuote && (
        <QuoteSaveRemarksDialog saving={saving} before={savedQuote} after={quote} onCancel={() => setRemarksFor(null)} onSave={saveWithRemarks} />
      )}
    </div>
    </FollowPriceListContext.Provider>
  );
}

export default function CreateQuotePageWrapper() {
  return (
    <Suspense fallback={<p className="p-6 text-sm font-body text-grey-400">Loading…</p>}>
      <CreateQuotePage />
    </Suspense>
  );
}

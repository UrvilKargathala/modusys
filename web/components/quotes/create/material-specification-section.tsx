"use client";

import { useState, useCallback, type ReactNode } from "react";
import { ChevronDown, ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { MaterialReferenceSelect } from "@/components/templates/material-reference-select";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { SpecTable, L, V, SectionRow } from "@/components/quotes/create/spec-table";
import { ShutterFinishRows } from "@/components/quotes/create/shutter-finish-rows";
import { VariantIdSelect } from "@/components/quotes/create/variant-id-select";
import { useFinishColours } from "@/components/templates/finish-colours";
import { useFurniturePriceItems } from "@/lib/store/pricing-list-store";
import type { FurniturePriceItem } from "@shared/models/pricing";
import type { Quote, ShutterFinish } from "@shared/models/quote";
import { blankShutterFinish, isShutterFinishBlank, mainShutterFinish } from "@/lib/quotes/shutter-finishes";
import { cn } from "@/lib/utils";

function Field({ label, required, children }: { label: string; required?: boolean; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label className="leading-tight">{label}{required && <span className="text-error"> *</span>}</Label>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

const PICK = "h-8 py-0";

const mainFinishPatch = (patch: Partial<ShutterFinish>): Partial<Quote> => ({
  ...(patch.thicknessId !== undefined && { shutterFinishThicknessId: patch.thicknessId }),
  ...(patch.rawMaterialId !== undefined && { shutterFinishRawMaterialId: patch.rawMaterialId }),
  ...(patch.internalColourId !== undefined && { shutterFinishInternalColourId: patch.internalColourId }),
  ...(patch.externalColourId !== undefined && { shutterFinishExternalColourId: patch.externalColourId }),
});

export function MaterialSpecificationSection({
  quote,
  onChange,
  confirmChanges = false,
  bare = false,
  readonly = false,
}: {
  quote: Quote;
  onChange: (patch: Partial<Quote>) => void;
  confirmChanges?: boolean;
  bare?: boolean;
  readonly?: boolean;
}) {
  const [collapsedState, setCollapsed] = useState(true);
  const collapsed = !bare && collapsedState;
  const [pending, setPending] = useState<{ label: string; patch: Partial<Quote>; remove?: boolean } | null>(null);
  const [openFinishes, setOpenFinishes] = useState<Set<string>>(() => new Set(["main"]));
  const furnitureItems = useFurniturePriceItems();

  const shutterComplete = !!(quote.shutterFinishThicknessId && quote.shutterFinishRawMaterialId && quote.shutterFinishInternalColourId && quote.shutterFinishExternalColourId);
  const matchedVariant = shutterComplete
    ? furnitureItems.find(
        (i) =>
          !i.deleted &&
          i.thicknessId === quote.shutterFinishThicknessId &&
          i.rawMaterialTypeId === quote.shutterFinishRawMaterialId &&
          i.internalColourId === quote.shutterFinishInternalColourId &&
          i.externalColourId === quote.shutterFinishExternalColourId
      )
    : undefined;

  const confirmChange = useCallback(
    (label: string, patch: Partial<Quote>) => {
      if (confirmChanges) {
        setPending({ label, patch });
      } else {
        onChange(patch);
      }
    },
    [confirmChanges, onChange]
  );

  const { nameOfColour, finishIdOf, colourIdFor } = useFinishColours();
  const colourPick = (list: "internal-colour" | "external-colour", field: "shutterFinishInternalColourId" | "shutterFinishExternalColourId", label: string) => ({
    category: "finish-material" as const,
    value: finishIdOf(list, quote[field]),
    fallbackText: nameOfColour(list, quote[field]) || undefined,
    onChange: (id: string) => confirmChange(label, { [field]: colourIdFor(list, id) }),
  });

  const variantDescription = (
    <p className={cn("flex min-h-8 items-center text-sm font-body", matchedVariant?.description ? "text-grey-700" : "text-grey-400")}>
      {matchedVariant?.description || (matchedVariant ? "No description on this Variant ID in the Furniture Price List" : "Follows the Variant ID")}
    </p>
  );

  const applyVariant = (item: FurniturePriceItem) =>
    confirmChange("Variant ID", {
      shutterFinishId: item.externalColourId,
      shutterFinishThicknessId: item.thicknessId,
      shutterFinishRawMaterialId: item.rawMaterialTypeId,
      shutterFinishInternalColourId: item.internalColourId,
      shutterFinishExternalColourId: item.externalColourId,
    });

  const extraFinishes = quote.shutterFinishes ?? [];

  const toggleFinish = (id: string) =>
    setOpenFinishes((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const addFinish = () => {
    const finish = blankShutterFinish();
    setOpenFinishes((prev) => new Set(prev).add(finish.id));
    onChange({ shutterFinishes: [...extraFinishes, finish] });
  };

  const changeExtra = (finish: ShutterFinish, label: string, patch: Partial<ShutterFinish>) => {
    const shutterFinishes = extraFinishes.map((f) => (f.id === finish.id ? { ...f, ...patch } : f));
    const overwrites = (Object.keys(patch) as (keyof ShutterFinish)[]).some((k) => finish[k] && finish[k] !== patch[k]);
    if (overwrites) confirmChange(label, { shutterFinishes });
    else onChange({ shutterFinishes });
  };

  const removeExtra = (finish: ShutterFinish, number: number) => {
    const patch = { shutterFinishes: extraFinishes.filter((f) => f.id !== finish.id) };
    if (isShutterFinishBlank(finish)) onChange(patch);
    else setPending({ label: `Shutter Finish ${number}`, patch, remove: true });
  };

  return (
    <section className={cn("flex flex-col gap-6 quote-form", !bare && "rounded-xl border border-blush bg-blush", !bare && (collapsed ? "p-4" : "p-6"))}>
      {!bare && (
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="flex items-center gap-2 text-left"
          aria-label={collapsed ? "Expand Material Specification" : "Collapse Material Specification"}
        >
          {collapsed ? <ChevronRight className="h-4 w-4 text-grey-400" /> : <ChevronDown className="h-4 w-4 text-grey-400" />}
          <h2 className="font-heading text-lg font-semibold text-grey-900">Material Specification</h2>
        </button>
      )}

      {!bare && (
      <div className={cn("grid grid-cols-1 gap-4 lg:grid-cols-2", collapsed && "hidden")}>
        <Field label="Product Type" required>
          <MaterialReferenceSelect
            category="product-type"
            value={quote.productTypeId}
            onChange={(id) => confirmChange("Product Type", { productTypeId: id })}
          />
        </Field>

        <Field label="Cabinet Description" required>
          <MaterialReferenceSelect
            category="raw-material-description"
            value={quote.materialDescriptionId}
            onChange={(id) => confirmChange("Cabinet Description", { materialDescriptionId: id })}
          />
        </Field>

        <div className="lg:col-span-2 po-brand flex flex-col gap-3 rounded-lg border border-primary/30 bg-white p-4">
          <div className="text-sm font-body font-semibold text-grey-900">Shutter Finish Details</div>
          <Field label="Variant ID" required>
            <VariantIdSelect selectedId={matchedVariant?.id} onSelect={applyVariant} />
            {shutterComplete && !matchedVariant && (
              <p className="mt-1 text-xs font-body text-grey-400">Custom combination — no Variant ID matches these materials.</p>
            )}
          </Field>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <Field label="Thickness">
              <MaterialReferenceSelect
                category="thickness"
                sorted
                value={quote.shutterFinishThicknessId}
                onChange={(id) => confirmChange("Shutter Finish Thickness", { shutterFinishThicknessId: id })}
              />
            </Field>
            <Field label="Raw Material">
              <MaterialReferenceSelect
                category="raw-material-type"
                wide
                sorted
                value={quote.shutterFinishRawMaterialId}
                onChange={(id) => confirmChange("Shutter Finish Raw Material", { shutterFinishRawMaterialId: id })}
              />
            </Field>
            <Field label="Internal Colour">
              <MaterialReferenceSelect {...colourPick("internal-colour", "shutterFinishInternalColourId", "Shutter Finish Internal Colour")} wide sorted />
            </Field>
            <Field label="External Colour">
              <MaterialReferenceSelect {...colourPick("external-colour", "shutterFinishExternalColourId", "Shutter Finish External Colour")} wide sorted />
            </Field>
            <div className="md:col-span-2">
              <Field label="Description">{variantDescription}</Field>
            </div>
          </div>
        </div>

        <Field label="Handle" required>
          <MaterialReferenceSelect
            category="handle-type"
            value={quote.handleTypeId}
            onChange={(id) => confirmChange("Handle", { handleTypeId: id })}
          />
        </Field>

        <Field label="Hinges" required>
          <MaterialReferenceSelect
            category="hinges-type"
            value={quote.hingesTypeId}
            onChange={(id) => confirmChange("Hinges", { hingesTypeId: id })}
          />
        </Field>

        <Field label="Tandem Drawer Type" required>
          <MaterialReferenceSelect
            category="tandem-drawer-type"
            value={quote.tandemDrawerTypeId}
            onChange={(id) => confirmChange("Tandem Drawer Type", { tandemDrawerTypeId: id })}
          />
        </Field>
      </div>
      )}

      {bare && (
        <SpecTable borderless>
              <tr>
                <L required>Product Type</L>
                <V>
                  <MaterialReferenceSelect category="product-type" triggerClassName={PICK} value={quote.productTypeId} onChange={(id) => confirmChange("Product Type", { productTypeId: id })} />
                </V>
                <L required>Cabinet Description</L>
                <V>
                  <MaterialReferenceSelect category="raw-material-description" triggerClassName={PICK} value={quote.materialDescriptionId} onChange={(id) => confirmChange("Cabinet Description", { materialDescriptionId: id })} />
                </V>
              </tr>
              <tr>
                <SectionRow>
                  <span className="flex items-center gap-4">
                    Shutter Finish Details
                    {!readonly && (
                      <Button type="button" size="xs" variant="outline" onClick={addFinish}>
                        <Plus className="h-3.5 w-3.5" />
                        Add Shutter Finish
                      </Button>
                    )}
                  </span>
                </SectionRow>
              </tr>
              <ShutterFinishRows
                number={1}
                finish={mainShutterFinish(quote)}
                open={openFinishes.has("main")}
                onToggle={() => toggleFinish("main")}
                onChange={(label, patch) => confirmChange(label, mainFinishPatch(patch))}
                onVariant={applyVariant}
              />
              {extraFinishes.map((finish, i) => (
                <ShutterFinishRows
                  key={finish.id}
                  number={i + 2}
                  finish={finish}
                  open={openFinishes.has(finish.id)}
                  onToggle={() => toggleFinish(finish.id)}
                  onChange={(label, patch) => changeExtra(finish, label, patch)}
                  onVariant={(item) =>
                    changeExtra(finish, `Shutter Finish ${i + 2} Variant ID`, {
                      thicknessId: item.thicknessId,
                      rawMaterialId: item.rawMaterialTypeId,
                      internalColourId: item.internalColourId,
                      externalColourId: item.externalColourId,
                    })
                  }
                  onRemove={readonly ? undefined : () => removeExtra(finish, i + 2)}
                />
              ))}
              <tr>
                <SectionRow>Hardware</SectionRow>
              </tr>
              <tr>
                <L required>Handle</L>
                <V>
                  <MaterialReferenceSelect category="handle-type" triggerClassName={PICK} value={quote.handleTypeId} onChange={(id) => confirmChange("Handle", { handleTypeId: id })} />
                </V>
                <L required>Hinges</L>
                <V>
                  <MaterialReferenceSelect category="hinges-type" triggerClassName={PICK} value={quote.hingesTypeId} onChange={(id) => confirmChange("Hinges", { hingesTypeId: id })} />
                </V>
              </tr>
              <tr>
                <L required>Tandem Drawer Type</L>
                <V>
                  <MaterialReferenceSelect category="tandem-drawer-type" triggerClassName={PICK} value={quote.tandemDrawerTypeId} onChange={(id) => confirmChange("Tandem Drawer Type", { tandemDrawerTypeId: id })} />
                </V>
                <td colSpan={2} />
              </tr>
        </SpecTable>
      )}

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => !open && setPending(null)}
        title={`${pending?.remove ? "Remove" : "Change"} ${pending?.label ?? ""}?`}
        description={
          pending?.remove
            ? `${pending.label} will be removed from this quote and its PDF.`
            : `Are you sure you want to change the ${pending?.label?.toLowerCase() ?? ""} for this quote?`
        }
        confirmLabel={pending?.remove ? "Remove" : "Change"}
        onConfirm={() => {
          if (pending) onChange(pending.patch);
        }}
      />
    </section>
  );
}

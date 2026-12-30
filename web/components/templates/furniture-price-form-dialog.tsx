"use client";

import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { MaterialReferenceSelect } from "@/components/templates/material-reference-select";
import { pricingListStore, type NewFurniturePriceInput } from "@/lib/store/pricing-list-store";
import { useMaterialItems } from "@/lib/store/material-spec-store";
import { useFinishColours } from "@/components/templates/finish-colours";
import {
  makeUniqueVariantId,
  normalizeVariantId,
  sanitizeVariantIdInput,
  suggestVariantId,
  variantIdFormatError,
  VARIANT_ID_MAX,
} from "@shared/variant-id";
import type { FurniturePriceItem } from "@shared/models/pricing";
import { useCloseGuard } from "@/lib/unsaved/use-unsaved";
import { SAVE_BUTTON } from "@/lib/layout/save-shortcut";

function emptyValues(): NewFurniturePriceInput {
  return { thicknessId: "", rawMaterialTypeId: "", internalColourId: "", externalColourId: "", rate: 0, variantId: "", description: "", brandId: "" };
}

export function FurniturePriceFormDialog({
  open,
  onOpenChange,
  item,
  initialValues,
  onSubmit,
  onEditExisting,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item?: FurniturePriceItem;
  initialValues?: Partial<NewFurniturePriceInput>;
  onSubmit: (values: NewFurniturePriceInput) => void;
  onEditExisting: (existing: FurniturePriceItem) => void;
}) {
  const isEdit = !!item;
  const [values, setValues] = useState<NewFurniturePriceInput>(emptyValues());
  const [duplicate, setDuplicate] = useState<FurniturePriceItem | null>(null);
  const [variantTouched, setVariantTouched] = useState(false);
  const thicknesses = useMaterialItems("thickness");
  const rawMaterialTypes = useMaterialItems("raw-material-type");
  const internalColours = useMaterialItems("internal-colour");
  const externalColours = useMaterialItems("external-colour");
  const defaultBrandId = useMaterialItems("brand").find((b) => b.name.trim().toLowerCase() === "the furn")?.id ?? "";
  const { nameOfColour, finishIdOf, colourIdFor } = useFinishColours();

  const change = useCloseGuard(open, values, "this price", onOpenChange);

  useEffect(() => {
    if (!open) return;
    setValues(
      item
        ? { thicknessId: item.thicknessId, rawMaterialTypeId: item.rawMaterialTypeId, internalColourId: item.internalColourId, externalColourId: item.externalColourId, rate: item.rate, variantId: item.variantId, description: item.description ?? "", brandId: item.brandId ?? "" }
        : { ...emptyValues(), brandId: defaultBrandId, ...initialValues }
    );
    setDuplicate(null);
    setVariantTouched(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, item, initialValues]);

  const nameOf = (list: { id: string; name: string }[], id: string) => list.find((m) => m.id === id)?.name ?? "";
  const materialsPicked = !!(values.thicknessId && values.rawMaterialTypeId && values.internalColourId && values.externalColourId);
  const suggestion = materialsPicked
    ? makeUniqueVariantId(
        suggestVariantId([
          nameOf(thicknesses, values.thicknessId),
          nameOf(rawMaterialTypes, values.rawMaterialTypeId),
          nameOf(internalColours, values.internalColourId),
          nameOf(externalColours, values.externalColourId),
        ]),
        pricingListStore.takenVariantIds()
      )
    : "";
  const variantId = isEdit || variantTouched ? values.variantId : suggestion;
  const variantError =
    variantIdFormatError(variantId) ??
    (pricingListStore.isVariantIdTaken(variantId, item?.id) ? "Already used by another price row" : null);
  const showVariantError = !!variantError && (isEdit || variantTouched);

  const complete = materialsPicked && values.rate > 0 && !variantError;

  const submit = () => {
    const existing = pricingListStore.findDuplicateFurniture(values, item?.id);
    if (existing) {
      setDuplicate(existing);
      return;
    }
    onSubmit({ ...values, variantId: normalizeVariantId(variantId) });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Furniture Price" : "Add Furniture Price"}</DialogTitle>
          <DialogDescription>
            Every row is a specific Thickness + Raw Material Type + Internal + External Colour combination, all
            sourced from Material Library (the colours from Finish Material).
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label>Thickness</Label>
              <MaterialReferenceSelect
                category="thickness"
                value={values.thicknessId}
                onChange={(id) => setValues((v) => ({ ...v, thicknessId: id }))}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Raw Material Type</Label>
              <MaterialReferenceSelect
                category="raw-material-type"
                value={values.rawMaterialTypeId}
                onChange={(id) => setValues((v) => ({ ...v, rawMaterialTypeId: id }))}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Internal Colour</Label>
              <MaterialReferenceSelect
                category="finish-material"
                sorted
                value={finishIdOf("internal-colour", values.internalColourId)}
                fallbackText={nameOfColour("internal-colour", values.internalColourId) || undefined}
                onChange={(id) => setValues((v) => ({ ...v, internalColourId: colourIdFor("internal-colour", id) }))}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>External Colour</Label>
              <MaterialReferenceSelect
                category="finish-material"
                sorted
                value={finishIdOf("external-colour", values.externalColourId)}
                fallbackText={nameOfColour("external-colour", values.externalColourId) || undefined}
                onChange={(id) => setValues((v) => ({ ...v, externalColourId: colourIdFor("external-colour", id) }))}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="fp-variant">Variant ID</Label>
              <Input
                id="fp-variant"
                className="font-number"
                value={variantId}
                maxLength={VARIANT_ID_MAX}
                placeholder="18MM-BWP-PLY-WHITE"
                autoComplete="off"
                aria-invalid={showVariantError}
                onChange={(e) => {
                  setVariantTouched(true);
                  setValues((v) => ({ ...v, variantId: sanitizeVariantIdInput(e.target.value) }));
                }}
              />
              {showVariantError ? (
                <span className="text-xs font-body text-error">{variantError}</span>
              ) : (
                <span className="text-xs font-body text-grey-400">Letters, numbers and dashes only. Must be unique.</span>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="fp-rate">Rate (sq.ft)</Label>
              <Input
                id="fp-rate"
                type="number"
                min={0}
                step={0.01}
                className="font-number"
                value={values.rate || ""}
                onChange={(e) => setValues((v) => ({ ...v, rate: Number(e.target.value) }))}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Brand</Label>
              <MaterialReferenceSelect
                category="brand"
                value={values.brandId ?? ""}
                onChange={(id) => setValues((v) => ({ ...v, brandId: id }))}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="fp-description">Description</Label>
              <Input
                id="fp-description"
                value={values.description ?? ""}
                maxLength={500}
                placeholder="Optional"
                onChange={(e) => setValues((v) => ({ ...v, description: e.target.value }))}
              />
            </div>
          </div>

          {duplicate && (
            <div className="flex flex-col gap-2 rounded-lg bg-warning-transparent px-3 py-2.5 text-sm font-body text-warning">
              <span className="flex items-start gap-1.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                This combination already exists (<span className="font-number">{duplicate.rate.toFixed(2)}</span>/sq.ft) — edit the existing entry instead?
              </span>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  onOpenChange(false);
                  onEditExisting(duplicate);
                }}
              >
                Edit existing entry
              </Button>
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => change(false)}>
              Cancel
            </Button>
            <Button {...SAVE_BUTTON} type="button" disabled={!complete} onClick={submit}>
              {isEdit ? "Save Changes" : "Add"}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { ChevronDown, ChevronRight, Trash2 } from "lucide-react";
import { MaterialReferenceSelect } from "@/components/templates/material-reference-select";
import { L, V } from "@/components/quotes/create/spec-table";
import { VariantIdSelect } from "@/components/quotes/create/variant-id-select";
import { useFinishColours } from "@/components/templates/finish-colours";
import { useFurniturePriceItems } from "@/lib/store/pricing-list-store";
import { isShutterFinishComplete, variantOfFinish } from "@/lib/quotes/shutter-finishes";
import type { FurniturePriceItem } from "@shared/models/pricing";
import type { ShutterFinish } from "@shared/models/quote";
import { cn } from "@/lib/utils";

const PICK = "h-8 py-0";

export function ShutterFinishRows({
  number,
  finish,
  open,
  onToggle,
  onChange,
  onVariant,
  onRemove,
}: {
  number: number;
  finish: ShutterFinish;
  open: boolean;
  onToggle: () => void;
  onChange: (label: string, patch: Partial<ShutterFinish>) => void;
  onVariant: (item: FurniturePriceItem) => void;
  onRemove?: () => void;
}) {
  const furnitureItems = useFurniturePriceItems();
  const { nameOfColour, finishIdOf, colourIdFor } = useFinishColours();
  const variant = variantOfFinish(furnitureItems, finish);
  const complete = isShutterFinishComplete(finish);
  const colourName = nameOfColour("external-colour", finish.externalColourId);
  const title = `Shutter Finish ${number}`;
  const hiddenInPdf = number > 1 && !finish.externalColourId;

  const colourPick = (list: "internal-colour" | "external-colour", field: "internalColourId" | "externalColourId", label: string) => ({
    category: "finish-material" as const,
    value: finishIdOf(list, finish[field]),
    fallbackText: nameOfColour(list, finish[field]) || undefined,
    onChange: (id: string) => onChange(`${title} ${label}`, { [field]: colourIdFor(list, id) }),
  });

  return (
    <>
      <tr>
        <td colSpan={4} className="px-2 py-1">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggle}
              aria-expanded={open}
              aria-label={`${open ? "Collapse" : "Expand"} ${title}`}
              className="flex min-w-0 items-center gap-2 rounded-md px-1 py-1.5 text-left hover:bg-light-600"
            >
              {open ? <ChevronDown className="h-3.5 w-3.5 shrink-0 text-grey-400" /> : <ChevronRight className="h-3.5 w-3.5 shrink-0 text-grey-400" />}
              <span className="shrink-0 font-body font-semibold text-grey-900">
                Shutter Finish <span className="font-number">{number}</span>
              </span>
              {!open && (
                <span className={cn("min-w-0 truncate", variant ? "font-number text-grey-700" : "font-body text-grey-400")}>
                  {variant?.variantId || colourName || "Not selected"}
                </span>
              )}
            </button>
            {onRemove && (
              <button
                type="button"
                onClick={onRemove}
                aria-label={`Remove ${title}`}
                title={`Remove ${title}`}
                className="shrink-0 rounded-md p-1.5 text-grey-400 hover:bg-error-transparent hover:text-error"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </td>
      </tr>
      {open && (
        <>
          <tr>
            <L required={number === 1}>Variant ID</L>
            <V span={3}>
              <VariantIdSelect selectedId={variant?.id} onSelect={onVariant} />
              {complete && !variant && (
                <p className="mt-1 text-xs font-body text-grey-500">Custom combination — no Variant ID matches these materials.</p>
              )}
              {hiddenInPdf && <p className="mt-1 text-xs font-body text-grey-500">Select a Variant ID to show this finish in the PDF.</p>}
            </V>
          </tr>
          <tr>
            <L>Thickness</L>
            <V>
              <MaterialReferenceSelect category="thickness" sorted triggerClassName={PICK} value={finish.thicknessId} onChange={(id) => onChange(`${title} Thickness`, { thicknessId: id })} />
            </V>
            <L>Internal Colour</L>
            <V>
              <MaterialReferenceSelect {...colourPick("internal-colour", "internalColourId", "Internal Colour")} wide sorted triggerClassName={PICK} />
            </V>
          </tr>
          <tr>
            <L>Raw Material</L>
            <V>
              <MaterialReferenceSelect category="raw-material-type" wide sorted triggerClassName={PICK} value={finish.rawMaterialId} onChange={(id) => onChange(`${title} Raw Material`, { rawMaterialId: id })} />
            </V>
            <L>External Colour</L>
            <V>
              <MaterialReferenceSelect {...colourPick("external-colour", "externalColourId", "External Colour")} wide sorted triggerClassName={PICK} />
            </V>
          </tr>
          <tr>
            <L>Description</L>
            <V span={3}>
              <p className={cn("flex min-h-8 items-center text-sm font-body", variant?.description ? "text-grey-700" : "text-grey-400")}>
                {variant?.description || (variant ? "No description on this Variant ID in the Furniture Price List" : "Follows the Variant ID")}
              </p>
            </V>
          </tr>
        </>
      )}
    </>
  );
}

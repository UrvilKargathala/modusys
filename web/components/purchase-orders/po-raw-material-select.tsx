"use client";

import { MaterialReferenceSelect } from "@/components/templates/material-reference-select";
import { useMaterialItems, materialSpecStore } from "@/lib/store/material-spec-store";
import type { MaterialCategoryKey } from "@shared/mock/material-spec";

export function PoRawMaterialSelect({ value, onChange, compact = false, category = "raw-material-type" }: { value: string; onChange: (name: string) => void; compact?: boolean; category?: MaterialCategoryKey }) {
  const items = useMaterialItems(category);
  const match = items.find((i) => i.name === value);
  if (value && !match) {
    return (
      <input
        className="h-8 w-full rounded-md border border-transparent bg-transparent px-2 text-sm font-body text-grey-900 outline-none hover:border-grey-100 focus:border-primary focus:bg-card"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  }
  return (
    <MaterialReferenceSelect
      category={category}
      nameOnly={category === "furniture-component"}
      hoverFull={category !== "furniture-component"}
      value={match?.id ?? ""}
      triggerClassName={compact ? "h-8 py-1 text-[13px]" : undefined}
      onChange={(id) => onChange(materialSpecStore.getSnapshot().find((m) => m.id === id)?.name ?? "")}
    />
  );
}

"use client";

import { editedLabel, useRecentEdits } from "@/lib/store/recent-edits";
import { cn } from "@/lib/utils";

export function EditedTag({ id, className }: { id: string; className?: string }) {
  useRecentEdits();
  const label = editedLabel(id);
  if (!label) return null;
  return (
    <span className={cn("ml-2 inline-flex shrink-0 whitespace-nowrap rounded-full bg-picked px-2 py-0.5 align-middle font-body text-[10px] font-semibold text-grey-900", className)}>
      {label}
    </span>
  );
}

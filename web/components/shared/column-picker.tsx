"use client";

import { Columns3 } from "lucide-react";
import { GlassPop as Popover, GlassPopContent as PopoverContent, GlassPopTrigger as PopoverTrigger } from "@/components/shared/glass-popover";

export function ColumnPicker({
  hint,
  columns,
  shown,
  onChange,
}: {
  hint: string;
  columns: { key: string; head: string }[];
  shown: string[];
  onChange: (next: string[]) => void;
}) {
  const count = shown.filter((k) => columns.some((c) => c.key === k)).length;
  return (
    <Popover>
      <PopoverTrigger className="flex h-6 shrink-0 items-center gap-1 rounded-md border! border-grey-100! bg-card! px-2 text-[11px] font-body text-grey-900 hover:bg-light-600!">
        <Columns3 className="h-3 w-3" />
        Columns{count ? ` (+${count})` : ""}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 p-2">
        <p className="px-1 pb-1 text-xs font-body text-grey-500">{hint}</p>
        <div className="max-h-80 overflow-y-auto">
          {columns.map((c) => (
            <label key={c.key} className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 text-sm font-body text-grey-900 hover:bg-light-600">
              <input
                type="checkbox"
                checked={shown.includes(c.key)}
                onChange={(e) => onChange(e.target.checked ? [...shown, c.key] : shown.filter((k) => k !== c.key))}
                className="h-4 w-4 accent-primary"
              />
              {c.head}
            </label>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

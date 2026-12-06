"use client";

import { Children, Fragment, isValidElement, useState, type CSSProperties, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectList, SelectTrigger, SelectValue } from "@ui-sdk/react/select";
import { GlassPopupAnchor, GlassPopupSurface, useGlassPopup } from "@/components/liquid-glass/glass-popup";
import { cn } from "@/lib/utils";

// Liquid Glass filter dropdown for report filter bars (GET forms). A drop-in for <SelectField> there:
// same name / defaultValue / <option> children / className. 36 px tall like the date fields beside it;
// the list pours out of the button as glass (built from the kit's GlassPopup parts, not an edit of GlassSelect).
// The empty value ("All …") is kept as-is: the chosen value is submitted through a hidden input.

type Opt = { value: string; label: string; disabled?: boolean };

const ALL = "__all__";

const text = (n: ReactNode): string =>
  Children.toArray(n)
    .map((c) => (typeof c === "string" || typeof c === "number" ? String(c) : isValidElement(c) ? text((c.props as { children?: ReactNode }).children) : ""))
    .join("");

function readOptions(children: ReactNode): Opt[] {
  return Children.toArray(children).flatMap((c): Opt[] => {
    if (!isValidElement(c)) return [];
    const p = c.props as { value?: string | number; disabled?: boolean; children?: ReactNode };
    if (c.type === Fragment) return readOptions(p.children);
    const label = text(p.children);
    return [{ value: p.value !== undefined ? String(p.value) : label, label, disabled: p.disabled }];
  });
}

export function GlassFilterSelect({
  name,
  defaultValue = "",
  children,
  className,
  menuClassName,
  "aria-label": ariaLabel,
}: {
  name: string;
  defaultValue?: string | number;
  children: ReactNode;
  className?: string;
  menuClassName?: string;
  "aria-label"?: string;
}) {
  const options = readOptions(children);
  const [value, setValue] = useState(String(defaultValue ?? ""));
  const popup = useGlassPopup({ matchWidth: true });
  const toKey = (v: string) => (v === "" ? ALL : v);

  return (
    <>
      <input type="hidden" name={name} value={value} />
      <Select value={toKey(value)} onValueChange={(next: unknown) => setValue(next == null || next === ALL ? "" : String(next))}>
        <SelectTrigger
          data-glass-host=""
          aria-label={ariaLabel}
          className={cn(
            // Plain at rest (like the date boxes beside it); the glass layer only shows while the list is open.
            "relative isolate flex h-9 min-w-40 cursor-pointer items-center justify-between gap-2 rounded-xl bg-card! pl-3 pr-2.5 text-left text-sm font-body text-grey-900 shadow-[0_1px_3px_rgba(0,0,0,0.14)]! outline-none ring-1! ring-black/5! select-none hover:ring-black/10! focus-visible:ring-2 focus-visible:ring-primary [&:not([aria-expanded=true])>canvas]:opacity-0",
            className
          )}
        >
          <GlassPopupAnchor popup={popup} />
          <span className="min-w-0 flex-1 truncate">
            <SelectValue />
          </span>
          <ChevronDown className="h-4 w-4 shrink-0 text-grey-400" />
        </SelectTrigger>
        <SelectContent
          data-glass-popup=""
          data-glass-skip=""
          sideOffset={10}
          className={cn("min-w-48 rounded-2xl p-1.5 text-sm font-body text-grey-900 outline-none", menuClassName)}
        >
          <GlassPopupSurface popup={popup} />
          <SelectList className="max-h-72 overflow-y-auto rounded-xl outline-none">
            {options.map((o, i) => (
              <SelectItem
                key={o.value}
                value={toKey(o.value)}
                disabled={o.disabled}
                style={{ "--glass-i": i } as CSSProperties}
                className="relative flex h-9 cursor-pointer items-center rounded-xl px-3 outline-none select-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40 data-[highlighted]:bg-black/5 data-[selected]:font-semibold data-[selected]:text-primary"
              >
                {o.label}
              </SelectItem>
            ))}
          </SelectList>
        </SelectContent>
      </Select>
    </>
  );
}

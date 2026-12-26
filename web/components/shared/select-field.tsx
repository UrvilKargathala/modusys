"use client";

import { Children, Fragment, isValidElement, useState, type ReactNode } from "react";
import { Check, ChevronDown, Plus } from "lucide-react";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { cn } from "@/lib/utils";

type Opt = { value: string; label: string; hint?: string; disabled?: boolean };
export type SelectChange = { target: { value: string; name: string }; currentTarget: { value: string; name: string } };

const text = (n: ReactNode): string =>
  Children.toArray(n)
    .map((c) => (typeof c === "string" || typeof c === "number" ? String(c) : isValidElement(c) ? text((c.props as { children?: ReactNode }).children) : ""))
    .join("");

function options(children: ReactNode): Opt[] {
  return Children.toArray(children).flatMap((c): Opt[] => {
    if (!isValidElement(c)) return [];
    const p = c.props as { value?: string | number; disabled?: boolean; children?: ReactNode; "data-hint"?: string };
    if (c.type === Fragment) return options(p.children);
    const label = text(p.children);
    return [{ value: p.value !== undefined ? String(p.value) : label, label, hint: p["data-hint"] || undefined, disabled: p.disabled }];
  });
}

export function SelectField({
  value,
  defaultValue,
  name,
  onBlur,
  ref,
  onChange,
  children,
  className,
  disabled,
  id,
  title,
  onAdd,
  addLabel,
  onAddClick,
  searchPlaceholder,
  menuClassName,
  confirmChange,
  "aria-label": ariaLabel,
}: {
  value?: string | number;
  defaultValue?: string | number;
  name?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onBlur?: (e: any) => unknown;
  ref?: React.Ref<HTMLInputElement>;
  onChange?: (e: SelectChange) => void;
  children?: ReactNode;
  className?: string;
  disabled?: boolean;
  id?: string;
  title?: string;
  onAdd?: (name: string) => void;
  addLabel?: string;
  onAddClick?: () => void;
  searchPlaceholder?: string;
  menuClassName?: string;
  confirmChange?: { title: string; description: string };
  "aria-label"?: string;
}) {
  const [adding, setAdding] = useState("");
  const [addMode, setAddMode] = useState(false);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [inner, setInner] = useState(String(defaultValue ?? ""));
  const opts = options(children);
  const current = String(value ?? inner);
  const shown = opts.find((o) => o.value === current) ?? opts[0];
  const searchable = opts.length > 7 || !!onAdd || !!onAddClick;
  const matched = searchable ? opts.filter((o) => `${o.label} ${o.hint ?? ""}`.toLowerCase().includes(query.toLowerCase())) : opts;
  const picked = current === "" ? undefined : matched.find((o) => o.value === current);
  const results = picked ? [picked, ...matched.filter((o) => o !== picked)] : matched;
  const choose = (v: string) => {
    setInner(v);
    const ev = { target: { value: v, name: name ?? "" }, currentTarget: { value: v, name: name ?? "" } };
    onChange?.(ev);
    onBlur?.(ev);
  };

  return (
    <>
      {name !== undefined && <input type="hidden" ref={ref} name={name} value={current} readOnly />}
    <Popover open={open && !disabled} onOpenChange={(n) => { setOpen(disabled ? false : n); if (!n) { setQuery(""); setAddMode(false); } }}>
      <PopoverTrigger
        id={id}
        title={title}
        aria-label={ariaLabel}
        disabled={disabled}
        className={cn("flex min-w-0 items-center justify-between gap-2 text-left disabled:cursor-not-allowed disabled:opacity-60", className)}
      >
        <span className={cn("min-w-0 truncate", !current && "text-grey-400")}>
          {shown?.label ?? ""}
          {shown?.hint && <span className="text-xs text-grey-500"> · {shown.hint}</span>}
        </span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-grey-400" />
      </PopoverTrigger>
      <PopoverContent align="start" className={cn("w-72 p-2", menuClassName)}>
        {searchable && <Input autoFocus placeholder={searchPlaceholder ?? "Search"} value={query} onChange={(e) => setQuery(e.target.value)} className="mb-1" />}
        <div className="flex max-h-60 flex-col overflow-y-auto">
          {results.map((o) => (
            <button
              key={o.value}
              type="button"
              data-opt
              disabled={o.disabled}
              onClick={() => {
                setOpen(false);
                setQuery("");
                if (o.value !== current) {
                  if (confirmChange && current !== "") setPending(o.value);
                  else choose(o.value);
                }
              }}
              className={cn(
                "flex w-full min-w-0 items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm font-body hover:bg-light-600 disabled:cursor-not-allowed disabled:text-grey-300",
                o.value === current ? "bg-picked font-medium text-grey-900" : "text-grey-800"
              )}
            >
              <span className="flex min-w-0 flex-col">
                <span className="truncate">{o.label}</span>
                {o.hint && <span className="truncate text-xs font-normal text-grey-500">{o.hint}</span>}
              </span>
              {o.value === current && <Check className="h-3.5 w-3.5 shrink-0" />}
            </button>
          ))}
          {results.length === 0 && <span className="px-2 py-1.5 text-sm font-body text-grey-400">No matches</span>}
        </div>
        {(onAdd || onAddClick) && (
          <div className="mt-1 border-t border-grey-100 pt-1.5">
            {addMode && onAdd ? (
              <form
                className="flex items-center gap-1"
                onSubmit={(e) => {
                  e.preventDefault();
                  const name = adding.trim();
                  if (!name) return;
                  setAdding("");
                  setAddMode(false);
                  setOpen(false);
                  onAdd?.(name);
                }}
              >
                <input
                  autoFocus
                  value={adding}
                  onChange={(e) => setAdding(e.target.value)}
                  placeholder="Name"
                  aria-label={addLabel ?? "Add new"}
                  className="h-8 min-w-0 flex-1 rounded-md border border-grey-100 bg-card px-2 text-sm font-body text-grey-900 outline-none focus:border-primary"
                />
                <button type="submit" className="h-8 rounded-md bg-primary px-2.5 text-sm font-body font-medium text-white">Add</button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (onAddClick) {
                    setOpen(false);
                    onAddClick();
                    return;
                  }
                  setAddMode(true);
                  setAdding(query.trim());
                }}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm font-body text-primary hover:bg-light-600"
              >
                <Plus className="h-4 w-4" />
                {addLabel ?? "Add new"}
              </button>
            )}
          </div>
        )}
      </PopoverContent>
    </Popover>
      {confirmChange && (
        <ConfirmDialog
          open={pending !== null}
          onOpenChange={(v) => { if (!v) setPending(null); }}
          title={confirmChange.title}
          description={confirmChange.description}
          confirmLabel="Change"
          onConfirm={() => { if (pending !== null) choose(pending); }}
        />
      )}
    </>
  );
}

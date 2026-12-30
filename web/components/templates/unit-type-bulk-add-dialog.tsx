"use client";

import { useMemo, useState } from "react";
import { ChevronDown, Search } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UnitTypeLinesTabs, emptyUnitTypeLines, type UnitTypeLines } from "@/components/templates/unit-type-lines-tabs";
import { useUnitTypes, unitTypeStore } from "@/lib/store/unit-type-store";
import { useMaterialItems } from "@/lib/store/material-spec-store";
import { toastStore } from "@/lib/store/toast-store";
import { cn } from "@/lib/utils";
import type { UnitType } from "@shared/models/unit-type";
import { useCloseGuard } from "@/lib/unsaved/use-unsaved";
import { SAVE_BUTTON } from "@/lib/layout/save-shortcut";

const NONE = "__none__";

export function UnitTypeBulkAddDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const units = useUnitTypes().filter((u) => !u.deleted);
  const unitCategories = useMaterialItems("unit-category");

  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [closedGroups, setClosedGroups] = useState<Set<string>>(new Set());
  const [tab, setTab] = useState("components");
  const [lines, setLines] = useState<UnitTypeLines>(emptyUnitTypeLines());

  const reset = () => {
    setQuery("");
    setPicked(new Set());
    setClosedGroups(new Set());
    setTab("components");
    setLines(emptyUnitTypeLines());
  };

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const shown = q ? units.filter((u) => u.name.toLowerCase().includes(q) || u.shortCode.toLowerCase().includes(q)) : units;
    const byCat = new Map<string, UnitType[]>();
    for (const u of shown) {
      const key = u.categoryId && unitCategories.some((c) => c.id === u.categoryId) ? u.categoryId : NONE;
      byCat.set(key, [...(byCat.get(key) ?? []), u]);
    }
    const named = unitCategories
      .filter((c) => byCat.has(c.id))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((c) => ({ id: c.id, name: c.name, units: byCat.get(c.id)! }));
    return byCat.has(NONE) ? [...named, { id: NONE, name: "No category", units: byCat.get(NONE)! }] : named;
  }, [units, unitCategories, query]);

  const shownCount = groups.reduce((n, g) => n + g.units.length, 0);
  const setMany = (ids: string[], on: boolean) =>
    setPicked((s) => {
      const n = new Set(s);
      ids.forEach((id) => (on ? n.add(id) : n.delete(id)));
      return n;
    });
  const toggle = (id: string) => setMany([id], !picked.has(id));
  const allShown = groups.flatMap((g) => g.units.map((u) => u.id));
  const allShownPicked = allShown.length > 0 && allShown.every((id) => picked.has(id));
  const toggleGroupOpen = (id: string) =>
    setClosedGroups((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const lineCount = lines.components.length + lines.externalFinishes.length + lines.otherPanels.length + lines.hardware.length;
  const canSave = picked.size > 0 && lineCount > 0;

  const save = () => {
    const { added, skipped } = unitTypeStore.bulkAddLines([...picked], lines);
    const unitsText = `${picked.size} unit type${picked.size === 1 ? "" : "s"}`;
    toastStore.show(
      skipped > 0
        ? `Added ${added} line${added === 1 ? "" : "s"} to ${unitsText}. Skipped ${skipped} hardware line${skipped === 1 ? "" : "s"} already there.`
        : `Added ${added} line${added === 1 ? "" : "s"} to ${unitsText}.`,
      "success",
      { durationMs: 5000 }
    );
    reset();
    onOpenChange(false);
  };

  const change = useCloseGuard(open, { picked, lines }, "these components", (next) => {
    if (!next) reset();
    onOpenChange(next);
  });

  return (
    <Dialog
      open={open}
      onOpenChange={change}
    >
      <DialogContent className="flex max-h-[90vh] flex-col gap-4 sm:max-w-[min(96vw,1500px)]">
        <DialogHeader>
          <DialogTitle>Add to multiple unit types</DialogTitle>
          <DialogDescription>Tick the unit types, then add rows in any tab as in Add Unit Type. Save adds every row to every ticked unit type.</DialogDescription>
        </DialogHeader>

        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
          <section className="flex min-h-0 flex-col gap-2 rounded-xl border border-grey-100 p-3">
            <div className="flex items-center justify-between">
              <span className="font-heading text-sm font-semibold text-grey-900">Unit types</span>
              <span className="rounded-full bg-primary-transparent px-2 py-0.5 font-number text-[11px] font-semibold text-primary">{picked.size} selected</span>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-grey-300" />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search unit types" className="h-8 pl-8 text-xs" />
            </div>
            <label className="flex items-center gap-2 border-b border-grey-100 px-1 pb-2 text-xs font-body font-medium text-grey-700">
              <input type="checkbox" className="h-3.5 w-3.5 accent-primary" checked={allShownPicked} onChange={() => setMany(allShown, !allShownPicked)} />
              Select all{query ? " shown" : ""} (<span className="font-number">{shownCount}</span>)
            </label>
            <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto pr-1 [scrollbar-width:thin]">
              {groups.map((g) => {
                const ids = g.units.map((u) => u.id);
                const all = ids.every((id) => picked.has(id));
                const some = !all && ids.some((id) => picked.has(id));
                const isOpen = !closedGroups.has(g.id) || !!query;
                return (
                  <div key={g.id} className="flex flex-col">
                    <div className="flex items-center gap-2 rounded-lg bg-light-600 px-1.5 py-1.5">
                      <input
                        type="checkbox"
                        aria-label={`Select all in ${g.name}`}
                        className="h-3.5 w-3.5 accent-primary"
                        checked={all}
                        ref={(el) => {
                          if (el) el.indeterminate = some;
                        }}
                        onChange={() => setMany(ids, !all)}
                      />
                      <button type="button" onClick={() => toggleGroupOpen(g.id)} className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left">
                        <span className={cn("truncate text-xs font-body font-semibold", g.id === NONE ? "text-grey-500" : "text-grey-900")}>{g.name}</span>
                        <span className="flex shrink-0 items-center gap-1 text-[11px] text-grey-400">
                          <span className="font-number">{ids.filter((id) => picked.has(id)).length}/{ids.length}</span>
                          <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", !isOpen && "-rotate-90")} />
                        </span>
                      </button>
                    </div>
                    {isOpen &&
                      g.units.map((u) => (
                        <label key={u.id} className={cn("ml-3 flex cursor-pointer items-start gap-2 rounded-lg px-1.5 py-1.5 text-xs font-body hover:bg-light-600", picked.has(u.id) && "bg-primary-transparent")}>
                          <input type="checkbox" className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-primary" checked={picked.has(u.id)} onChange={() => toggle(u.id)} />
                          <span className="min-w-0">
                            <span className="block text-grey-900">{u.name}</span>
                            <span className="block font-number text-[11px] text-grey-400">{u.shortCode}</span>
                          </span>
                        </label>
                      ))}
                  </div>
                );
              })}
              {groups.length === 0 && <p className="px-1 py-6 text-center text-xs font-body text-grey-400">No unit types match.</p>}
            </div>
          </section>

          <section className="flex min-h-0 min-w-0 flex-col rounded-xl border border-grey-100 p-3">
            <Tabs value={tab} onValueChange={(v) => setTab(String(v))} className="flex min-h-0 min-w-0 flex-1 flex-col">
              <TabsList className="flex-wrap self-start">
                <TabsTrigger value="components">Components (<span className="font-number">{lines.components.length}</span>)</TabsTrigger>
                <TabsTrigger value="external-finish">External Finish (<span className="font-number">{lines.externalFinishes.length}</span>)</TabsTrigger>
                <TabsTrigger value="other-panel">Other Panel (<span className="font-number">{lines.otherPanels.length}</span>)</TabsTrigger>
                <TabsTrigger value="hardware">Hardware (<span className="font-number">{lines.hardware.length}</span>)</TabsTrigger>
              </TabsList>
              <div className="min-h-0 flex-1 overflow-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&_*]:[scrollbar-width:none] [&_*::-webkit-scrollbar]:hidden">
                <UnitTypeLinesTabs lines={lines} onChange={(patch) => setLines((l) => ({ ...l, ...patch }))} />
              </div>
            </Tabs>
          </section>
        </div>

        <DialogFooter className="flex-row items-center justify-between gap-3 sm:justify-between">
          <span className="text-xs font-body text-grey-500">
            {canSave ? (
              <>
                Adds <span className="font-number font-semibold text-grey-900">{lineCount}</span> row{lineCount === 1 ? "" : "s"} to <span className="font-number font-semibold text-grey-900">{picked.size}</span> unit type{picked.size === 1 ? "" : "s"}
              </>
            ) : (
              "Tick at least one unit type and add at least one row."
            )}
          </span>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => change(false)}>Cancel</Button>
            <Button {...SAVE_BUTTON} type="button" disabled={!canSave} onClick={save}>Save</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

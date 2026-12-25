"use client";
import { useQuoteNo } from "@/lib/quotes/quote-no";
import { Nums } from "@/components/shared/nums";

import { useState } from "react";
import { Plus, Pencil, Copy, Trash2, PackageSearch, Search, ListPlus, ListMinus } from "lucide-react";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { UnitTypeFormDialog } from "@/components/templates/unit-type-form-dialog";
import { UnitTypeBulkAddDialog } from "@/components/templates/unit-type-bulk-add-dialog";
import { UnitTypeBulkRemoveDialog } from "@/components/templates/unit-type-bulk-remove-dialog";
import { useTableSort } from "@/components/templates/table-sort";
import { DeleteCabinetTypeDialog, type UsageRef } from "@/components/templates/delete-cabinet-type-dialog";
import { useUnitTypes, unitTypeStore } from "@/lib/store/unit-type-store";
import { useCabinetTypes } from "@/lib/store/cabinet-type-store";
import { useMaterialItems } from "@/lib/store/material-spec-store";
import { useQuotes } from "@/lib/store/quotes-store";
import { toastStore } from "@/lib/store/toast-store";
import { getCurrentUser } from "@/lib/auth/session";
import { cn } from "@/lib/utils";
import type { UnitType } from "@shared/models/unit-type";
import { TablePagination, usePagination } from "@/components/shared/table-pagination";
import { editedRowClass, useRecentEdits } from "@/lib/store/recent-edits";
import { EditedTag } from "@/components/shared/edited-tag";

export function UnitTypeTable() {
  const currentUser = getCurrentUser();
  const canEdit = currentUser.role === "super-admin" || currentUser.role === "admin";
  const canDelete = currentUser.role === "super-admin";

  const items = useUnitTypes();
  const cabinetTypes = useCabinetTypes();
  const quotes = useQuotes();
  const quoteNo = useQuoteNo();
  const cabinetTypeLabel = (links: { cabinetTypeId: string }[]) => {
    if (links.length === 0) return "—";
    const primary = cabinetTypes.find((c) => c.id === links[0].cabinetTypeId)?.name ?? "—";
    return links.length > 1 ? `${primary} +${links.length - 1}` : primary;
  };

  const unitCategories = useMaterialItems("unit-category");
  const categoryLabel = (i: UnitType) => (i.categoryId ? unitCategories.find((m) => m.id === i.categoryId)?.name ?? "—" : "—");

  const compCount = (i: UnitType) => i.components.length;

  const [search, setSearch] = useState("");
  const searched = items.filter((i) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      i.name.toLowerCase().includes(q) ||
      i.shortCode.toLowerCase().includes(q) ||
      categoryLabel(i).toLowerCase().includes(q) ||
      cabinetTypeLabel(i.cabinetTypeLinks).toLowerCase().includes(q)
    );
  });

  const { header, sortRows } = useTableSort<
    "name" | "shortCode" | "category" | "cabinet" | "components" | "externalFinish" | "hardware" | "otherPanel" | "status"
  >("name");
  const sorted = sortRows(searched, (i, key) =>
    key === "name" ? i.name
    : key === "shortCode" ? i.shortCode
    : key === "category" ? categoryLabel(i)
    : key === "cabinet" ? cabinetTypeLabel(i.cabinetTypeLinks)
    : key === "components" ? compCount(i)
    : key === "externalFinish" ? i.externalFinishes.length
    : key === "hardware" ? i.hardware.length
    : key === "otherPanel" ? i.otherPanels.length
    : i.active ? "Active" : "Inactive"
  );

  const { page, setPage, pageCount, paged, totalItems, pageSize } = usePagination(sorted);

  useRecentEdits();

  const [addOpen, setAddOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkRemoveOpen, setBulkRemoveOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<UnitType | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UnitType | null>(null);

  const deleteUsedIn: UsageRef[] = deleteTarget
    ? quotes
        .filter((q) => q.units.some((u) => u.unitTypeId === deleteTarget.id))
        .map((q) => ({ id: q.id, label: `${quoteNo(q)} — ${q.status}` }))
    : [];

  const handleDuplicate = (unitType: UnitType) => {
    const created = unitTypeStore.duplicateUnitType(unitType.id);
    if (created) toastStore.show(`"${created.name}" created`, "success");
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    const deleted = deleteTarget;
    unitTypeStore.deleteUnitType(deleted.id);
    setDeleteTarget(null);
    toastStore.show(`"${deleted.name}" deleted`, "success", {
      durationMs: 10000,
      action: { label: "Undo", onClick: () => unitTypeStore.restoreUnitType(deleted.id) },
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-heading text-base font-semibold text-grey-900">Unit Type</h3>
          <p className="text-xs font-body text-grey-400"><span className="font-number">{items.length}</span> unit types</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-44">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-grey-300" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search"
              className="w-full rounded-lg border border-grey-100 bg-card py-1.5 pl-8 pr-3 text-sm font-body text-grey-900 outline-none focus:border-primary"
            />
          </div>
          <Button size="sm" variant="outline" onClick={() => setBulkOpen(true)} disabled={items.length === 0}>
            <ListPlus className="h-4 w-4" />
            Add Multiple
          </Button>
          <Button size="sm" variant="outline" onClick={() => setBulkRemoveOpen(true)} disabled={items.length === 0}>
            <ListMinus className="h-4 w-4" />
            Remove Multiple
          </Button>
          <Button size="sm" onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Unit Type
          </Button>
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={PackageSearch}
          message="No unit types yet."
          cta={{ label: "Add Unit Type", onClick: () => setAddOpen(true) }}
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-grey-100">
          <table className="w-full text-left">
            <thead className="bg-[var(--table-head)]">
              <tr>
                <th className="whitespace-nowrap px-3 py-2.5 text-xs font-body font-semibold text-grey-900">Sr No</th>
                <th className="whitespace-nowrap px-3 py-2.5 text-xs font-body font-semibold text-grey-900">{header("name", "Name")}</th>
                <th className="whitespace-nowrap px-3 py-2.5 text-xs font-body font-semibold text-grey-900">{header("shortCode", "Short Code")}</th>
                <th className="whitespace-nowrap px-3 py-2.5 text-xs font-body font-semibold text-grey-900">{header("category", "Category")}</th>
                <th className="whitespace-nowrap px-3 py-2.5 text-xs font-body font-semibold text-grey-900">{header("cabinet", "Cabinet Type")}</th>
                <th className="w-px whitespace-nowrap px-2 py-2.5 text-xs font-body font-semibold text-grey-900">{header("components", "Comp.")}</th>
                <th className="w-px whitespace-nowrap px-2 py-2.5 text-xs font-body font-semibold text-grey-900">{header("externalFinish", "Ext. Finish")}</th>
                <th className="w-px whitespace-nowrap px-2 py-2.5 text-xs font-body font-semibold text-grey-900">{header("hardware", "Hardware")}</th>
                <th className="w-px whitespace-nowrap px-2 py-2.5 text-xs font-body font-semibold text-grey-900">{header("otherPanel", "Panel")}</th>
                <th className="whitespace-nowrap px-3 py-2.5 text-xs font-body font-semibold text-grey-900">{header("status", "Status")}</th>
                <th className="px-3 py-2.5 text-right text-xs font-body font-semibold text-grey-900">Actions</th>
              </tr>
            </thead>
            <tbody>
              {paged.map((i, idx) => (
                <tr key={i.id} data-row-id={i.id} className={cn("border-t border-grey-100", editedRowClass(i.id))}>
                  <td className="whitespace-nowrap px-3 py-3 text-[13px] font-number text-grey-500">{String(page * pageSize + idx + 1).padStart(3, "0")}<EditedTag id={i.id} /></td>
                  <td className="max-w-xs px-3 py-3 text-[13px] font-body font-medium text-grey-900"><div className="line-clamp-2"><Nums>{i.name}</Nums></div></td>
                  <td className="whitespace-nowrap px-3 py-3 text-[13px] font-body text-grey-700"><Nums>{i.shortCode}</Nums></td>
                  <td className="whitespace-nowrap px-3 py-3 text-[13px] font-body text-grey-700"><Nums>{categoryLabel(i)}</Nums></td>
                  <td className="whitespace-nowrap px-3 py-3 text-[13px] font-body text-grey-700"><Nums>{cabinetTypeLabel(i.cabinetTypeLinks)}</Nums></td>
                  <td className="whitespace-nowrap px-2 py-3 text-[13px] font-number text-grey-700">{compCount(i)}</td>
                  <td className="whitespace-nowrap px-2 py-3 text-[13px] font-number text-grey-700">{i.externalFinishes.length}</td>
                  <td className="whitespace-nowrap px-2 py-3 text-[13px] font-number text-grey-700">{i.hardware.length}</td>
                  <td className="whitespace-nowrap px-2 py-3 text-[13px] font-number text-grey-700">{i.otherPanels.length}</td>
                  <td className="whitespace-nowrap px-3 py-3">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-body font-medium",
                        i.active ? "bg-success-transparent text-success" : "bg-grey-transparent text-grey-500"
                      )}
                    >
                      {i.active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center justify-end gap-1">
                      {canEdit && (
                        <Tooltip>
                          <TooltipTrigger
                            aria-label="Edit"
                            onClick={() => setEditTarget(i)}
                            className="rounded-md p-1.5 text-grey-400 transition-colors hover:bg-light-600 hover:text-primary"
                          >
                            <Pencil className="h-4 w-4" />
                          </TooltipTrigger>
                          <TooltipContent>Edit</TooltipContent>
                        </Tooltip>
                      )}
                      {canEdit && (
                        <Tooltip>
                          <TooltipTrigger
                            aria-label="Copy"
                            onClick={() => handleDuplicate(i)}
                            className="rounded-md p-1.5 text-grey-400 transition-colors hover:bg-light-600 hover:text-primary"
                          >
                            <Copy className="h-4 w-4" />
                          </TooltipTrigger>
                          <TooltipContent>Duplicate</TooltipContent>
                        </Tooltip>
                      )}
                      {canDelete && (
                        <Tooltip>
                          <TooltipTrigger
                            aria-label="Delete"
                            onClick={() => setDeleteTarget(i)}
                            className="rounded-md p-1.5 text-grey-400 transition-colors hover:bg-light-600 hover:text-error"
                          >
                            <Trash2 className="h-4 w-4" />
                          </TooltipTrigger>
                          <TooltipContent>Delete</TooltipContent>
                        </Tooltip>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <TablePagination page={page} pageCount={pageCount} onPageChange={setPage} totalItems={totalItems} pageSize={pageSize} />

      <UnitTypeBulkAddDialog open={bulkOpen} onOpenChange={setBulkOpen} />
      <UnitTypeBulkRemoveDialog open={bulkRemoveOpen} onOpenChange={setBulkRemoveOpen} />
      <UnitTypeFormDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        srNo={items.length + 1}
        onSubmit={(values) => unitTypeStore.createUnitType(values)}
      />

      {editTarget && (
        <UnitTypeFormDialog
          open={!!editTarget}
          onOpenChange={(open) => !open && setEditTarget(null)}
          item={editTarget}
          srNo={sorted.findIndex((i) => i.id === editTarget.id) + 1 || undefined}
          onSubmit={(values) => unitTypeStore.updateUnitType(editTarget.id, values)}
        />
      )}

      <DeleteCabinetTypeDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={deleteTarget?.name ?? null}
        entityLabel="unit type"
        onConfirm={handleDelete}
        usedIn={deleteUsedIn}
      />
    </div>
  );
}

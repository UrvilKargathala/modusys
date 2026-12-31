"use client";

import { useMemo, useState } from "react";
import { useTableColumnOrder } from "@/components/shared/use-column-order";
import { cn } from "@/lib/utils";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  flexRender,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { Search, Eye, Pencil, Trash2, Plus, Building2, AlertTriangle, ArrowUp, ArrowDown, ArrowUpDown } from "lucide-react";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { GlassButton } from "@/components/liquid-glass/glass-button";
import { useYearScope } from "@/lib/store/years-store";
import { CarryForwardDialog } from "@/components/templates/carry-forward-dialog";
import { Button } from "@/components/ui/button";
import { CalendarRange } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { ArchitectFormDialog } from "@/components/architects/architect-form-dialog";
import { ArchitectsCsvPanel } from "@/components/architects/architects-csv-panel";
import { DeleteArchitectDialog } from "@/components/architects/delete-architect-dialog";
import { useArchitects, architectsStore } from "@/lib/store/architects-store";
import { architectPanelStore } from "@/lib/store/architect-panel-store";
import { toastStore } from "@/lib/store/toast-store";
import { getCurrentUser, CURRENT_USER_ID } from "@/lib/auth/session";
import { fullName, partnerFullName, type Architect } from "@shared/models/architect";
import { TablePagination, usePagination } from "@/components/shared/table-pagination";
import { editedRowClass, useRecentEdits } from "@/lib/store/recent-edits";
import { EditedTag } from "@/components/shared/edited-tag";

function NameCell({ architect, isDuplicate }: { architect: Architect; isDuplicate: boolean }) {
  return (
    <span className="flex items-center gap-1.5 font-body text-xs text-grey-900">
      {fullName(architect)}
      {isDuplicate && (
        <Tooltip>
          <TooltipTrigger className="flex items-center">
            <AlertTriangle className="h-3.5 w-3.5 text-warning-900" />
          </TooltipTrigger>
          <TooltipContent>Possible duplicate entry</TooltipContent>
        </Tooltip>
      )}
    </span>
  );
}

export function ArchitectsTable() {
  const currentUser = getCurrentUser();
  const canEdit = currentUser.role === "super-admin" || currentUser.role === "admin";
  const canDelete = currentUser.role === "super-admin";

  const allArchitects = useArchitects();
  const scope = useYearScope();
  const architects = useMemo(() => allArchitects.filter((a) => scope.architectIn(a.id)), [allArchitects, scope]);
  const [carryOpen, setCarryOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [sorting, setSorting] = useState<SortingState>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Architect | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Architect | null>(null);

  const duplicateNames = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of allArchitects) {
      const key = fullName(a).toLowerCase();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return new Set([...counts.entries()].filter(([, count]) => count > 1).map(([name]) => name));
  }, [allArchitects]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return architects.filter(
      (a) =>
        fullName(a).toLowerCase().includes(q) ||
        a.company.toLowerCase().includes(q) ||
        a.partners.some((p) => partnerFullName(p).toLowerCase().includes(q))
    );
  }, [architects, search]);

  const columns = useMemo<ColumnDef<Architect>[]>(
    () => [
      {
        id: "name",
        accessorFn: (a) => fullName(a),
        header: "Name",
        cell: ({ row }) => (
          <NameCell architect={row.original} isDuplicate={duplicateNames.has(fullName(row.original).toLowerCase())} />
        ),
      },
      { accessorKey: "company", header: "Company", cell: ({ row }) => <span className="text-xs">{row.original.company}</span> },
      {
        id: "mobile",
        accessorFn: (a) => a.mobile,
        header: "Mobile",
        cell: ({ row }) => <span className="font-number text-xs">{row.original.mobile || "—"}</span>,
      },
      {
        id: "actions",
        header: "Action",
        cell: ({ row }) => {
          const architect = row.original;
          return (
            <div className="flex items-center justify-end gap-1">
              <Tooltip>
                <TooltipTrigger
                  aria-label="View"
                  onClick={() => architectPanelStore.open(architect.id)}
                  className="rounded-md p-1 text-grey-400 transition-colors hover:bg-light-600 hover:text-primary"
                >
                  <Eye className="h-4 w-4" />
                </TooltipTrigger>
                <TooltipContent>View</TooltipContent>
              </Tooltip>

              {canEdit && (
                <Tooltip>
                  <TooltipTrigger
                    aria-label="Edit"
                    onClick={() => setEditTarget(architect)}
                    className="rounded-md p-1 text-grey-400 transition-colors hover:bg-light-600 hover:text-primary"
                  >
                    <Pencil className="h-4 w-4" />
                  </TooltipTrigger>
                  <TooltipContent>Edit</TooltipContent>
                </Tooltip>
              )}

              {canDelete && (
                <Tooltip>
                  <TooltipTrigger
                    aria-label="Delete"
                    onClick={() => setDeleteTarget(architect)}
                    className="rounded-md p-1 text-grey-400 transition-colors hover:bg-light-600 hover:text-error"
                  >
                    <Trash2 className="h-4 w-4" />
                  </TooltipTrigger>
                  <TooltipContent>Delete</TooltipContent>
                </Tooltip>
              )}
            </div>
          );
        },
      },
    ],
    [canEdit, canDelete, duplicateNames]
  );

  const colOrder = useTableColumnOrder("architect-columns", columns.map((c) => c.id ?? (c as { accessorKey?: string }).accessorKey ?? ""));
  const table = useReactTable({
    data: filtered,
    columns,
    state: { sorting, columnOrder: colOrder.columnOrder },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const allRows = table.getRowModel().rows;
  const { page, setPage, pageCount, paged: pagedRows, totalItems, pageSize } = usePagination(allRows);
  useRecentEdits();

  const handleDelete = () => {
    if (!deleteTarget) return;
    const deleted = deleteTarget;
    architectsStore.deleteArchitect(deleted.id);
    setDeleteTarget(null);
    toastStore.show(`${fullName(deleted)} deleted`, "success", {
      durationMs: 10000,
      action: { label: "Undo", onClick: () => architectsStore.restoreArchitect(deleted.id) },
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-grey-300" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search architects..."
            className="w-full rounded-lg border border-grey-100 bg-card py-2 pl-9 pr-3 text-sm font-body text-grey-900 outline-none focus:border-primary"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ArchitectsCsvPanel />
          {canEdit && allArchitects.length > architects.length && (
            <Button type="button" variant="outline" size="sm" onClick={() => setCarryOpen(true)}>
              <CalendarRange className="h-4 w-4" />
              Add from previous year
            </Button>
          )}
          <GlassButton material="tinted" size="sm" onClick={() => setAddOpen(true)} className="bg-primary font-body font-semibold text-white">
            <Plus className="h-4 w-4" />
            Add Architect
          </GlassButton>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={Building2} message={allArchitects.length > architects.length && !search ? `No architects in ${scope.year} yet. Add one, or bring architects in from a previous year.` : "No architects yet. Add one to get started."} cta={{ label: "Add Architect", onClick: () => setAddOpen(true) }} />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-grey-100">
          <table className="w-full text-left">
            <thead className="bg-[var(--table-head)]">
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id}>
                  {headerGroup.headers.map((header) => {
                    const canSort = header.column.getCanSort();
                    const sorted = header.column.getIsSorted();
                    const rendered = flexRender(header.column.columnDef.header, header.getContext());
                    return (
                      <th
                        key={header.id}
                        {...colOrder.thProps(header.column.id)}
                        className={cn("whitespace-nowrap px-2 py-1.5 text-xs font-body font-semibold text-grey-900", colOrder.thClass(header.column.id))}
                      >
                        {canSort ? (
                          <button
                            type="button"
                            onClick={header.column.getToggleSortingHandler()}
                            className="flex items-center gap-1 whitespace-nowrap font-semibold text-grey-900 hover:text-grey-700"
                          >
                            {rendered}
                            {sorted === "asc" ? (
                              <ArrowUp className="h-3.5 w-3.5 text-primary" />
                            ) : sorted === "desc" ? (
                              <ArrowDown className="h-3.5 w-3.5 text-primary" />
                            ) : (
                              <ArrowUpDown className="h-3.5 w-3.5 text-grey-300" />
                            )}
                          </button>
                        ) : (
                          rendered
                        )}
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody>
              {pagedRows.map((row) => (
                <tr key={row.id} data-row-id={row.original.id} className={cn("border-t border-grey-100", editedRowClass(row.original.id))}>
                  {row.getVisibleCells().map((cell, ci) => (
                    <td key={cell.id} className="px-2 py-1">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      {ci === 0 && <EditedTag id={row.original.id} />}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <TablePagination page={page} pageCount={pageCount} onPageChange={setPage} totalItems={totalItems} pageSize={pageSize} />

      <ArchitectFormDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        onSubmit={(values) => {
          architectsStore.createArchitect({ ...values, createdById: CURRENT_USER_ID });
          toastStore.show(`${values.firstName} ${values.lastName} added`, "success");
        }}
      />

      {editTarget && (
        <ArchitectFormDialog
          open={!!editTarget}
          onOpenChange={(open) => !open && setEditTarget(null)}
          architect={editTarget}
          onSubmit={(values) => {
            architectsStore.updateArchitect(editTarget.id, values);
            toastStore.show("Architect updated", "success");
          }}
        />
      )}

      <CarryForwardDialog open={carryOpen} onOpenChange={setCarryOpen} year={scope.year} show="architects" />

      <DeleteArchitectDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        architect={deleteTarget}
        onConfirm={handleDelete}
      />
    </div>
  );
}

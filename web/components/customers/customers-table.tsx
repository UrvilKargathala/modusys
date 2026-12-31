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
import { Search, Eye, Pencil, Trash2, ArrowUp, ArrowDown, ArrowUpDown } from "lucide-react";
import { Nums } from "@/components/shared/nums";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { GlassButton } from "@/components/liquid-glass/glass-button";
import { EmptyState } from "@/components/shared/empty-state";
import { CustomerFormDialog } from "@/components/customers/customer-form-dialog";
import { CustomersCsvPanel } from "@/components/customers/customers-csv-panel";
import { DeleteCustomerDialog } from "@/components/customers/delete-customer-dialog";
import { useCustomers, customersStore } from "@/lib/store/customers-store";
import { profileOverridesStore, useProfileOverride } from "@/lib/store/customer-profile-overrides-store";
import { customerPanelStore } from "@/lib/store/customer-panel-store";
import { toastStore } from "@/lib/store/toast-store";
import { getCurrentUser, CURRENT_USER_ID } from "@/lib/auth/session";
import { findStage, stageColorTokens } from "@shared/constants/pipelineStages";
import type { Customer } from "@shared/models/customer";
import { Plus, Users } from "lucide-react";
import { useYearScope } from "@/lib/store/years-store";
import { CarryForwardDialog } from "@/components/templates/carry-forward-dialog";
import { Button } from "@/components/ui/button";
import { CalendarRange } from "lucide-react";
import { TablePagination, usePagination } from "@/components/shared/table-pagination";
import { editedRowClass, useRecentEdits } from "@/lib/store/recent-edits";
import { EditedTag } from "@/components/shared/edited-tag";

function StageBadge({ stage }: { stage: Customer["stage"] }) {
  const meta = findStage(stage);
  if (!meta) return null;
  const colors = stageColorTokens[meta.color];
  return (
    <span
      className="inline-flex w-fit items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-body font-semibold"
      style={{ backgroundColor: colors.light, color: colors.solid }}
    >
      {meta.label}
    </span>
  );
}

function NameCell({ customer }: { customer: Customer }) {
  return <span className="whitespace-nowrap font-body text-xs text-grey-900">{customer.name}</span>;
}

export function CustomersTable() {
  const currentUser = getCurrentUser();
  const canEdit = currentUser.role === "super-admin" || currentUser.role === "admin";
  const canDelete = currentUser.role === "super-admin";

  const allCustomers = useCustomers();
  const scope = useYearScope();
  const customers = useMemo(() => allCustomers.filter((c) => scope.customerIn(c.id)), [allCustomers, scope]);
  const [carryOpen, setCarryOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [sorting, setSorting] = useState<SortingState>([{ id: "name", desc: false }]);
  const [addOpen, setAddOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Customer | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null);
  const editOverride = useProfileOverride(editTarget?.id ?? "");

  const filtered = useMemo(
    () => customers.filter((c) => c.name.toLowerCase().includes(search.toLowerCase())),
    [customers, search]
  );

  const columns = useMemo<ColumnDef<Customer>[]>(
    () => [
      {
        id: "code",
        header: "Customer Code",
        accessorFn: (c) => c.srNo ?? 0,
        cell: ({ row }) => {
          const c = row.original;
          return <span className="whitespace-nowrap font-number text-xs text-grey-700">{c.srNo ? `${String(c.srNo).padStart(4, "0")}${c.customerCode ? `-${c.customerCode}` : ""}` : "—"}</span>;
        },
      },
      { accessorKey: "prefix", header: "Prefix", cell: ({ row }) => <span className="text-xs text-grey-700">{row.original.prefix}</span> },
      { accessorKey: "name", header: "Name", cell: ({ row }) => <NameCell customer={row.original} /> },
      { accessorKey: "address", header: "Address", cell: ({ row }) => <span className="text-xs"><Nums>{row.original.address}</Nums></span> },
      {
        accessorKey: "stage",
        header: "Stage",
        cell: ({ row }) => <StageBadge stage={row.original.stage} />,
      },
      {
        id: "actions",
        header: "Action",
        cell: ({ row }) => {
          const customer = row.original;
          return (
            <div className="flex items-center justify-end gap-1">
              <Tooltip>
                <TooltipTrigger
                  aria-label="View"
                  onClick={() => customerPanelStore.open(customer.id, { showActivity: false })}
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
                    onClick={() => setEditTarget(customer)}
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
                    onClick={() => setDeleteTarget(customer)}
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
    [canEdit, canDelete]
  );

  const colOrder = useTableColumnOrder("customer-columns", columns.map((c) => c.id ?? (c as { accessorKey?: string }).accessorKey ?? ""));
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
    customersStore.deleteCustomer(deleted.id);
    setDeleteTarget(null);
    toastStore.show(`${deleted.name} deleted`, "success", {
      durationMs: 10000,
      action: { label: "Undo", onClick: () => customersStore.restoreCustomer(deleted.id) },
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
            placeholder="Search customers"
            className="w-full rounded-lg border border-grey-100 bg-card py-2 pl-9 pr-3 text-sm font-body text-grey-900 outline-none focus:border-primary"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <CustomersCsvPanel />
          {canEdit && allCustomers.length > customers.length && (
            <Button type="button" variant="outline" size="sm" onClick={() => setCarryOpen(true)}>
              <CalendarRange className="h-4 w-4" />
              Add from previous year
            </Button>
          )}
          <GlassButton material="tinted" size="sm" onClick={() => setAddOpen(true)} className="bg-primary font-body font-semibold text-white">
            <Plus className="h-4 w-4" />
            Add Customer
          </GlassButton>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={Users} message={allCustomers.length > customers.length && !search ? `No customers in ${scope.year} yet. Add one, or bring customers in from a previous year.` : "No customers yet. Add one to get started."} cta={{ label: "Add Customer", onClick: () => setAddOpen(true) }} />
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

      <CustomerFormDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        onSubmit={async (values) => {
          await customersStore.createCustomer({
            prefix: values.prefix,
            firstName: values.firstName,
            lastName: values.lastName,
            customerCode: values.customerCode,
            mobile: values.mobile,
            email: values.email,
            gst: values.gst,
            address: values.address,
            city: values.city,
            state: values.state,
            postcode: values.postcode,
            birthdayMonth: values.birthdayMonth,
            birthdayDay: values.birthdayDay,
            birthdayYear: values.birthdayYear,
            architectId: values.architectId,
            createdById: CURRENT_USER_ID,
          });
          toastStore.show(`${values.firstName} ${values.lastName} added`, "success");
        }}
      />

      {editTarget && (
        <CustomerFormDialog
          open={!!editTarget}
          onOpenChange={(open) => !open && setEditTarget(null)}
          customer={editTarget}
          override={editOverride}
          onSubmit={(values) => {
            customersStore.updateCustomer(editTarget.id, {
              prefix: values.prefix,
              firstName: values.firstName,
              lastName: values.lastName,
              customerCode: values.customerCode,
              mobile: values.mobile,
              email: values.email,
              gst: values.gst,
              address: values.address,
              city: values.city,
              state: values.state,
              postcode: values.postcode,
              birthdayMonth: values.birthdayMonth,
              birthdayDay: values.birthdayDay,
              birthdayYear: values.birthdayYear,
              architectId: values.architectId,
            });
            profileOverridesStore.setFields(editTarget.id, {
              updatedAt: new Date().toISOString(),
              updatedById: CURRENT_USER_ID,
            });
            toastStore.show("Customer updated", "success");
          }}
        />
      )}

      <CarryForwardDialog open={carryOpen} onOpenChange={setCarryOpen} year={scope.year} show="customers" />

      <DeleteCustomerDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        customer={deleteTarget}
        onConfirm={handleDelete}
      />
    </div>
  );
}

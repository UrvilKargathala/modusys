"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, CircleCheckBig, ClipboardList, Hammer, Paperclip, Plus, Search, Wrench } from "lucide-react";
import { TabKpis } from "@/components/crm/tab-kpis";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { SelectField } from "@/components/shared/select-field";
import { TablePagination, usePagination } from "@/components/shared/table-pagination";
import { ServiceFormDialog } from "@/components/crm/services/service-form-dialog";
import { ServicePanel } from "@/components/crm/services/service-panel";
import { ServiceStatusBadge } from "@/components/crm/services/service-status-badge";
import { dmy } from "@/components/crm/services/service-date";
import { useCustomers } from "@/lib/store/customers-store";
import { servicesStore, useServices, type Service } from "@/lib/store/services-store";
import { useOrgUsers } from "@/lib/store/users-store";
import { serviceStatuses } from "@shared/services";

const POLL_MS = 60_000;

function FileCount({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <span className="inline-flex items-center gap-1 text-xs font-number text-grey-500">
      <Paperclip className="h-3.5 w-3.5" />
      {count}
      <span className="sr-only">{count === 1 ? "file" : "files"}</span>
    </span>
  );
}

export function ServicesTab() {
  const { items, status: load } = useServices();
  const customers = useCustomers();
  const users = useOrgUsers();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const openId = searchParams.get("service");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [form, setForm] = useState<"new" | Service | null>(null);

  useEffect(() => {
    void servicesStore.refetch();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void servicesStore.refetch();
    }, POLL_MS);
    return () => clearInterval(t);
  }, [openId]);

  const customerOf = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);
  const userNames = useMemo(() => new Map(users.map((u) => [u.id, u.name])), [users]);
  const nameOf = (id: string | null) => (id ? userNames.get(id) ?? "Unknown" : "Not set");

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items
      .map((s) => ({ ...s, customerName: (s.customerId && customerOf.get(s.customerId)?.name) || s.customerName }))
      .filter(
        (s) =>
          (status === "all" || s.status === status) &&
          (!q || `${s.customerName} ${s.phone} ${s.work} ${(s.assigneeId && userNames.get(s.assigneeId)) ?? ""}`.toLowerCase().includes(q))
      );
  }, [items, customerOf, userNames, query, status]);

  const { page, setPage, pageCount, paged, totalItems, pageSize } = usePagination(rows);

  const show = (id: string | null) => {
    const params = new URLSearchParams(searchParams);
    if (id) params.set("service", id);
    else params.delete("service");
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const opened = openId ? items.find((s) => s.id === openId) : undefined;
  const card = (key: string) => ({
    value: items.length > 0 || load === "ready" ? items.filter((s) => key === "all" || s.status === key).length : null,
    active: status === key,
    onClick: () => {
      setStatus(status === key ? "all" : key);
      setPage(0);
    },
  });

  return (
    <div className="flex flex-col gap-4">
      <TabKpis
        label="Service numbers"
        items={[
          { label: "All services", icon: ClipboardList, accent: "primary", ...card("all") },
          { label: "Open", icon: Wrench, accent: "info", ...card("open") },
          { label: "In progress", icon: Hammer, accent: "orange", ...card("in-progress") },
          { label: "Done", icon: CircleCheckBig, accent: "success", ...card("done") },
        ]}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col">
          <span className="font-heading text-base font-semibold text-grey-900">Services</span>
          <span className="text-xs font-body text-grey-500">
            Work after installation, such as repairs and complaints.
          </span>
        </div>
        <Button size="sm" onClick={() => setForm("new")}>
          <Plus className="h-4 w-4" />
          Add Service
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-grey-400" />
          <Input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
            placeholder="Search customer, phone or work"
            aria-label="Search services"
            className="pl-8"
          />
        </div>
        <SelectField
          aria-label="Filter by status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(0);
          }}
          className="w-44 rounded-lg border border-grey-100 bg-card px-3 py-1.5 text-sm font-body text-grey-900 outline-none focus:border-primary"
        >
          <option value="all">All statuses</option>
          {serviceStatuses.map((s) => (
            <option key={s.key} value={s.key}>{s.label}</option>
          ))}
        </SelectField>
      </div>

      {load === "loading" ? (
        <div className="flex flex-col gap-2" aria-label="Loading services">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : load === "error" ? (
        <div className="flex flex-col items-center gap-3">
          <EmptyState icon={AlertTriangle} message="Could not load services." />
          <Button size="sm" variant="outline" onClick={() => void servicesStore.refetch()}>Try again</Button>
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Wrench}
          message={items.length === 0 ? "No services yet. Press Add Service to add the first one." : "No services match. Try another search or status."}
        />
      ) : (
        <>
          <ul className="flex flex-col gap-2 md:hidden">
            {paged.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => show(s.id)}
                  className="flex w-full flex-col gap-2 rounded-xl border border-grey-100 bg-card p-3 text-left"
                >
                  <span className="flex w-full items-start justify-between gap-2">
                    <span className="min-w-0 break-words text-sm font-body font-medium text-grey-900">{s.customerName}</span>
                    <ServiceStatusBadge status={s.status} />
                  </span>
                  <span className="line-clamp-2 text-sm font-body text-grey-700">{s.work}</span>
                  <span className="flex w-full items-center gap-3 text-xs font-body text-grey-500">
                    <span className="font-number">{dmy(s.date) || "No date"}</span>
                    <span className="min-w-0 flex-1 truncate">{nameOf(s.assigneeId)}</span>
                    <FileCount count={s.files.length} />
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <div className="hidden overflow-x-auto rounded-xl border border-grey-100 bg-card md:block">
            <table className="w-full text-left text-sm font-body">
              <thead className="bg-light-600 text-xs text-grey-500">
                <tr>
                  {["Date", "Customer", "Work", "Assigned to", "Status", "Files"].map((h) => (
                    <th key={h} className="whitespace-nowrap px-3 py-2 font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {paged.map((s) => (
                  <tr key={s.id} onClick={() => show(s.id)} className="cursor-pointer border-t border-grey-100 align-top hover:bg-light-600">
                    <td className="whitespace-nowrap px-3 py-2.5 font-number text-grey-600">{dmy(s.date) || "—"}</td>
                    <td className="px-3 py-2.5">
                      <button type="button" className="block text-left font-medium text-grey-900 hover:text-primary">{s.customerName}</button>
                      {s.phone && <span className="block whitespace-nowrap font-number text-xs text-grey-500">{s.phone}</span>}
                    </td>
                    <td className="px-3 py-2.5 text-grey-700"><span className="line-clamp-2">{s.work}</span></td>
                    <td className="px-3 py-2.5 text-grey-700">{nameOf(s.assigneeId)}</td>
                    <td className="px-3 py-2.5"><ServiceStatusBadge status={s.status} /></td>
                    <td className="px-3 py-2.5"><FileCount count={s.files.length} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <TablePagination page={page} pageCount={pageCount} onPageChange={setPage} totalItems={totalItems} pageSize={pageSize} />
        </>
      )}

      {opened && form === null && (
        <ServicePanel
          key={opened.id}
          service={opened}
          customerName={(opened.customerId && customerOf.get(opened.customerId)?.name) || opened.customerName}
          customerOpens={!!opened.customerId && customerOf.has(opened.customerId)}
          nameOf={nameOf}
          onEdit={() => setForm(opened)}
          onClose={() => show(null)}
        />
      )}
      {form !== null && <ServiceFormDialog service={form === "new" ? undefined : form} onClose={() => setForm(null)} />}
    </div>
  );
}

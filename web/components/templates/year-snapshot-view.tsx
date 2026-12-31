"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, Loader2, Lock, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { TablePagination, usePagination } from "@/components/shared/table-pagination";
import { useCurrentUser } from "@/lib/auth/session";
import { toastStore } from "@/lib/store/toast-store";
import { yearsStore } from "@/lib/store/years-store";
import { toCsv } from "@/lib/csv";
import { snapshotTables, type SnapshotTab, type SnapshotTable, type TemplateSnapshotData } from "@shared/template-snapshot";
import { cn } from "@/lib/utils";

type Loaded = { year: number; takenAt: string | null; data: TemplateSnapshotData | null };
type State = { year: number; status: "loading" } | { year: number; status: "error" } | ({ status: "ready" } & Loaded);

const dayOf = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" });

function download(name: string, table: SnapshotTable) {
  const url = URL.createObjectURL(new Blob([`\uFEFF${toCsv([table.columns, ...table.rows])}`], { type: "text/csv;charset=utf-8;" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export function YearSnapshotView({ year, tab }: { year: number; tab: SnapshotTab }) {
  const user = useCurrentUser();
  const [state, setState] = useState<State>({ year, status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let live = true;
    fetch(`/api/years/${year}/templates`, { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<Loaded>) : null))
      .catch(() => null)
      .then((body) => {
        if (live) setState(body ? { status: "ready", ...body } : { year, status: "error" });
      });
    return () => {
      live = false;
    };
  }, [year, attempt]);

  const current: State = state.year === year ? state : { year, status: "loading" };

  const save = async () => {
    setSaving(true);
    const res = await fetch(`/api/years/${year}/templates`, { method: "POST" }).catch(() => null);
    const body = res ? ((await res.json().catch(() => null)) as (Loaded & { error?: string }) | null) : null;
    setSaving(false);
    setConfirming(false);
    if (!res?.ok || !body) return toastStore.show(body?.error ?? "Could not save the templates. Try again.", "error");
    setState({ status: "ready", ...body });
    void yearsStore.refresh();
    toastStore.show(`Templates saved for ${year}`, "success");
  };

  if (current.status === "loading") {
    return (
      <div role="status" aria-label="Loading saved templates" className="flex flex-col gap-3">
        <Skeleton className="h-10 w-full rounded-xl" />
        <Skeleton className="h-40 w-full rounded-xl" />
      </div>
    );
  }
  if (current.status === "error") {
    return (
      <Card role="alert" className="flex flex-col items-start gap-3 p-4">
        <p className="text-sm font-body text-error">
          Could not load the saved templates for <span className="font-number">{year}</span>.
        </p>
        <Button type="button" variant="outline" size="sm" onClick={() => { setState({ year, status: "loading" }); setAttempt((n) => n + 1); }}>
          Try again
        </Button>
      </Card>
    );
  }
  if (!current.data || !current.takenAt) {
    return (
      <Card className="flex flex-col items-start gap-3 p-4">
        <h2 className="font-heading text-base font-semibold text-grey-900">
          No saved templates for <span className="font-number">{year}</span>
        </h2>
        <p className="max-w-2xl text-sm font-body text-grey-600">Templates are saved by themselves when a year ends. This year ended before that started, so there is no copy. Quotes and purchase orders from this year still keep their own prices.</p>
        {user.role === "super-admin" &&
          (confirming ? (
            <div role="alert" className="flex flex-col gap-2 rounded-lg border border-warning bg-warning-200 p-3">
              <p className="text-sm font-body text-grey-900">
                This saves the templates as they are today as the record for <span className="font-number">{year}</span>. It cannot be replaced later.
              </p>
              <div className="flex gap-2">
                <Button type="button" size="sm" disabled={saving} onClick={() => void save()}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Yes, save them
                </Button>
                <Button type="button" size="sm" variant="outline" disabled={saving} onClick={() => setConfirming(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <Button type="button" variant="outline" size="sm" onClick={() => setConfirming(true)}>
              Save today&apos;s templates as <span className="font-number">{year}</span>
            </Button>
          ))}
      </Card>
    );
  }
  return <Tables key={`${year}-${tab}`} year={year} takenAt={current.takenAt} tables={snapshotTables(current.data, tab)} />;
}

function Tables({ year, takenAt, tables }: { year: number; takenAt: string; tables: SnapshotTable[] }) {
  const [active, setActive] = useState(tables[0]?.key ?? "");
  const [search, setSearch] = useState("");
  const table = tables.find((t) => t.key === active) ?? tables[0];
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (table?.rows ?? []).filter((r) => !q || r.join(" ").toLowerCase().includes(q)).map((cells, i) => ({ id: `snapshot-row-${i}`, cells }));
  }, [table, search]);
  const { page, setPage, pageCount, paged, totalItems, pageSize } = usePagination(rows, 25, (r) => r.id);

  return (
    <div className="flex flex-col gap-3">
      <p role="status" className="flex items-center gap-2 rounded-lg border border-grey-100 bg-light-600 px-3 py-2 text-sm font-body text-grey-700">
        <Lock className="h-4 w-4 shrink-0" />
        <span>
          Templates for <span className="font-number font-semibold">{year}</span>, as saved on <span className="font-number">{dayOf(takenAt)}</span>. This copy is read-only.
        </span>
      </p>

      {!table ? (
        <p className="rounded-lg border border-grey-100 bg-card px-3 py-6 text-center text-sm font-body text-grey-500">Nothing was saved for this tab.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {tables.length > 1 && (
              <div role="tablist" aria-label="Saved lists" className="flex flex-wrap rounded-lg border border-grey-100 bg-card p-0.5">
                {tables.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    role="tab"
                    aria-selected={t.key === table.key}
                    onClick={() => {
                      setActive(t.key);
                      setSearch("");
                      setPage(0);
                    }}
                    className={cn("rounded-md px-3 py-1.5 text-xs font-body font-medium outline-none focus-visible:ring-2 focus-visible:ring-primary", t.key === table.key ? "bg-primary text-white" : "text-grey-600 hover:bg-light-600")}
                  >
                    {t.label} <span className="font-number">({t.rows.length})</span>
                  </button>
                ))}
              </div>
            )}
            <div className="relative min-w-48 flex-1 lg:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-grey-300" />
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
                aria-label={`Search ${table.label}`}
                placeholder={`Search ${table.label.toLowerCase()}`}
                className="w-full rounded-lg border border-grey-100 bg-card py-2 pl-9 pr-3 text-sm font-body text-grey-900 outline-none focus:border-primary"
              />
            </div>
            <Button type="button" variant="outline" size="sm" className="ml-auto" disabled={table.rows.length === 0} onClick={() => download(`modusys-${year}-${table.key}.csv`, table)}>
              <Download className="h-4 w-4" />
              Export
            </Button>
          </div>

          {rows.length === 0 ? (
            <p className="rounded-lg border border-grey-100 bg-card px-3 py-6 text-center text-sm font-body text-grey-500">{table.rows.length === 0 ? `No ${table.label.toLowerCase()} were saved.` : "No matches."}</p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-grey-100">
              <table className="w-full text-left text-sm font-body">
                <thead className="bg-light-600 text-xs text-grey-500">
                  <tr>
                    {table.columns.map((c, i) => (
                      <th key={c} scope="col" className={cn("whitespace-nowrap px-3 py-2 font-medium", table.numeric.includes(i) && "text-right")}>
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-grey-100 bg-card">
                  {paged.map((r) => (
                    <tr key={r.id}>
                      {r.cells.map((cell, i) => (
                        <td key={i} className={cn("px-3 py-2 text-grey-900", table.numeric.includes(i) && "text-right font-number")}>
                          {cell || <span className="text-grey-300">—</span>}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <TablePagination page={page} pageCount={pageCount} onPageChange={setPage} totalItems={totalItems} pageSize={pageSize} />
        </>
      )}
    </div>
  );
}

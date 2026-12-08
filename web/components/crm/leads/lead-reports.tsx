"use client";

import { useEffect, useState } from "react";
import { BarChart3, Download, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { toCsv, type ReportTable } from "@shared/leads-reports";
import { fetchLeadReports } from "@/lib/store/leads-store";

// L7 Reports (docs/LEADS_PLAN.md): three tables from the lead history, IST,
// each with its own CSV download. Counts start on the Leads go-live day.
const FILES = ["leads-by-source-weekly", "studio-visits-monthly", "leads-funnel-monthly"];

function download(t: ReportTable, name: string) {
  const blob = new Blob(["﻿" + toCsv(t)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function Table({ t, file }: { t: ReportTable; file: string }) {
  return (
    <section className="flex flex-col gap-2 rounded-lg border border-grey-100 bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-heading font-semibold text-grey-900">{t.title}</h3>
        <Button variant="outline" size="sm" disabled={!t.rows.length} onClick={() => download(t, file)}>
          <Download className="h-4 w-4" />
          CSV
        </Button>
      </div>
      {t.rows.length === 0 ? (
        <EmptyState icon={BarChart3} message="Nothing yet." />
      ) : (
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full text-sm font-body">
            <thead>
              <tr className="border-b border-grey-100 text-left text-xs text-grey-500">
                {t.columns.map((c, i) => (
                  <th key={c} className={cn("whitespace-nowrap px-2 py-2 font-medium", i > 0 && typeof t.rows[0][i] === "number" && "text-right")}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {t.rows.map((r, ri) => {
                const total = r[0] === "Total" || r[1] === "All sources";
                return (
                  <tr key={ri} className={cn("border-b border-grey-100 last:border-0", total && "bg-light-600 font-semibold")}>
                    {r.map((v, i) => (
                      <td key={i} className={cn("whitespace-nowrap px-2 py-1.5 text-grey-800", typeof v === "number" && "text-right font-number", v === 0 && "text-grey-300")}>{v}</td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function LeadReports() {
  const [tables, setTables] = useState<ReportTable[] | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      setTables(await fetchLeadReports());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load reports");
    }
    setLoading(false);
  };
  useEffect(() => void load(), []);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <p className="text-xs font-body text-grey-500">India time. Counts start on the day Leads went live; weeks run Monday to Sunday.</p>
        <Button variant="ghost" size="icon-sm" aria-label="Refresh reports" className="ml-auto" onClick={load}>
          <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
        </Button>
      </div>
      {error && <p className="text-sm font-body text-error">{error}</p>}
      {tables?.map((t, i) => <Table key={t.title} t={t} file={FILES[i]} />)}
    </div>
  );
}

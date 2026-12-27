"use client";

import { useEffect, useMemo, useState } from "react";
import { DndContext, DragOverlay, useDroppable, type DragEndEvent } from "@dnd-kit/core";
import { useBoardSensors } from "@/components/shared/use-board-sensors";
import Link from "next/link";
import { ArrowRight, Clock, Contact, Inbox, IndianRupee, Plus, RefreshCw, Search } from "lucide-react";
import { TabKpis } from "@/components/crm/tab-kpis";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { SelectField } from "@/components/shared/select-field";
import { FIRST_TICKET_STAGE, findStage, isLeadStage, leadStages, stageColorTokens } from "@shared/constants/pipelineStages";
import type { Customer } from "@shared/models/customer";
import { leadSources, leadStatuses, leadStatusLabel, type LeadStatus } from "@shared/constants/leads";
import { leadPanelStore, leadsStore, useLeads, type Lead } from "@/lib/store/leads-store";
import { useOrgUsers } from "@/lib/store/users-store";
import { useCurrentUser } from "@/lib/auth/session";
import { toastStore } from "@/lib/store/toast-store";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { customersStore, useCustomers } from "@/lib/store/customers-store";
import { customerMessagesStore } from "@/lib/store/customer-messages-store";
import { customerPanelStore } from "@/lib/store/customer-panel-store";
import { KanbanColumn } from "@/components/crm/pipeline/kanban-column";
import { LeadCard } from "@/components/crm/leads/lead-card";
import { LeadPanel } from "@/components/crm/leads/lead-panel";
import { isStale } from "@/components/crm/leads/lead-format";
import { LeadReports } from "@/components/crm/leads/lead-reports";
import { LeadApiKeys } from "@/components/crm/leads/lead-api-keys";

const POLL_MS = 60_000;
type Flag = "all" | "new" | "mine" | "returned" | "no-phone" | "stale" | "advance-paid";

function Column({
  status,
  items,
  ownerName,
}: {
  status: (typeof leadStatuses)[number];
  items: Lead[];
  ownerName: (id: string | null) => string | undefined;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status.key });
  const colors = stageColorTokens[status.color];
  return (
    <div className="flex w-72 shrink-0 flex-col gap-3 rounded-lg border border-grey-100 bg-light-600 p-3 max-h-[calc(100dvh-260px)]">
      <div className="-mx-3 -mt-3 flex shrink-0 items-center justify-between gap-2 bg-light-600 px-3 pt-3 pb-2">
        <span className="flex min-w-0 items-center gap-1.5 truncate text-sm font-body font-semibold text-grey-800">
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: colors.solid }} />
          {status.label}
        </span>
        <span className="rounded-full bg-card px-2 py-0.5 text-xs font-number font-medium text-grey-500">{items.length}</span>
      </div>
      <div
        ref={setNodeRef}
        className={cn(
          "flex flex-1 min-h-0 flex-col gap-2 overflow-y-auto scrollbar-hide rounded-md p-1 transition-colors",
          isOver && "bg-primary-transparent ring-2 ring-primary/40",
        )}
      >
        {items.length === 0 ? (
          <EmptyState icon={Inbox} message="No leads here." />
        ) : (
          items.map((l) => <LeadCard key={l.id} lead={l} color={status.color} ownerName={ownerName(l.ownerId)} />)
        )}
      </div>
    </div>
  );
}

export function LeadsTab() {
  const leads = useLeads();
  const users = useOrgUsers();
  const me = useCurrentUser();
  const customers = useCustomers();
  const [moving, setMoving] = useState<Customer | null>(null);
  const [q, setQ] = useState("");
  const [source, setSource] = useState("all");
  const [flag, setFlag] = useState<Flag>("all");
  const [refreshing, setRefreshing] = useState(false);
  const [active, setActive] = useState<Lead | null>(null);
  const [view, setView] = useState<"board" | "reports" | "keys">("board");
  const sensors = useBoardSensors();

  useEffect(() => {
    const t = setInterval(() => void leadsStore.refetch(), POLL_MS);
    return () => clearInterval(t);
  }, []);

  const ownerName = (id: string | null) => (id ? users.find((u) => u.id === id)?.name : undefined);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const digits = needle.replace(/\D/g, "");
    return leads.filter((l) => {
      if (source !== "all" && l.source !== source) return false;
      if ((flag === "new" || flag === "advance-paid") && l.status !== flag) return false;
      if (flag === "mine" && l.ownerId !== me.id) return false;
      if (flag === "returned" && l.repeatCount === 0) return false;
      if (flag === "no-phone" && l.phone) return false;
      if (flag === "stale" && !isStale(l)) return false;
      if (!needle) return true;
      return (
        l.name.toLowerCase().includes(needle) ||
        l.email.includes(needle) ||
        l.area.toLowerCase().includes(needle) ||
        (digits.length >= 3 && l.phoneKey.includes(digits))
      );
    });
  }, [leads, q, source, flag, me.id]);

  const byStatus = useMemo(() => {
    const map: Record<string, Lead[]> = {};
    for (const l of filtered) (map[l.status] ??= []).push(l);
    return map;
  }, [filtered]);

  const inquiries = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const digits = needle.replace(/\D/g, "");
    return customers.filter((c) => {
      if (!isLeadStage(c.stage)) return false;
      if (source !== "all" && !(source === "website" && c.stage === "website-inquiry")) return false;
      if (flag !== "all" && !(flag === "no-phone" && !c.mobile)) return false;
      if (!needle) return true;
      return (
        `${c.name} ${c.address} ${c.city ?? ""} ${c.email ?? ""}`.toLowerCase().includes(needle) ||
        (digits.length >= 3 && (c.mobile ?? "").replace(/\D/g, "").includes(digits))
      );
    });
  }, [customers, q, source, flag]);

  const moveToTickets = async () => {
    if (!moving) return;
    const { id, name, stage } = moving;
    const label = findStage(FIRST_TICKET_STAGE)?.label ?? "Tickets";
    setMoving(null);
    try {
      await customersStore.updateStage(id, FIRST_TICKET_STAGE);
      customerMessagesStore.addSystemEvent(id, `Stage changed to ${label}`);
      toastStore.show(`${name} moved to ${label} in Tickets`, "success", {
        action: { label: "Open ticket", onClick: () => customerPanelStore.open(id) },
      });
    } catch {
      customersStore.stageMovedOnServer(id, stage);
      toastStore.show(`Could not move ${name}. Try again.`, "error");
    }
  };

  const pickFlag = (next: Flag) => {
    setView("board");
    setFlag(flag === next && view === "board" ? "all" : next);
  };
  const isPicked = (key: Flag) => view === "board" && flag === key;

  const onDragEnd = async ({ active: a, over }: DragEndEvent) => {
    setActive(null);
    if (!over) return;
    const lead = leads.find((l) => l.id === String(a.id));
    const next = String(over.id) as LeadStatus;
    if (!lead || lead.status === next) return;
    try {
      await leadsStore.update(lead.id, { status: next });
      toastStore.show(`${lead.name || lead.phone} → ${leadStatusLabel(next)}`, "success");
      if (next === "lost" || next === "advance-paid") leadPanelStore.open(lead.id);
    } catch (e) {
      toastStore.show(e instanceof Error ? e.message : "Could not move", "error");
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <TabKpis
        label="Lead numbers"
        items={[
          { label: "All leads", value: leads.length, icon: Contact, accent: "primary", active: isPicked("all"), onClick: () => pickFlag("all") },
          { label: "New", value: leads.filter((l) => l.status === "new").length, icon: Inbox, accent: "info", active: isPicked("new"), onClick: () => pickFlag("new") },
          { label: "Waiting 24h+", value: leads.filter(isStale).length, icon: Clock, accent: "error", active: isPicked("stale"), onClick: () => pickFlag("stale"), hint: "Still at New after 24 hours" },
          { label: "Advance paid", value: leads.filter((l) => l.status === "advance-paid").length, icon: IndianRupee, accent: "success", active: isPicked("advance-paid"), onClick: () => pickFlag("advance-paid") },
        ]}
      />

      <p className="text-xs font-body text-grey-500">
        Every enquiry, from any channel.
      </p>

      <div className="flex w-fit rounded-lg border border-grey-100 bg-card p-0.5">
        {(me.role === "super-admin" ? (["board", "reports", "keys"] as const) : (["board", "reports"] as const)).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            onClick={() => setView(v)}
            className={cn("rounded-md px-3 py-1 text-sm font-body font-medium", view === v ? "bg-primary-transparent text-primary" : "text-grey-600 hover:bg-light-600")}
          >
            {v === "board" ? "Board" : v === "reports" ? "Reports" : "API keys"}
          </button>
        ))}
      </div>

      {view === "keys" ? (
        <LeadApiKeys />
      ) : view === "reports" ? (
        <LeadReports />
      ) : (
      <>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-grey-400" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, phone, area, email" className="pl-8" />
        </div>
        <SelectField value={source} onChange={(e) => setSource(e.target.value)} className="w-44">
          <option value="all">All sources</option>
          {leadSources.map((s) => (
            <option key={s.key} value={s.key}>{s.label}</option>
          ))}
        </SelectField>
        <SelectField value={flag} onChange={(e) => setFlag(e.target.value as Flag)} className="w-44">
          <option value="all">All leads</option>
          <option value="new">New</option>
          <option value="mine">Mine</option>
          <option value="returned">Returned</option>
          <option value="no-phone">Phone missing</option>
          <option value="stale">New for 24h+</option>
          <option value="advance-paid">Advance paid</option>
        </SelectField>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Refresh"
          onClick={async () => {
            setRefreshing(true);
            await leadsStore.refetch();
            setRefreshing(false);
          }}
        >
          <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} />
        </Button>
        <Link href="/crm/leads/new" className={cn(buttonVariants({ size: "sm" }), "ml-auto")}>
          <Plus className="h-4 w-4" />
          Lead
        </Link>
      </div>

      <DndContext
        id="leads-kanban"
        sensors={sensors}
        onDragStart={(e) => setActive(leads.find((l) => l.id === String(e.active.id)) ?? null)}
        onDragEnd={onDragEnd}
        onDragCancel={() => setActive(null)}
      >
        <div className="flex gap-3 overflow-x-auto overscroll-x-contain scrollbar-thin pb-2">
          {leadStages.map((s) => (
            <KanbanColumn
              key={s.key}
              stage={s}
              customers={inquiries.filter((c) => c.stage === s.key)}
              fixed
              action={(c) => (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-1 w-fit"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMoving(c);
                  }}
                >
                  Move to Tickets
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              )}
            />
          ))}
          {leadStatuses.map((s) => (
            <Column key={s.key} status={s} items={byStatus[s.key] ?? []} ownerName={ownerName} />
          ))}
        </div>
        <DragOverlay>
          {active && (
            <LeadCard
              lead={active}
              color={leadStatuses.find((s) => s.key === active.status)?.color ?? "grey"}
              ownerName={ownerName(active.ownerId)}
              overlay
            />
          )}
        </DragOverlay>
      </DndContext>
      </>
      )}

      <LeadPanel />

      <AlertDialog open={moving !== null} onOpenChange={(open) => !open && setMoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Move {moving?.name} to Tickets?</AlertDialogTitle>
            <AlertDialogDescription>
              They will show under <strong>{findStage(FIRST_TICKET_STAGE)?.label}</strong> in Tickets. Quotes, chat and files stay with them.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={moveToTickets}>Yes, move</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, BellRing, CircleCheckBig, Clock, FileText, ListTodo, Users } from "lucide-react";
import { TabKpis } from "@/components/crm/tab-kpis";
import { PipelineToolbar, type PipelineView } from "@/components/crm/pipeline/pipeline-toolbar";
import { FiltersSheet, type PipelineFilters } from "@/components/crm/pipeline/filters-sheet";
import { KanbanBoard } from "@/components/crm/pipeline/kanban-board";
import { ListView } from "@/components/crm/pipeline/list-view";
import { useFollowUps } from "@/lib/hooks/use-follow-ups";
import { useLocalStorage } from "@/lib/hooks/use-local-storage";
import { useOpenCustomerId } from "@/lib/store/customer-panel-store";
import type { Customer } from "@shared/models/customer";
import { isLeadStage, retiredStagesInUse, ticketStages, type PipelineStageKey } from "@shared/constants/pipelineStages";
import { useEffectivePipelineStages } from "@/lib/store/custom-pipeline-stages-store";
import { customerMessagesStore } from "@/lib/store/customer-messages-store";
import { useCustomers, customersStore } from "@/lib/store/customers-store";
import { useTasks, visibleTasks, type Task } from "@/lib/store/tasks-store";
import { getCurrentUser } from "@/lib/auth/session";
import { useOrgUsers } from "@/lib/store/users-store";
import { getPriority } from "@shared/constants/priority";
import { isOpenStage, QUIET_DAYS } from "@shared/crm-kpis";
import { useYearScope } from "@/lib/store/years-store";

const CLOSED_STAGES = new Set<PipelineStageKey>(["site-completed", "cancel-order"]);
const ZERO_COUNT_DEFAULT_COLLAPSED = new Set<PipelineStageKey>(["ready-to-dispatch"]);

const defaultFilters: PipelineFilters = { search: "", minOffer: "", maxOffer: "" };

export function PipelineTab() {
  const effectiveStages = useEffectivePipelineStages();
  const everyCustomer = useCustomers();
  const scope = useYearScope();
  const storeCustomers = useMemo(() => everyCustomer.filter((c) => scope.customerIn(c.id)), [everyCustomer, scope]);
  const [customers, setCustomers] = useState<Customer[]>(storeCustomers);
  useEffect(() => setCustomers(storeCustomers), [storeCustomers]);
  const [view, setView] = useLocalStorage<PipelineView>("modusys.pipeline.view", "kanban");

  const searchParams = useSearchParams();
  const stageParam = searchParams.get("stage") as PipelineStageKey | null;
  const [stageFilter, setStageFilter] = useState<PipelineStageKey | "all">(
    stageParam && ticketStages.some((s) => s.key === stageParam) ? stageParam : "all"
  );
  const [focus, setFocus] = useState<"open" | "follow-up" | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filters, setFilters] = useState<PipelineFilters>(defaultFilters);

  const [sectionState, setSectionState] = useLocalStorage<Record<string, boolean>>(
    "modusys.pipeline.listSections",
    Object.fromEntries(
      ticketStages.map((s) => [
        s.key,
        !(CLOSED_STAGES.has(s.key) || ZERO_COUNT_DEFAULT_COLLAPSED.has(s.key)),
      ])
    )
  );

  const currentUser = getCurrentUser();
  const canSeeAll = currentUser.role === "super-admin" || currentUser.role === "admin";
  const allTasks = useTasks();
  const orgUsers = useOrgUsers();
  const userMap = useMemo(() => new Map(orgUsers.map((u) => [u.id, u.name])), [orgUsers]);

  const pendingTasks = useMemo(() => {
    const visible = visibleTasks(
      allTasks,
      currentUser.id,
      currentUser.role === "no-role" ? "staff" : currentUser.role,
      canSeeAll ? "all" : "mine"
    );
    return visible.filter((t) => !t.completed);
  }, [allTasks, currentUser.id, currentUser.role, canSeeAll]);

  const taskSummary = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const overdue: (Task & { daysLate: number })[] = [];
    const dueSoon: Task[] = [];
    const highPriority: Task[] = [];

    for (const t of pendingTasks) {
      if (t.dueDate) {
        const due = new Date(t.dueDate + "T00:00:00");
        const diffDays = Math.floor((due.getTime() - today.getTime()) / 86_400_000);
        if (diffDays < 0) overdue.push({ ...t, daysLate: -diffDays });
        else if (diffDays <= 2) dueSoon.push(t);
      }
      if (t.priority === "urgent" || t.priority === "high") highPriority.push(t);
    }
    overdue.sort((a, b) => b.daysLate - a.daysLate);

    const spotlight = overdue[0] ?? dueSoon[0] ?? highPriority[0] ?? pendingTasks[0];
    return { total: pendingTasks.length, overdue, dueSoon, highPriority, spotlight };
  }, [pendingTasks]);

  const { data: quietIds, isError: quietFailed, refetch: refetchQuiet } = useFollowUps();
  const customerOpen = useOpenCustomerId() !== null;
  useEffect(() => {
    if (!customerOpen) void refetchQuiet();
  }, [customerOpen, storeCustomers, refetchQuiet]);

  const quiet = useMemo(() => new Set(quietIds), [quietIds]);
  const counts = useMemo(() => {
    const tickets = customers.filter((c) => !isLeadStage(c.stage));
    return {
      open: tickets.filter((c) => isOpenStage(c.stage)).length,
      quotation: tickets.filter((c) => c.stage === "quotation").length,
      followUp: tickets.filter((c) => isOpenStage(c.stage) && quiet.has(c.id)).length,
      completed: tickets.filter((c) => c.stage === "site-completed").length,
    };
  }, [customers, quiet]);

  const pickFocus = (next: "open" | "follow-up") => {
    setStageFilter("all");
    setFocus(focus === next ? null : next);
  };
  const pickStage = (next: PipelineStageKey | "all") => {
    setFocus(null);
    setStageFilter(next);
  };
  const toggleStage = (next: PipelineStageKey) => pickStage(stageFilter === next ? "all" : next);

  const filteredCustomers = useMemo(() => {
    const min = filters.minOffer ? Number(filters.minOffer) : null;
    const max = filters.maxOffer ? Number(filters.maxOffer) : null;

    return customers.filter((c) => {
      if (stageFilter !== "all" && c.stage !== stageFilter) return false;
      if (focus && !isOpenStage(c.stage)) return false;
      if (focus === "follow-up" && !quiet.has(c.id)) return false;
      if (filters.search && !`${c.name} ${c.address}`.toLowerCase().includes(filters.search.toLowerCase())) {
        return false;
      }
      if (min !== null && (c.finalOfferLakh ?? 0) < min) return false;
      if (max !== null && (c.finalOfferLakh ?? Infinity) > max) return false;
      return true;
    });
  }, [customers, stageFilter, filters, focus, quiet]);

  const stages = useMemo(() => [...ticketStages, ...retiredStagesInUse(customers)], [customers]);

  const customersByStage = useMemo(() => {
    const map: Record<string, Customer[]> = {};
    for (const customer of filteredCustomers) {
      (map[customer.stage] ??= []).push(customer);
    }
    return map;
  }, [filteredCustomers]);

  const handleMove = async (customerId: string, nextStage: PipelineStageKey) => {
    const previous = customers;
    setCustomers((prev) =>
      prev.map((c) => (c.id === customerId ? { ...c, stage: nextStage } : c))
    );

    try {
      await customersStore.updateStage(customerId, nextStage);
      const stageLabel = effectiveStages.find((s) => s.key === nextStage)?.label ?? nextStage;
      customerMessagesStore.addSystemEvent(customerId, `Stage changed to ${stageLabel}`);
    } catch (err) {
      setCustomers(previous);
      throw err;
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <TabKpis
        label="Ticket numbers"
        items={[
          { label: "Open tickets", value: counts.open, icon: Users, accent: "primary", active: focus === "open", onClick: () => pickFocus("open"), hint: "All tickets except Completed and Cancelled" },
          { label: "In quotation", value: counts.quotation, icon: FileText, accent: "info", active: stageFilter === "quotation", onClick: () => toggleStage("quotation") },
          {
            label: "Need follow-up",
            value: quietIds ? counts.followUp : null,
            icon: BellRing,
            accent: "orange",
            active: focus === "follow-up",
            onClick: () => (quietIds ? pickFocus("follow-up") : void refetchQuiet()),
            hint: quietFailed && !quietIds ? "Could not load. Click to try again." : `Open tickets with no update for ${QUIET_DAYS} days`,
          },
          { label: "Completed", value: counts.completed, icon: CircleCheckBig, accent: "success", active: stageFilter === "site-completed", onClick: () => toggleStage("site-completed") },
        ]}
      />

      {taskSummary.total > 0 && (
        <div className="rounded-xl border border-grey-100 bg-blush p-4">
          <div className="flex items-start gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/60">
              {taskSummary.overdue.length > 0 ? (
                <AlertTriangle className="h-4 w-4 text-error" />
              ) : (
                <ListTodo className="h-4 w-4 text-grey-700" />
              )}
            </div>
            <div className="flex flex-col gap-1">
              <p className="text-sm font-body font-medium text-grey-900">
                <span className="font-number">{taskSummary.total}</span> pending task{taskSummary.total !== 1 ? "s" : ""}
                {taskSummary.overdue.length > 0 && (
                  <span className="text-error">
                    {" "}&mdash; <span className="font-number">{taskSummary.overdue.length}</span> overdue
                  </span>
                )}
                {taskSummary.dueSoon.length > 0 && (
                  <span className="text-warning">
                    {" "}&mdash; <span className="font-number">{taskSummary.dueSoon.length}</span> due soon
                  </span>
                )}
              </p>
              {taskSummary.spotlight && (
                <p className="text-xs font-body text-grey-600">
                  {taskSummary.overdue.length > 0 && taskSummary.spotlight === taskSummary.overdue[0] ? (
                    <>
                      <Clock className="mr-1 inline-block h-3 w-3 text-error" />
                      <span className="font-medium">"{taskSummary.spotlight.title}"</span>
                      {" "}<span className="font-number text-error">({(taskSummary.spotlight as Task & { daysLate: number }).daysLate}d late)</span>
                      {userMap.get(taskSummary.spotlight.assigneeId) && (
                        <>, assigned to {userMap.get(taskSummary.spotlight.assigneeId)}</>
                      )}
                    </>
                  ) : (
                    <>
                      <span className="font-medium">Next up: "{taskSummary.spotlight.title}"</span>
                      {taskSummary.spotlight.dueDate && (
                        <span className="font-number text-grey-400">
                          {" "}(due {new Date(taskSummary.spotlight.dueDate + "T00:00:00").toLocaleDateString("en-IN", { day: "2-digit", month: "short" })})
                        </span>
                      )}
                      {userMap.get(taskSummary.spotlight.assigneeId) && (
                        <>, assigned to {userMap.get(taskSummary.spotlight.assigneeId)}</>
                      )}
                    </>
                  )}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      <PipelineToolbar
        stageFilter={stageFilter}
        onStageFilterChange={pickStage}
        search={filters.search}
        onSearchChange={(search) => setFilters((prev) => ({ ...prev, search }))}
        view={view}
        onViewChange={setView}
        onOpenFilters={() => setFiltersOpen(true)}
        onExpandAll={() =>
          setSectionState(Object.fromEntries(stages.map((s) => [s.key, true])))
        }
        onCollapseAll={() =>
          setSectionState(Object.fromEntries(stages.map((s) => [s.key, false])))
        }
      />

      {view === "kanban" ? (
        <KanbanBoard customers={filteredCustomers} onMove={handleMove} stageFilter={stageFilter} />
      ) : (
        <ListView
          stages={stages}
          customersByStage={customersByStage}
          sectionState={sectionState}
          onToggleSection={(stageKey) =>
            setSectionState((prev) => ({ ...prev, [stageKey]: !(prev[stageKey] ?? true) }))
          }
          stageFilter={stageFilter}
        />
      )}

      <FiltersSheet
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        filters={filters}
        onChange={setFilters}
        onReset={() => setFilters(defaultFilters)}
      />
    </div>
  );
}

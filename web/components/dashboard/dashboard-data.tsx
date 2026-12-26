"use client";

import { quoteNoOf, useQuoteNo } from "@/lib/quotes/quote-no";
import { useCallback, useMemo, useState } from "react";
import { FileText, UserPlus, CheckCircle2, Package, Edit3, AlertCircle, Clock } from "lucide-react";
import type { ReactNode } from "react";
import { useQuotes } from "@/lib/store/quotes-store";
import { useCustomers } from "@/lib/store/customers-store";
import { useTasks, tasksStore } from "@/lib/store/tasks-store";
import { useArchitects } from "@/lib/store/architects-store";
import { useFurniturePriceItems, useHardwarePriceItems } from "@/lib/store/pricing-list-store";
import { toastStore } from "@/lib/store/toast-store";
import { getCurrentUser } from "@/lib/auth/session";
import { quoteRawTotal, quoteWaterfall } from "@/lib/quotes/quote-pricing";
import { daysSinceIso } from "@/components/dashboard/dashboard-bits";
import { fullName } from "@shared/models/architect";
import { istDateString } from "@shared/attendance-config";
import { statusConfig, type StatusKey } from "@shared/status";
import { pipelineStages } from "@shared/constants/pipelineStages";
import type { Quote } from "@shared/models/quote";

export function useQuoteAmount() {
  const furnitureItems = useFurniturePriceItems();
  const hardwareItems = useHardwarePriceItems();
  return useCallback(
    (q: Quote) => quoteWaterfall(quoteRawTotal(q.units, furnitureItems, hardwareItems), q.markupMultiplier, q.specialDiscountPct, q.installationFreightIncluded).finalOffer,
    [furnitureItems, hardwareItems]
  );
}

export function useCustomerName() {
  const customers = useCustomers();
  return (id: string | null) => (id ? customers.find((c) => c.id === id)?.name ?? "—" : "—");
}

const STALE_STATUSES: StatusKey[] = ["draft", "approved"];
export const STALE_DAYS = 7;

export function useStaleQuotes() {
  const quotes = useQuotes();
  const amountOf = useQuoteAmount();
  return useMemo(
    () =>
      quotes
        .filter((q) => STALE_STATUSES.includes(q.status as StatusKey) && daysSinceIso(q.updatedAt) >= STALE_DAYS)
        .map((q) => ({ q, days: daysSinceIso(q.updatedAt), amount: amountOf(q) }))
        .sort((a, b) => b.days - a.days),
    [quotes, amountOf]
  );
}

export function useFollowUp() {
  const customerName = useCustomerName();
  const [followed, setFollowed] = useState<Set<string>>(new Set());
  const followUp = async (q: Quote) => {
    const me = getCurrentUser();
    try {
      await tasksStore.createTask({
        title: `Follow up ${quoteNoOf(q)} · ${customerName(q.customerId)}`,
        description: `Quote ${quoteNoOf(q)} has had no activity for ${daysSinceIso(q.updatedAt)} days.`,
        dueDate: istDateString(),
        priority: "high",
        assigneeIds: [me.id],
        customerId: q.customerId,
      });
      setFollowed((s) => new Set(s).add(q.id));
      toastStore.show(`Follow-up task added for ${quoteNoOf(q)}`, "success");
    } catch (e) {
      toastStore.show(e instanceof Error ? e.message : "Could not add the task", "error");
    }
  };
  return { followed, followUp };
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export type BirthdayRow = { id: string; name: string; role: string; phone: string; monthIdx: number; day: number; nextDate: Date };

function nextBirthday(monthIdx: number, day: number, today: Date): Date {
  const year = today.getFullYear();
  const thisYear = new Date(year, monthIdx, day);
  const startOfToday = new Date(year, today.getMonth(), today.getDate());
  return thisYear < startOfToday ? new Date(year + 1, monthIdx, day) : thisYear;
}


export function useUpcomingBirthdays() {
  const customers = useCustomers();
  const architects = useArchitects();
  const rows: BirthdayRow[] = useMemo(() => {
    const today = new Date();
    const merged: BirthdayRow[] = [];
    for (const c of customers) {
      const m = MONTHS.indexOf(c.birthdayMonth ?? "");
      const d = Number(c.birthdayDay ?? "");
      if (m < 0 || !d || !c.name) continue;
      merged.push({ id: `c-${c.id}`, name: c.name, role: "Customer", phone: c.mobile ?? "", monthIdx: m, day: d, nextDate: nextBirthday(m, d, today) });
    }
    for (const a of architects) {
      const m = MONTHS.indexOf(a.birthdayMonth ?? "");
      const d = Number(a.birthdayDay ?? "");
      const name = fullName(a);
      if (m < 0 || !d || !name) continue;
      merged.push({ id: `a-${a.id}`, name, role: "Architect", phone: a.mobile ?? "", monthIdx: m, day: d, nextDate: nextBirthday(m, d, today) });
    }
    return merged.sort((x, y) => x.nextDate.getTime() - y.nextDate.getTime());
  }, [customers, architects]);
  return rows;
}

export type ActivityKind = "quote" | "lead" | "task";
export type TimelineItem = {
  id: string;
  kind: ActivityKind;
  icon: typeof FileText;
  iconClass: string;
  bgClass: string;
  title: string;
  subtitle: ReactNode;
  time: string;
  timestamp: number;
};

function timeAgo(iso: string) {
  const ms = Date.now() - new Date(iso).getTime();
  const mins = Math.round(ms / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
}

const stageLabel = (key: string) => pipelineStages.find((s) => s.key === key)?.label ?? key;

export function useActivityItems() {
  const quoteNo = useQuoteNo();
  const quotes = useQuotes();
  const customers = useCustomers();
  const tasks = useTasks();

  const items = useMemo(() => {
    const timeline: TimelineItem[] = [];

    const sortedQuotes = [...quotes].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()).slice(0, 15);
    for (const q of sortedQuotes) {
      const customer = customers.find((c) => c.id === q.customerId);
      const name = customer?.name ?? "—";
      const isNew = q.createdAt === q.updatedAt;
      const status = statusConfig[q.status as StatusKey]?.label ?? q.status;
      timeline.push({
        id: `q-${q.id}`,
        kind: "quote",
        icon: isNew ? FileText : Edit3,
        iconClass: isNew ? "text-primary" : "text-secondary",
        bgClass: isNew ? "bg-primary-transparent" : "bg-secondary-transparent",
        title: isNew ? `New quote created` : `Quote updated`,
        subtitle: (
          <>
            <span className="font-number">{quoteNo(q)}</span> · {name} · {status}
          </>
        ),
        time: timeAgo(q.updatedAt),
        timestamp: new Date(q.updatedAt).getTime(),
      });
    }

    const sortedCustomers = [...customers].sort((a, b) => new Date(b.lastActivity).getTime() - new Date(a.lastActivity).getTime()).slice(0, 15);
    for (const c of sortedCustomers) {
      const ts = new Date(c.lastActivity).getTime();
      if (Number.isNaN(ts)) continue;

      if (c.stage === "site-completed") {
        timeline.push({
          id: `cc-${c.id}`,
          kind: "lead",
          icon: CheckCircle2,
          iconClass: "text-success",
          bgClass: "bg-success-transparent",
          title: `Site completed`,
          subtitle: c.name,
          time: timeAgo(c.lastActivity),
          timestamp: ts,
        });
      } else if (c.stage === "cancel-order") {
        timeline.push({
          id: `cx-${c.id}`,
          kind: "lead",
          icon: AlertCircle,
          iconClass: "text-error",
          bgClass: "bg-error-transparent",
          title: `Order cancelled`,
          subtitle: c.name,
          time: timeAgo(c.lastActivity),
          timestamp: ts,
        });
      } else if (["production", "installation", "ready-to-dispatch", "material-requirement-slip"].includes(c.stage)) {
        timeline.push({
          id: `cs-${c.id}`,
          kind: "lead",
          icon: Package,
          iconClass: "text-orange",
          bgClass: "bg-orange-transparent",
          title: `Moved to ${stageLabel(c.stage)}`,
          subtitle: c.name,
          time: timeAgo(c.lastActivity),
          timestamp: ts,
        });
      } else if (c.stage === "website-inquiry" || c.stage === "upcoming-inquiry" || c.stage === "inquiry-in-process") {
        timeline.push({
          id: `cn-${c.id}`,
          kind: "lead",
          icon: UserPlus,
          iconClass: "text-info",
          bgClass: "bg-info-transparent",
          title: `New inquiry`,
          subtitle: `${c.name}${c.city ? ` · ${c.city}` : ""}`,
          time: timeAgo(c.lastActivity),
          timestamp: ts,
        });
      }
    }

    const today = new Date().toISOString().slice(0, 10);
    for (const t of tasks.slice(0, 15)) {
      const ts = new Date(t.dueDate).getTime();
      if (!ts || Number.isNaN(ts)) continue;

      if (t.completed) {
        timeline.push({
          id: `tc-${t.id}`,
          kind: "task",
          icon: CheckCircle2,
          iconClass: "text-teal",
          bgClass: "bg-teal-transparent",
          title: `Task completed`,
          subtitle: t.title,
          time: timeAgo(t.dueDate),
          timestamp: ts,
        });
      } else if (t.dueDate && t.dueDate < today) {
        timeline.push({
          id: `to-${t.id}`,
          kind: "task",
          icon: Clock,
          iconClass: "text-error",
          bgClass: "bg-error-transparent",
          title: `Task overdue`,
          subtitle: t.title,
          time: timeAgo(t.dueDate),
          timestamp: ts,
        });
      }
    }

    return timeline.sort((a, b) => b.timestamp - a.timestamp).slice(0, 30);
  }, [quotes, customers, tasks]);
  return items;
}

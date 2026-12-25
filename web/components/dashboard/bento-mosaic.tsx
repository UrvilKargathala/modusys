"use client";

import { useQuoteNo } from "@/lib/quotes/quote-no";
import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { Activity, AlertTriangle, Bell, BellPlus, Cake, Check, CheckCircle2, Circle, FileStack, ListTodo, MessageCircle, Plus, TrendingUp } from "lucide-react";
import { Initials, MiniTabs, daysFromToday, inrShort, isThisMonth, timeAgoShort } from "@/components/dashboard/dashboard-bits";
import { useActivityItems, useCustomerName, useFollowUp, useQuoteAmount, useStaleQuotes, useUpcomingBirthdays } from "@/components/dashboard/dashboard-data";
import { HBars, MiniBars, Sparkline, lastNDays, localDayKey } from "@/components/dashboard/mini-charts";
import { TABS, inTab } from "@/components/layout/notification-panel";
import { useNotificationRows } from "@/components/layout/use-notification-rows";
import { notificationPanelStore } from "@/lib/store/notification-panel-store";
import { useQuotes } from "@/lib/store/quotes-store";
import { tasksStore, type Task } from "@/lib/store/tasks-store";
import { useOrgUsers } from "@/lib/store/users-store";
import { formatInr } from "@/lib/format";
import { statusChartColor, statusConfig, type StatusKey } from "@shared/status";
import { cn } from "@/lib/utils";

function MosaicTile({
  icon: Icon,
  title,
  count,
  action,
  tone,
  dark = false,
  className,
  children,
}: {
  icon: typeof Bell;
  title: string;
  count?: number;
  action?: ReactNode;
  tone: string;
  dark?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("rise-in flex min-h-[220px] flex-col gap-3 overflow-hidden rounded-2xl p-4 shadow-sm transition-transform duration-200 hover:-translate-y-0.5", tone, className)}>
      <header className="flex shrink-0 items-center justify-between gap-2">
        <span className={cn("flex items-center gap-2 text-[13px] font-body font-semibold", dark ? "text-white" : "text-grey-900")}>
          <span className={cn("flex h-7 w-7 items-center justify-center rounded-lg", dark ? "bg-white/15 text-white" : "bg-white/80 text-grey-800")}>
            <Icon className="h-3.5 w-3.5" />
          </span>
          {title}
          {count !== undefined && <span className={cn("rounded-full px-1.5 font-number text-[10px]", dark ? "bg-white/15 text-white" : "bg-white/80 text-grey-600")}>{count}</span>}
        </span>
        {action}
      </header>
      {children}
    </section>
  );
}

const linkCls = "text-[11px] font-body font-medium text-primary hover:underline";
const rowCls = "flex items-center gap-2.5 rounded-xl bg-white px-3 py-2 shadow-sm ring-1 ring-black/5";

function cleanTitle(title: string) {
  const stripped = title.replace(/@[A-Z][\w.]*(?:\s[A-Z][\w.]*)?/g, "").replace(/\s{2,}/g, " ").trim();
  return stripped.length >= 3 ? stripped : title;
}

function dueChip(task: Task): { label: string; tone: string } | null {
  if (!task.dueDate || task.completed) return null;
  const n = daysFromToday(task.dueDate);
  if (Number.isNaN(n)) return null;
  if (n < 0) return { label: `Overdue ${-n}d`, tone: "bg-error-transparent text-error" };
  if (n === 0) return { label: "Today", tone: "bg-picked text-grey-900" };
  if (n === 1) return { label: "Tomorrow", tone: "bg-primary-100 text-primary" };
  return { label: new Date(task.dueDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }), tone: "bg-grey-transparent text-grey-500" };
}

function byDue(a: Task, b: Task) {
  const da = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
  const db = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
  return da - db;
}

export function FollowUpsTile({ className }: { className?: string }) {
  const quoteNo = useQuoteNo();
  const stale = useStaleQuotes();
  const customerName = useCustomerName();
  const { followed, followUp } = useFollowUp();
  const stuck = stale.reduce((sum, s) => sum + s.amount, 0);
  const ages = [
    { label: "7–30d", value: stale.filter((x) => x.days < 30).length },
    { label: "30–60d", value: stale.filter((x) => x.days >= 30 && x.days < 60).length },
    { label: "60–90d", value: stale.filter((x) => x.days >= 60 && x.days < 90).length },
    { label: "90d+", value: stale.filter((x) => x.days >= 90).length, highlight: true },
  ];

  return (
    <MosaicTile icon={BellPlus} title="Follow-ups" count={stale.length} tone="bg-picked" className={className} action={<Link href="/quotes" className={linkCls}>All quotes</Link>}>
      <div className="grid shrink-0 grid-cols-1 gap-3 sm:grid-cols-[auto_1fr] sm:items-center">
        <div className="flex flex-col">
          <span className="font-heading text-3xl font-semibold leading-none text-grey-900">{inrShort(stuck)}</span>
          <span className="mt-1 text-[11px] font-body text-grey-700">stuck in quotes with no activity</span>
        </div>
        <div className="rounded-xl bg-white/70 p-2.5">
          <HBars data={ages} tone="bg-orange" />
        </div>
      </div>
      {stale.length === 0 ? (
        <p className="py-6 text-center text-xs font-body text-grey-600">No quotes waiting on a follow-up.</p>
      ) : (
        <ul className="grid min-h-0 flex-1 auto-rows-min grid-cols-1 gap-2 overflow-y-auto pr-0.5 [scrollbar-width:thin] md:grid-cols-2">
          {stale.slice(0, 12).map(({ q, days, amount }) => (
            <li key={q.id} className={rowCls}>
              <Initials name={customerName(q.customerId)} className="h-7 w-7 text-[10px]" />
              <span className="flex min-w-0 flex-1 flex-col">
                <Link href={`/quotes/new?id=${q.id}`} className="truncate text-[13px] font-body text-grey-800 hover:text-primary">
                  {customerName(q.customerId)}
                </Link>
                <span className="text-[11px] font-body text-grey-400">
                  <span className={cn("font-number font-semibold", days >= 40 ? "text-error" : "text-orange")}>{days}d idle</span> · <span className="font-number">{inrShort(amount)}</span>
                </span>
              </span>
              <button
                type="button"
                disabled={followed.has(q.id)}
                onClick={() => followUp(q)}
                title="Add a follow-up task for today"
                aria-label={`Follow up ${quoteNo(q)}`}
                className="flex shrink-0 items-center gap-1 rounded-md border border-grey-200 bg-white px-1.5 py-1 text-[11px] font-body font-medium text-grey-600 transition-colors hover:border-primary hover:text-primary disabled:border-success-200 disabled:text-success"
              >
                {followed.has(q.id) ? <Check className="h-3 w-3" /> : <BellPlus className="h-3 w-3" />}
                {followed.has(q.id) ? "Added" : "Follow up"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </MosaicTile>
  );
}

export function TasksTile({ tasks, currentUserId, canSeeTeam, onAddTask, className }: { tasks: Task[]; currentUserId: string; canSeeTeam: boolean; onAddTask: () => void; className?: string }) {
  const users = useOrgUsers();
  const userName = (id: string) => users.find((u) => u.id === id)?.name ?? "Unknown";
  const [who, setWho] = useState<"mine" | "team">("mine");
  const open = useMemo(() => tasks.filter((t) => !t.completed).sort(byDue), [tasks]);
  const list = who === "mine" ? open.filter((t) => t.assigneeId === currentUserId) : open;
  const mineOrTeam = (t: Task) => who === "team" || t.assigneeId === currentUserId;
  const doneWeek = lastNDays(7).map(({ key, date }) => ({
    label: date.toLocaleDateString("en-IN", { weekday: "short" }),
    value: tasks.filter((t) => t.completed && mineOrTeam(t) && (t.completedAt || t.updatedAt) && localDayKey((t.completedAt || t.updatedAt) as string) === key).length,
  }));
  const doneTotal = doneWeek.reduce((s, d) => s + d.value, 0);

  return (
    <MosaicTile
      icon={ListTodo}
      title="Tasks"
      count={list.length}
      tone="bg-primary-300/60"
      className={className}
      action={
        <span className="flex items-center gap-2">
          {canSeeTeam && <MiniTabs<"mine" | "team"> tabs={[{ key: "mine", label: "Mine" }, { key: "team", label: "Team" }]} value={who} onChange={setWho} />}
          <button type="button" onClick={onAddTask} className="flex items-center gap-1 rounded-lg bg-primary px-2 py-1 text-[11px] font-body font-semibold text-white hover:bg-primary/90">
            <Plus className="h-3 w-3" />
            Add
          </button>
        </span>
      }
    >
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 sm:grid-cols-[1fr_150px]">
        {list.length === 0 ? (
          <p className="self-center text-center text-xs font-body text-grey-600">No open tasks. Add one to plan your day.</p>
        ) : (
          <ul className="flex min-h-0 flex-col gap-2 overflow-y-auto pr-0.5 [scrollbar-width:thin]">
            {list.slice(0, 8).map((task) => {
              const due = dueChip(task);
              return (
                <li key={task.id} className={rowCls}>
                  <button type="button" onClick={() => tasksStore.toggleComplete(task.id)} aria-label={`Mark "${task.title}" as done`} className="shrink-0">
                    {task.completed ? <CheckCircle2 className="h-[18px] w-[18px] text-success" /> : <Circle className="h-[18px] w-[18px] text-grey-300 hover:text-primary" />}
                  </button>
                  <span className="min-w-0 flex-1 truncate text-[13px] font-body text-grey-800" title={task.title}>{cleanTitle(task.title)}</span>
                  {due && <span className={cn("shrink-0 rounded-full px-1.5 py-px text-[10px] font-medium", due.tone)}>{due.label}</span>}
                  {(task.priority === "high" || task.priority === "urgent") && (
                    <span className={cn("shrink-0 rounded-full px-1.5 py-px text-[10px] font-medium", task.priority === "urgent" ? "bg-error-transparent text-error" : "bg-orange-transparent text-orange")}>
                      {task.priority === "urgent" ? "Urgent" : "High"}
                    </span>
                  )}
                  {who === "team" && <Initials name={userName(task.assigneeId)} className="h-6 w-6 text-[9px]" />}
                </li>
              );
            })}
          </ul>
        )}
        <div className="flex flex-col justify-between rounded-xl bg-white/70 p-2.5">
          <span className="flex items-baseline justify-between">
            <span className="text-[11px] font-body text-grey-600">Done this week</span>
            <span className="font-heading text-xl font-semibold leading-none text-grey-900">{doneTotal}</span>
          </span>
          <MiniBars data={doneWeek} height={40} tone="bg-primary" unit=" done" axis />
        </div>
      </div>
      <Link href="/crm?tab=tasks" className={cn(linkCls, "shrink-0")}>All tasks</Link>
    </MosaicTile>
  );
}

const CLOSED: StatusKey[] = ["cancelled", "completed"];

export function PipelineTile({ className }: { className?: string }) {
  const quotes = useQuotes();
  const amountOf = useQuoteAmount();
  const data = useMemo(() => {
    const open = quotes.filter((q) => !CLOSED.includes(q.status as StatusKey));
    const byStatus = new Map<StatusKey, number>();
    for (const q of open) byStatus.set(q.status as StatusKey, (byStatus.get(q.status as StatusKey) ?? 0) + 1);
    const month = quotes.filter((q) => q.status !== "cancelled" && isThisMonth(q.date ?? ""));
    return {
      count: open.length,
      value: open.reduce((s, q) => s + amountOf(q), 0),
      byStatus: [...byStatus.entries()].sort((a, b) => b[1] - a[1]),
      monthCount: month.length,
    };
  }, [quotes, amountOf]);

  return (
    <MosaicTile icon={TrendingUp} title="Pipeline" tone="bg-grey-800" dark className={className} action={<Link href="/quotes" className="text-[11px] font-body font-medium text-white/80 hover:text-white hover:underline">Quotes</Link>}>
      <div className="flex flex-col">
        <span className="font-heading text-3xl font-semibold leading-none text-white">{inrShort(data.value)}</span>
        <span className="mt-1 text-[11px] font-body text-white/60"><span className="font-number text-white">{data.count}</span> open quotes · <span className="font-number text-white">{data.monthCount}</span> this month</span>
      </div>
      <div className="flex h-2 shrink-0 overflow-hidden rounded-full bg-white/10">
        {data.byStatus.map(([k, n]) => (
          <span key={k} title={`${statusConfig[k]?.label ?? k}: ${n}`} className="bar-grow h-full" style={{ width: `${(n / Math.max(1, data.count)) * 100}%`, backgroundColor: statusChartColor[k] }} />
        ))}
      </div>
      <ul className="mt-auto flex flex-col gap-1">
        {data.byStatus.slice(0, 3).map(([k, n]) => (
          <li key={k} className="flex items-center gap-2 text-[11px] font-body text-white/70">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: statusChartColor[k] }} />
            <span className="flex-1">{statusConfig[k]?.label ?? k}</span>
            <span className="font-number text-white">{n}</span>
          </li>
        ))}
      </ul>
    </MosaicTile>
  );
}

export function BirthdaysTile({ className }: { className?: string }) {
  const birthdays = useUpcomingBirthdays();
  const next = birthdays.slice(0, 3);
  const inDaysOf = (d: Date) => {
    const t = new Date();
    return Math.round((d.getTime() - new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime()) / 86400000);
  };
  return (
    <MosaicTile icon={Cake} title="Birthdays" count={birthdays.length} tone="bg-pink-200" className={className}>
      {next.length === 0 ? (
        <p className="py-4 text-center text-xs font-body text-grey-600">No birthdays on file yet.</p>
      ) : (
        <ul className="flex min-h-0 flex-col gap-1.5 overflow-y-auto">
          {next.map((p) => {
            const n = inDaysOf(p.nextDate);
            return (
              <li key={p.id} className={cn("flex items-center gap-2 rounded-xl px-2.5 py-1.5 shadow-sm ring-1 ring-black/5", n === 0 ? "bg-picked" : "bg-white")}>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-xs font-body font-medium text-grey-800">{p.name}</span>
                  <span className="text-[10px] font-body text-grey-500">{n === 0 ? "Today" : n === 1 ? "Tomorrow" : `in ${n} days`}</span>
                </span>
                {p.phone && (
                  <a
                    href={`https://wa.me/${p.phone.replace(/[\s+\-]/g, "")}?text=${encodeURIComponent(`Happy Birthday, ${p.name.split(" ")[0]}! 🎂 Wishing you a wonderful day from The Furn Enterprise.`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Send WhatsApp wishes to ${p.name}`}
                    className="rounded-md p-1 text-success transition-colors hover:bg-success-transparent"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </MosaicTile>
  );
}

export function RecentQuotesTile({ className }: { className?: string }) {
  const quotes = useQuotes();
  const amountOf = useQuoteAmount();
  const customerName = useCustomerName();
  const recent = useMemo(() => [...quotes].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()).slice(0, 4), [quotes]);
  return (
    <MosaicTile icon={FileStack} title="Recent quotes" tone="bg-white" className={className} action={<Link href="/quotes" className={linkCls}>View all</Link>}>
      {recent.length === 0 ? (
        <p className="py-4 text-center text-xs font-body text-grey-400">No quotes yet.</p>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
          {recent.map((q) => {
            const cfg = statusConfig[q.status as StatusKey] ?? statusConfig.draft;
            const name = customerName(q.customerId);
            return (
              <Link key={q.id} href={`/quotes/new?id=${q.id}&mode=view`} className="flex min-w-0 items-center gap-2.5 rounded-xl bg-light-600/80 px-3 py-2 transition-colors hover:bg-primary-100">
                <Initials name={name} className="h-7 w-7 text-[10px]" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-[13px] font-body font-medium text-grey-900">{name}</span>
                  <span className={cn("flex items-center gap-1 truncate text-[10px] font-body", cfg.color)}>
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
                    {cfg.label} <span className="text-grey-400">· {timeAgoShort(q.updatedAt)}</span>
                  </span>
                </span>
                <span className="shrink-0 font-number text-xs font-semibold text-grey-900">{formatInr(amountOf(q))}</span>
              </Link>
            );
          })}
        </div>
      )}
    </MosaicTile>
  );
}

export function AlertsTile({ className }: { className?: string }) {
  const { rows } = useNotificationRows();
  const unread = rows.filter((r) => r.unread);
  const errors = unread.filter((r) => r.kind === "app-error").length;
  const cats = TABS.filter((t) => t.key !== "all")
    .map((t) => ({ label: t.label, n: unread.filter((r) => inTab(r, t.key)).length }))
    .filter((c) => c.n > 0);
  const week = lastNDays(7).map(({ key, date }) => ({
    label: date.toLocaleDateString("en-IN", { weekday: "short" }),
    value: rows.filter((r) => localDayKey(r.createdAt) === key).length,
  }));
  return (
    <MosaicTile icon={Bell} title="Alerts" tone="bg-white" className={className} action={<button type="button" onClick={() => notificationPanelStore.set(true)} className={linkCls}>Open</button>}>
      <div className="flex items-baseline gap-2">
        <span className="font-heading text-3xl font-semibold leading-none text-grey-900">{unread.length}</span>
        <span className="text-xs font-body text-grey-500">unread</span>
        {errors > 0 && (
          <Link href="/admin/logs?tab=errors" className="ml-auto flex items-center gap-1 rounded-full bg-error-transparent px-2 py-0.5 text-[10px] font-body font-medium text-error hover:underline">
            <AlertTriangle className="h-3 w-3" />
            <span className="font-number">{errors}</span>
          </Link>
        )}
      </div>
      <div className="flex flex-wrap gap-1">
        {cats.map((c) => (
          <span key={c.label} className="rounded-full bg-light-600 px-2 py-0.5 text-[10px] font-body text-grey-600">
            {c.label} <span className="font-number font-semibold text-grey-900">{c.n}</span>
          </span>
        ))}
      </div>
      <MiniBars data={week} height={36} tone="bg-primary-300" axis className="mt-auto" />
    </MosaicTile>
  );
}

export function ActivityTile({ className }: { className?: string }) {
  const all = useActivityItems();
  const trend = lastNDays(14).map(({ key, date }) => ({
    label: date.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }),
    value: all.filter((i) => localDayKey(i.timestamp) === key).length,
  }));
  const latest = all[0];
  return (
    <MosaicTile icon={Activity} title="Activity" tone="bg-white" className={className} action={<span className="text-[10px] font-body text-grey-400">14 days</span>}>
      <Sparkline data={trend} height={64} />
      {latest && (
        <p className="mt-auto truncate text-[11px] font-body text-grey-600">
          <span className="font-semibold text-grey-900">{latest.title}</span> · {latest.subtitle}
          <span className="text-grey-400"> · {latest.time}</span>
        </p>
      )}
    </MosaicTile>
  );
}

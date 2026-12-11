import type { Quote } from "./models/quote";
import type { Customer } from "./models/customer";
import { statusConfig, type StatusKey } from "./status";
import { istDateString } from "./attendance-config";

export type FeedTask = {
  id: string;
  title: string;
  assigneeId: string;
  createdById: string;
  completed: boolean;
  createdAt?: string;
  completedAt?: string | null;
  dueDate?: string;
};
type FeedQuote = Pick<Quote, "id" | "quoteNumber" | "status" | "updatedAt" | "customerId">;
type FeedCustomer = Pick<Customer, "id" | "name" | "stage" | "lastActivity">;

export type VirtualNotification = {
  id: string;
  kind: "stale-quote" | "quote-status" | "new-lead" | "task-assigned" | "task-completed" | "task-due";
  message: string;
  createdAt: string;
  href?: string;
  customerId?: string;
  taskId?: string;
};

const STALE_STATUSES: StatusKey[] = ["draft", "approved"];
const STALE_DAYS = 7;
const RECENT_DAYS = 3;

function daysSince(iso: string) {
  return Math.floor((Date.now() - new Date(iso).getTime()) / (1000 * 60 * 60 * 24));
}

export function getVirtualNotifications(
  quotes: FeedQuote[],
  customers: FeedCustomer[],
  customerName: (id: string | null) => string,
  tasks: FeedTask[] = [],
  currentUserId: string = "",
  userName: (id: string) => string = () => ""
): VirtualNotification[] {
  const staleQuotes: VirtualNotification[] = quotes
    .filter((q) => STALE_STATUSES.includes(q.status) && daysSince(q.updatedAt) >= STALE_DAYS)
    .map((q) => ({
      id: `stale-${q.id}`,
      kind: "stale-quote",
      message: `${q.quoteNumber} (${customerName(q.customerId)}) has had no activity in ${daysSince(q.updatedAt)} days`,
      createdAt: q.updatedAt,
      href: `/quotes/new?id=${q.id}`,
      customerId: q.customerId ?? undefined,
    }));

  const statusChanges: VirtualNotification[] = quotes
    .filter((q) => q.status !== "draft" && daysSince(q.updatedAt) <= RECENT_DAYS)
    .map((q) => ({
      id: `status-${q.id}-${q.status}`,
      kind: "quote-status",
      message: `${q.quoteNumber} (${customerName(q.customerId)}) marked ${statusConfig[q.status]?.label ?? q.status}`,
      createdAt: q.updatedAt,
      href: `/quotes/new?id=${q.id}`,
      customerId: q.customerId ?? undefined,
    }));

  const newLeads: VirtualNotification[] = customers
    .filter((c) => (c.stage === "upcoming-inquiry" || c.stage === "website-inquiry") && daysSince(c.lastActivity) <= RECENT_DAYS)
    .map((c) => ({
      id: `lead-${c.id}`,
      kind: "new-lead",
      message: `New lead: ${c.name}`,
      createdAt: c.lastActivity,
      customerId: c.id,
    }));

  const taskAssigned: VirtualNotification[] = currentUserId
    ? tasks
        .filter(
          (t) =>
            t.assigneeId === currentUserId &&
            t.createdById !== currentUserId &&
            !t.completed &&
            !!t.createdAt &&
            daysSince(t.createdAt) <= RECENT_DAYS
        )
        .map((t) => ({
          id: `task-assigned-${t.id}`,
          kind: "task-assigned" as const,
          message: `${userName(t.createdById)} assigned you: ${t.title}`,
          createdAt: t.createdAt as string,
          href: "/crm",
          taskId: t.id,
        }))
    : [];

  const taskCompleted: VirtualNotification[] = currentUserId
    ? tasks
        .filter(
          (t) =>
            t.createdById === currentUserId &&
            t.assigneeId !== currentUserId &&
            t.completed &&
            t.completedAt &&
            daysSince(t.completedAt) <= RECENT_DAYS
        )
        .map((t) => ({
          id: `task-completed-${t.id}`,
          kind: "task-completed",
          message: `${userName(t.assigneeId)} completed: ${t.title}`,
          createdAt: t.completedAt as string,
          href: "/crm",
          taskId: t.id,
        }))
    : [];

  const today = istDateString();
  const taskDue: VirtualNotification[] = currentUserId
    ? tasks
        .filter((t) => t.assigneeId === currentUserId && !t.completed && !!t.dueDate && t.dueDate <= today)
        .map((t) => {
          const due = t.dueDate as string;
          const overdue = due < today;
          return {
            id: `task-due-${t.id}-${due}${overdue ? "-late" : ""}`,
            kind: "task-due" as const,
            message: overdue ? `Overdue since ${due.split("-").reverse().join("/")}: ${t.title}` : `Due today: ${t.title}`,
            createdAt: overdue ? `${due}T09:00:00+05:30` : `${today}T09:00:00+05:30`,
            href: "/crm",
            taskId: t.id,
          };
        })
    : [];

  return [...staleQuotes, ...statusChanges, ...newLeads, ...taskAssigned, ...taskCompleted, ...taskDue].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

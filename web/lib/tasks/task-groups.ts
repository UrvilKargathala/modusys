import type { Task } from "@/lib/store/tasks-store";
import type { TaskPriority } from "@shared/constants/priority";
import { taskDue, type TaskDue } from "@shared/crm-kpis";

export type TaskGroup = { key: string; label: string; tasks: Task[]; late: number };

const RANK: Record<TaskPriority, number> = { urgent: 0, high: 1, normal: 2, low: 3 };
const DUE_GROUPS: { key: TaskDue; label: string }[] = [
  { key: "overdue", label: "Overdue" },
  { key: "today", label: "Today" },
  { key: "upcoming", label: "Upcoming" },
  { key: "none", label: "No date" },
];

const newest = (a?: string | null, b?: string | null) => (b ?? "").localeCompare(a ?? "");

const mostUrgent = (a: Task, b: Task) =>
  Number(!a.dueDate) - Number(!b.dueDate) ||
  a.dueDate.localeCompare(b.dueDate) ||
  RANK[a.priority] - RANK[b.priority] ||
  newest(a.createdAt, b.createdAt);

const lateIn = (tasks: Task[], now: Date) => tasks.filter((t) => taskDue(t.dueDate, now) === "overdue").length;

export function groupByDue(pending: Task[], now: Date): TaskGroup[] {
  return DUE_GROUPS.map(({ key, label }) => {
    const tasks = pending.filter((t) => taskDue(t.dueDate, now) === key).sort(mostUrgent);
    return { key, label, tasks, late: key === "overdue" ? tasks.length : 0 };
  }).filter((g) => g.tasks.length > 0);
}

export function groupByPerson(pending: Task[], nameOf: (userId: string) => string, now: Date): TaskGroup[] {
  return [...new Set(pending.map((t) => t.assigneeId))]
    .map((id) => {
      const tasks = pending.filter((t) => t.assigneeId === id).sort(mostUrgent);
      return { key: id, label: nameOf(id), tasks, late: lateIn(tasks, now) };
    })
    .sort((a, b) => b.tasks.length - a.tasks.length || a.label.localeCompare(b.label));
}

export const newestDone = (tasks: Task[]) => [...tasks].sort((a, b) => newest(a.completedAt, b.completedAt));

export function matchesSearch(query: string, ...texts: (string | undefined)[]) {
  const text = texts.join(" ").toLowerCase();
  return query.toLowerCase().split(/\s+/).every((word) => text.includes(word));
}

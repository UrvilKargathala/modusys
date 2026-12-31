import type { Task } from "@/lib/store/tasks-store";
import type { TaskPriority } from "@shared/constants/priority";
import { taskDue } from "@shared/crm-kpis";

export type TaskView = "todo" | "late" | "today" | "done";
export type TaskGroup = { key: string; label: string; tasks: Task[]; late: number };

const RANK: Record<TaskPriority, number> = { urgent: 0, high: 1, normal: 2, low: 3 };
const newest = (a?: string | null, b?: string | null) => (b ?? "").localeCompare(a ?? "");

const mostUrgent = (a: Task, b: Task) =>
  Number(!a.dueDate) - Number(!b.dueDate) ||
  a.dueDate.localeCompare(b.dueDate) ||
  RANK[a.priority] - RANK[b.priority] ||
  newest(a.createdAt, b.createdAt);

const lateIn = (tasks: Task[], now: Date) => tasks.filter((t) => inView(t, "late", now)).length;

export function inView(task: Task, view: TaskView, now: Date) {
  if (view === "done" || task.completed) return view === "done" && task.completed;
  const due = taskDue(task.dueDate, now);
  return view === "todo" || due === (view === "late" ? "overdue" : "today");
}

export function groupToDo(pending: Task[], now: Date): TaskGroup[] {
  const sorted = [...pending].sort(mostUrgent);
  const isFirst = (t: Task) => inView(t, "late", now) || inView(t, "today", now);
  const first = sorted.filter(isFirst);
  const rest = sorted.filter((t) => !isFirst(t));
  return [
    { key: "first", label: "Do first", tasks: first, late: lateIn(first, now) },
    { key: "rest", label: first.length > 0 ? "Everything else" : "To do", tasks: rest, late: 0 },
  ].filter((g) => g.tasks.length > 0);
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

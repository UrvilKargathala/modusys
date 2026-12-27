import { istDateString } from "./attendance-config";

export const QUIET_DAYS = 30;
export const DUE_SOON_DAYS = 2;
const CLOSED_STAGES = ["site-completed", "cancel-order"];

export const isOpenStage = (stage: string) => !CLOSED_STAGES.includes(stage);

export const daysQuiet = (lastUpdate: Date, now: Date) => Math.floor((now.getTime() - lastUpdate.getTime()) / 86_400_000);

export const quietCustomerIds = (customers: { id: string; stage: string; lastUpdate: Date }[], now: Date) =>
  customers.filter((c) => isOpenStage(c.stage) && daysQuiet(c.lastUpdate, now) >= QUIET_DAYS).map((c) => c.id);

export function taskDue(task: { completed: boolean; dueDate: string }, now: Date): "overdue" | "soon" | null {
  if (task.completed || !task.dueDate) return null;
  const today = istDateString(now);
  if (task.dueDate < today) return "overdue";
  const limit = istDateString(new Date(now.getTime() + DUE_SOON_DAYS * 86_400_000));
  return task.dueDate <= limit ? "soon" : null;
}

export const isThisMonth = (iso: string, now: Date) => istDateString(iso).slice(0, 7) === istDateString(now).slice(0, 7);

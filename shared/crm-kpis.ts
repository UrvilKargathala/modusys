import { istDateString } from "./attendance-config";

export const QUIET_DAYS = 30;
const CLOSED_STAGES = ["site-completed", "cancel-order"];

export const isOpenStage = (stage: string) => !CLOSED_STAGES.includes(stage);

export const daysQuiet = (lastUpdate: Date, now: Date) => Math.floor((now.getTime() - lastUpdate.getTime()) / 86_400_000);

export const quietCustomerIds = (customers: { id: string; stage: string; lastUpdate: Date }[], now: Date) =>
  customers.filter((c) => isOpenStage(c.stage) && daysQuiet(c.lastUpdate, now) >= QUIET_DAYS).map((c) => c.id);

export type TaskDue = "overdue" | "today" | "upcoming" | "none";

export function taskDue(dueDate: string, now: Date): TaskDue {
  if (!dueDate) return "none";
  const today = istDateString(now);
  if (dueDate === today) return "today";
  return dueDate < today ? "overdue" : "upcoming";
}

export const isThisMonth = (iso: string, now: Date) => istDateString(iso).slice(0, 7) === istDateString(now).slice(0, 7);

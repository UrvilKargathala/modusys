import { dmy } from "@/components/crm/services/service-date";
import { istDateString } from "@shared/attendance-config";

const DAY = 86_400_000;

export const dayFromToday = (days: number, now = new Date()) => istDateString(new Date(now.getTime() + days * DAY));

const daysFromToday = (date: string, now: Date) => Math.round((Date.parse(date) - Date.parse(istDateString(now))) / DAY);

export function agoText(createdAt: string, now: Date): string {
  const days = -daysFromToday(istDateString(new Date(createdAt)), now);
  if (days <= 0) return "today";
  return days === 1 ? "yesterday" : `${days} days ago`;
}

export function dueText(dueDate: string, now: Date): string {
  const days = daysFromToday(dueDate, now);
  if (days < 0) return days === -1 ? "1 day late" : `${-days} days late`;
  if (days === 0) return "Today";
  return days === 1 ? "Tomorrow" : dmy(dueDate);
}

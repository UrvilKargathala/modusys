import { dmy } from "@/components/crm/services/service-date";
import { istDateString } from "@shared/attendance-config";

const DAY = 86_400_000;

export const dayFromToday = (days: number, now = new Date()) => istDateString(new Date(now.getTime() + days * DAY));

export function dueText(dueDate: string, now: Date): string {
  const days = Math.round((Date.parse(dueDate) - Date.parse(istDateString(now))) / DAY);
  if (days < 0) return days === -1 ? "1 day late" : `${-days} days late`;
  if (days === 0) return "Today";
  return days === 1 ? "Tomorrow" : dmy(dueDate);
}

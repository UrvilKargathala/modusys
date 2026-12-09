export const STANDARD_START = { hour: 10, minute: 0 };
export const STANDARD_END = { hour: 18, minute: 30 };
export const LATE_GRACE_MINUTES = 15;
export const HALF_DAY_THRESHOLD_MINUTES = 4.5 * 60;
export const TOTAL_WORK_MINUTES = 8.5 * 60;
export const ATTENDANCE_TIMEZONE = "Asia/Kolkata";

export type DayStatus = "IN_PROGRESS" | "HALF_DAY" | "FULL_DAY";

export const LEAVE_TYPES = [
  { value: "SICK", label: "Sick" },
  { value: "CASUAL", label: "Casual" },
  { value: "ANNUAL", label: "Annual" },
  { value: "COMP_OFF", label: "Comp Off" },
  { value: "MATERNITY", label: "Maternity" },
  { value: "PATERNITY", label: "Paternity" },
  { value: "UNPAID", label: "Unpaid" },
  { value: "OTHER", label: "Other" },
] as const;

export type LeaveTypeValue = (typeof LEAVE_TYPES)[number]["value"];
export const LEAVE_TYPE_VALUES = LEAVE_TYPES.map((t) => t.value) as LeaveTypeValue[];
export const LEAVE_STATUSES = ["PENDING", "APPROVED", "REJECTED", "CANCELLED"] as const;
export type LeaveStatus = (typeof LEAVE_STATUSES)[number];

export function istParts(d: Date): { hour: number; minute: number; day: number; weekday: number } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    day: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const map: Record<string, string> = {};
  for (const p of parts) map[p.type] = p.value;
  const weekdayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return {
    hour: Number(map.hour),
    minute: Number(map.minute),
    day: Number(map.day),
    weekday: weekdayMap[map.weekday] ?? 0,
  };
}

export function istDateString(d: Date | string = new Date()): string {
  const date = typeof d === "string" ? new Date(d) : d;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) map[p.type] = p.value;
  return `${map.year}-${map.month}-${map.day}`;
}

export function istMidnight(from: Date | string = new Date()): Date {
  return new Date(`${istDateString(from)}T00:00:00Z`);
}

export function isLate(checkIn: Date | null | undefined): boolean {
  return computeLateMinutes(checkIn) > 0;
}

export function computeLateMinutes(checkIn: Date | null | undefined): number {
  if (!checkIn) return 0;
  const { hour, minute } = istParts(checkIn);
  const mins = hour * 60 + minute;
  const cutoff = STANDARD_START.hour * 60 + STANDARD_START.minute + LATE_GRACE_MINUTES;
  const diff = mins - cutoff;
  return diff > 0 ? diff : 0;
}

export function isEarlyExit(checkOut: Date | null | undefined): boolean {
  return computeEarlyExitMinutes(checkOut) > 0;
}

export function computeEarlyExitMinutes(checkOut: Date | null | undefined): number {
  if (!checkOut) return 0;
  const { hour, minute } = istParts(checkOut);
  const mins = hour * 60 + minute;
  const cutoff = STANDARD_END.hour * 60 + STANDARD_END.minute;
  const diff = cutoff - mins;
  return diff > 0 ? diff : 0;
}

export function workingMinutes(checkIn: Date | null | undefined, checkOut: Date | null | undefined): number {
  if (!checkIn || !checkOut) return 0;
  const diff = Math.floor((checkOut.getTime() - checkIn.getTime()) / 60_000);
  return diff > 0 ? diff : 0;
}

export function computeDayStatus(
  checkIn: Date | null | undefined,
  checkOut: Date | null | undefined
): DayStatus {
  if (!checkIn) return "IN_PROGRESS";
  if (!checkOut) return "IN_PROGRESS";
  const mins = workingMinutes(checkIn, checkOut);
  return mins < HALF_DAY_THRESHOLD_MINUTES ? "HALF_DAY" : "FULL_DAY";
}

export function formatWorkingHours(minutes: number | null | undefined): string {
  if (minutes == null || minutes <= 0) return "0h 0m";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}h ${m}m`;
}

export function isWeekend(d: Date): boolean {
  const { weekday } = istParts(d);
  return weekday === 0 || weekday === 6;
}

export function weekdaysBetween(from: Date, to: Date): number {
  const start = istMidnight(from);
  const end = istMidnight(to);
  if (start > end) return 0;
  let count = 0;
  const cur = new Date(start);
  while (cur <= end) {
    if (!isWeekend(cur)) count++;
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return count;
}

export const REPORT_HIDDEN_NAMES = ["Chirag Patel", "Soham Patel", "Henil Patel", "Infinite Automation"];

export function reportRange(sp: { from?: string; to?: string; preset?: string }): { fromDate: Date; toDate: Date } {
  const today = istMidnight();
  const todayYmd = istDateString();
  const [y, m] = todayYmd.split("-").map(Number);
  if (sp.preset === "week") {
    const dayOfWeek = new Date(`${todayYmd}T00:00:00Z`).getUTCDay();
    const fromDate = new Date(today);
    fromDate.setUTCDate(fromDate.getUTCDate() + (dayOfWeek === 0 ? -6 : 1 - dayOfWeek));
    return { fromDate, toDate: today };
  }
  if (sp.preset === "last-month") {
    return {
      fromDate: istMidnight(new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 10)),
      toDate: istMidnight(new Date(Date.UTC(y, m - 1, 0)).toISOString().slice(0, 10)),
    };
  }
  if (sp.from && sp.to) return { fromDate: istMidnight(sp.from), toDate: istMidnight(sp.to) };
  return { fromDate: istMidnight(`${y}-${String(m).padStart(2, "0")}-01`), toDate: today };
}

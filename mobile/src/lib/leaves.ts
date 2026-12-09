import { LEAVE_TYPES } from '@shared/attendance-config';
import type { Leave } from '../api/leaves';
import { formatDate } from './format';

export { LEAVE_TYPES };

const day = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));

export function weekdaysBetween(from: string, to: string): number {
  if (!from || !to || to < from) return 0;
  let n = 0;
  for (let t = day(from); t <= day(to); t += 86_400_000) {
    const wd = new Date(t).getUTCDay();
    if (wd !== 0 && wd !== 6) n++;
  }
  return n;
}

export function leaveDays(from: string, to: string, halfDay: boolean): number {
  if (halfDay) return from ? 0.5 : 0;
  return weekdaysBetween(from, to || from);
}

export function leaveTypeLabel(l: Pick<Leave, 'leaveType' | 'customLeaveType'>): string {
  if (l.leaveType === 'OTHER' && l.customLeaveType) return l.customLeaveType;
  return LEAVE_TYPES.find((t) => t.value === l.leaveType)?.label ?? l.leaveType;
}

export function leaveWhen(l: Pick<Leave, 'fromDate' | 'toDate' | 'totalDays' | 'isHalfDay' | 'halfDayType'>): string {
  const from = formatDate(l.fromDate.slice(0, 10));
  const to = formatDate(l.toDate.slice(0, 10));
  if (l.isHalfDay) return `${from} · ${l.halfDayType === 'SECOND_HALF' ? 'Second' : 'First'} half`;
  const days = `${l.totalDays} day${l.totalDays === 1 ? '' : 's'}`;
  return from === to ? `${from} · ${days}` : `${from} – ${to} · ${days}`;
}

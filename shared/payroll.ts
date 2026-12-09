import { istDateString, istParts } from "./attendance-config";

export type PayrollEmployee = {
  id: string;
  name: string;
  employeeNumber: string | null;
  scheduleStart: string | null;
  scheduleEnd: string | null;
  requiredDailyMinutes: number | null;
  breakMinutes: number | null;
  lateGraceMinutes: number | null;
  weeklyOffDays: number[];
  observesHolidays: boolean;
  hourlyRate: number | null;
  overtimeEnabled: boolean;
  overtimeMultiplier: number | null;
  monthlySalary?: number | null;
  trackFrom?: string | null;
};
export type PayrollRecord = { id: string; date: string; checkIn: Date; checkOut: Date | null; overtimeApproved: boolean; realCheckIn?: Date; realCheckOut?: Date | null; editCheckIn?: Date | null; editCheckOut?: Date | null };
export type PayrollLeave = { from: string; to: string; isHalfDay: boolean; label: string };
export type PayrollAdjustment = { kind: "ADDITION" | "DEDUCTION"; amount: number };

export type DayStatus = "PRESENT" | "IN_PROGRESS" | "MISSING_CHECKOUT" | "INVALID" | "LEAVE" | "ABSENT" | "OFF" | "OFF_WORKED" | "UPCOMING" | "BEFORE_START";
export type PayrollDay = {
  date: string;
  weekday: number;
  scheduled: boolean;
  offReason: "WEEKLY_OFF" | "HOLIDAY" | null;
  holidayName: string | null;
  status: DayStatus;
  leaveLabel: string | null;
  recordId: string | null;
  checkIn: Date | null;
  checkOut: Date | null;
  realCheckIn: Date | null;
  realCheckOut: Date | null;
  editCheckIn: Date | null;
  editCheckOut: Date | null;
  actualMinutes: number;
  breakMinutes: number;
  payableMinutes: number;
  lateMinutes: number;
  earlyMinutes: number;
  overtimeMinutes: number;
  overtimeApproved: boolean;
  rate: number | null;
  earned: number | null;
  realEarned: number | null;
  overtimePay: number | null;
};
export type PayrollIssue = "NO_SCHEDULE" | "NO_RATE";
export type PayrollSummary = {
  scheduledDays: number;
  presentDays: number;
  absentDays: number;
  leaveDays: number;
  offDays: number;
  requiredDailyMinutes: number | null;
  expectedMinutes: number | null;
  actualMinutes: number;
  payableMinutes: number;
  lateMinutes: number;
  lateDays: number;
  earlyMinutes: number;
  earlyDays: number;
  overtimeMinutes: number;
  approvedOvertimeMinutes: number;
  hourlyRate: number | null;
  expectedSalary: number | null;
  earnedSalary: number | null;
  overtimePay: number | null;
  additions: number;
  deductions: number;
  finalSalary: number | null;
  issues: PayrollIssue[];
  finalized?: { at: string; by: string | null };
};

const DAY = 86_400_000;
const money = (n: number) => Math.round(n * 100) / 100;
export function parseClock(s: string | null | undefined): number | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec((s ?? "").trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}
export const istMinuteOfDay = (d: Date) => {
  const { hour, minute } = istParts(d);
  return hour * 60 + minute;
};
export function eachDate(from: string, to: string): string[] {
  const out: string[] = [];
  for (let t = Date.parse(`${from}T00:00:00Z`), end = Date.parse(`${to}T00:00:00Z`); t <= end; t += DAY) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}
const weekdayOf = (ymd: string) => new Date(`${ymd}T00:00:00Z`).getUTCDay();

const breakSplit = (e: PayrollEmployee, sch: { required: number } | null, span: number) => {
  const brk = Math.max(0, e.breakMinutes ?? 0);
  const deduct = brk > 0 && span > (sch ? sch.required / 2 : brk) ? Math.min(brk, span) : 0;
  return { deduct, net: Math.max(0, span - deduct) };
};

export function scheduleOf(e: PayrollEmployee) {
  const start = parseClock(e.scheduleStart);
  const end = parseClock(e.scheduleEnd);
  const required = e.requiredDailyMinutes && e.requiredDailyMinutes > 0 ? e.requiredDailyMinutes : null;
  return start != null && end != null && end > start && required ? { start, end, required } : null;
}

export function lateEarly(e: PayrollEmployee, checkIn: Date | null, checkOut: Date | null): { lateMinutes: number; earlyMinutes: number } | null {
  const sch = scheduleOf(e);
  if (!sch) return null;
  const grace = Math.max(0, e.lateGraceMinutes ?? 0);
  const late = checkIn ? istMinuteOfDay(checkIn) - sch.start : 0;
  const early = checkOut ? sch.end - istMinuteOfDay(checkOut) : 0;
  return { lateMinutes: late > grace ? late : 0, earlyMinutes: early > 0 ? early : 0 };
}

export function computePayroll(
  e: PayrollEmployee,
  opts: { from: string; to: string; records: PayrollRecord[]; leaves: PayrollLeave[]; holidays: { date: string; name: string }[]; adjustments: PayrollAdjustment[]; today?: string },
): { days: PayrollDay[]; summary: PayrollSummary } {
  const today = opts.today ?? istDateString();
  const sch = scheduleOf(e);
  const rate = e.hourlyRate != null && e.hourlyRate > 0 ? e.hourlyRate : null;
  const multiplier = e.overtimeMultiplier != null && e.overtimeMultiplier > 0 ? e.overtimeMultiplier : 1;
  const issues: PayrollIssue[] = [];
  if (!sch) issues.push("NO_SCHEDULE");
  if (rate == null) issues.push("NO_RATE");
  const byDate = new Map(opts.records.map((r) => [r.date, r]));
  const holidayOn = new Map(opts.holidays.map((h) => [h.date, h.name]));
  const off = new Set(e.weeklyOffDays);
  const leaveOn = (d: string) => opts.leaves.find((l) => l.from <= d && l.to >= d) ?? null;

  const days: PayrollDay[] = [];
  const s = { scheduledDays: 0, presentDays: 0, absentDays: 0, leaveDays: 0, offDays: 0, actualMinutes: 0, payableMinutes: 0, lateMinutes: 0, lateDays: 0, earlyMinutes: 0, earlyDays: 0, overtimeMinutes: 0, approvedOvertimeMinutes: 0 };
  for (const date of eachDate(opts.from, opts.to)) {
    const weekday = weekdayOf(date);
    const holidayName = e.observesHolidays ? (holidayOn.get(date) ?? null) : null;
    const offReason = holidayName ? "HOLIDAY" : off.has(weekday) ? "WEEKLY_OFF" : null;
    const r = byDate.get(date) ?? null;
    const beforeStart = !r && !!e.trackFrom && date < e.trackFrom;
    const scheduled = !offReason && !beforeStart;
    const leave = scheduled ? leaveOn(date) : null;
    const day: PayrollDay = { date, weekday, scheduled, offReason, holidayName, status: "UPCOMING", leaveLabel: leave?.label ?? null, recordId: r?.id ?? null, checkIn: r?.checkIn ?? null, checkOut: r?.checkOut ?? null, realCheckIn: r ? (r.realCheckIn ?? r.checkIn) : null, realCheckOut: r ? (r.realCheckOut === undefined ? r.checkOut : r.realCheckOut) : null, editCheckIn: r?.editCheckIn ?? null, editCheckOut: r?.editCheckOut ?? null, actualMinutes: 0, breakMinutes: 0, payableMinutes: 0, lateMinutes: 0, earlyMinutes: 0, overtimeMinutes: 0, overtimeApproved: r?.overtimeApproved ?? false, rate: null, earned: null, realEarned: null, overtimePay: null };
    if (scheduled) s.scheduledDays++;
    else if (!beforeStart) s.offDays++;

    if (r && r.checkOut && r.checkOut.getTime() <= r.checkIn.getTime()) {
      day.status = "INVALID";
    } else if (r && !r.checkOut) {
      day.status = date === today ? "IN_PROGRESS" : "MISSING_CHECKOUT";
      if (scheduled && sch) {
        const le = lateEarly(e, r.checkIn, null)!;
        day.lateMinutes = le.lateMinutes;
      }
    } else if (r && r.checkOut) {
      const span = Math.floor((r.checkOut.getTime() - r.checkIn.getTime()) / 60_000);
      const { deduct, net } = breakSplit(e, sch, span);
      day.actualMinutes = Math.max(0, span);
      day.breakMinutes = deduct;
      if (scheduled) {
        day.status = "PRESENT";
        if (sch) {
          const le = lateEarly(e, r.checkIn, r.checkOut)!;
          day.lateMinutes = le.lateMinutes;
          day.earlyMinutes = le.earlyMinutes;
          day.payableMinutes = Math.min(net, sch.required);
          day.overtimeMinutes = Math.max(0, net - sch.required);
        }
      } else {
        day.status = "OFF_WORKED";
        day.overtimeMinutes = net;
      }
    } else if (beforeStart) {
      day.status = "BEFORE_START";
    } else if (!scheduled) {
      day.status = "OFF";
    } else if (leave) {
      day.status = "LEAVE";
    } else {
      day.status = date > today ? "UPCOMING" : "ABSENT";
    }

    if (day.status === "PRESENT" || day.status === "IN_PROGRESS" || day.status === "MISSING_CHECKOUT" || day.status === "INVALID") if (scheduled) s.presentDays++;
    if (day.status === "ABSENT") s.absentDays++;
    if (day.status === "LEAVE") s.leaveDays += leave?.isHalfDay ? 0.5 : 1;
    if (r && leave?.isHalfDay) s.leaveDays += 0.5;
    s.actualMinutes += day.actualMinutes;
    s.payableMinutes += day.payableMinutes;
    s.lateMinutes += day.lateMinutes;
    if (day.lateMinutes > 0) s.lateDays++;
    s.earlyMinutes += day.earlyMinutes;
    if (day.earlyMinutes > 0) s.earlyDays++;
    s.overtimeMinutes += day.overtimeMinutes;
    if (day.overtimeApproved) s.approvedOvertimeMinutes += day.overtimeMinutes;
    const paid = rate != null && sch != null;
    day.rate = paid ? rate : null;
    day.earned = paid ? (day.payableMinutes / 60) * rate! : null;
    const realSpan = day.realCheckIn && day.realCheckOut && day.realCheckOut > day.realCheckIn ? Math.floor((day.realCheckOut.getTime() - day.realCheckIn.getTime()) / 60_000) : 0;
    day.realEarned = paid ? ((scheduled && sch && realSpan ? Math.min(breakSplit(e, sch, realSpan).net, sch.required) : 0) / 60) * rate! : null;
    day.overtimePay = paid ? (e.overtimeEnabled && day.overtimeApproved ? (day.overtimeMinutes / 60) * rate! * multiplier : 0) : null;
    days.push(day);
  }

  const additions = money(opts.adjustments.filter((a) => a.kind === "ADDITION").reduce((n, a) => n + a.amount, 0));
  const deductions = money(opts.adjustments.filter((a) => a.kind === "DEDUCTION").reduce((n, a) => n + a.amount, 0));
  const expectedMinutes = sch ? s.scheduledDays * sch.required : null;
  const earnedSalary = rate != null && sch ? money((s.payableMinutes / 60) * rate) : null;
  const overtimePay = rate != null && sch ? (e.overtimeEnabled ? money((s.approvedOvertimeMinutes / 60) * rate * multiplier) : 0) : null;
  return {
    days,
    summary: {
      ...s,
      requiredDailyMinutes: sch?.required ?? null,
      expectedMinutes,
      hourlyRate: rate,
      expectedSalary: rate != null && expectedMinutes != null ? money((expectedMinutes / 60) * rate) : null,
      earnedSalary,
      overtimePay,
      additions,
      deductions,
      finalSalary: earnedSalary != null && overtimePay != null ? money(earnedSalary + overtimePay + additions - deductions) : null,
      issues,
    },
  };
}

export function workingDaysInMonth(e: PayrollEmployee, period: string, holidays: { date: string }[]): number {
  const { from, to } = monthRange(period);
  const off = new Set(e.weeklyOffDays);
  const hol = new Set(e.observesHolidays ? holidays.map((h) => h.date) : []);
  return eachDate(from, to).filter((d) => !off.has(weekdayOf(d)) && !hol.has(d)).length;
}

export function rateForMonth(e: PayrollEmployee, period: string, holidays: { date: string }[]): number | null {
  if (e.monthlySalary == null || e.monthlySalary <= 0) return e.hourlyRate;
  const sch = scheduleOf(e);
  const days = workingDaysInMonth(e, period, holidays);
  return sch && days ? e.monthlySalary / ((days * sch.required) / 60) : null;
}

export function sumSummaries(list: PayrollSummary[]): PayrollSummary {
  const add = (k: keyof PayrollSummary) => list.reduce((n, x) => n + (Number(x[k]) || 0), 0);
  const addNullable = (k: "expectedMinutes" | "expectedSalary" | "earnedSalary" | "overtimePay" | "finalSalary") => (list.some((x) => x[k] == null) ? null : money(list.reduce((n, x) => n + (x[k] as number), 0)));
  const rates = [...new Set(list.map((x) => x.hourlyRate))];
  const daily = [...new Set(list.map((x) => x.requiredDailyMinutes))];
  return {
    scheduledDays: add("scheduledDays"), presentDays: add("presentDays"), absentDays: add("absentDays"), leaveDays: add("leaveDays"), offDays: add("offDays"),
    requiredDailyMinutes: daily.length === 1 ? daily[0] : null,
    expectedMinutes: addNullable("expectedMinutes"),
    actualMinutes: add("actualMinutes"), payableMinutes: add("payableMinutes"), lateMinutes: add("lateMinutes"), lateDays: add("lateDays"), earlyMinutes: add("earlyMinutes"), earlyDays: add("earlyDays"),
    overtimeMinutes: add("overtimeMinutes"), approvedOvertimeMinutes: add("approvedOvertimeMinutes"),
    hourlyRate: rates.length === 1 ? rates[0] : null,
    expectedSalary: addNullable("expectedSalary"), earnedSalary: addNullable("earnedSalary"), overtimePay: addNullable("overtimePay"),
    additions: money(add("additions")), deductions: money(add("deductions")), finalSalary: addNullable("finalSalary"),
    issues: [...new Set(list.flatMap((x) => x.issues))],
  };
}

export function monthsIn(from: string, to: string): string[] {
  const out: string[] = [];
  for (let [y, m] = from.slice(0, 7).split("-").map(Number); `${y}-${String(m).padStart(2, "0")}` <= to.slice(0, 7); m === 12 ? ((m = 1), y++) : m++) out.push(`${y}-${String(m).padStart(2, "0")}`);
  return out;
}
export function monthRange(period: string): { from: string; to: string } {
  const [y, m] = period.split("-").map(Number);
  return { from: `${period}-01`, to: new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10) };
}

export type PayrollView = "day" | "month" | "year";
export function periodRange(view: string | undefined, value: string | undefined, today = istDateString()): { view: PayrollView; value: string; from: string; to: string } {
  if (view === "day") {
    const v = /^\d{4}-\d{2}-\d{2}$/.test(value ?? "") ? value! : today;
    return { view, value: v, from: v, to: v };
  }
  if (view === "year") {
    const v = /^\d{4}$/.test(value ?? "") ? value! : today.slice(0, 4);
    return { view, value: v, from: `${v}-01-01`, to: `${v}-12-31` };
  }
  const v = /^\d{4}-(0[1-9]|1[0-2])$/.test(value ?? "") ? value! : today.slice(0, 7);
  return { view: "month", value: v, ...monthRange(v) };
}

export function payrollRange(sp: { from?: string; to?: string; date?: string; value?: string }, today = istDateString()): { from: string; to: string; month: string | null; error?: string } {
  const day = (v?: string) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v ?? "");
    if (!m) return null;
    const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
    return new Date(t).toISOString().slice(0, 10) === v ? t : null;
  };
  const a = day(sp.from);
  const b = day(sp.to);
  let error: string | undefined;
  let r: { from: string; to: string };
  if (a !== null && b !== null && b >= a && (b - a) / 86400000 <= 400) r = { from: sp.from!, to: sp.to! };
  else {
    if (sp.from || sp.to) error = a !== null && b !== null && b < a ? "To date is before From date, so this month is shown." : "Pick two dates up to 13 months apart, so this month is shown.";
    const p = periodRange("month", error ? today.slice(0, 7) : (sp.date ?? sp.value ?? "").slice(0, 7), today);
    r = { from: p.from, to: p.to };
  }
  const ym = r.from.slice(0, 7);
  return { ...r, month: r.from.endsWith("-01") && monthRange(ym).to === r.to ? ym : null, error };
}

export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
export const hoursText = (mins: number | null | undefined) => (mins == null ? "—" : `${Math.floor(mins / 60)}h ${String(Math.round(mins % 60)).padStart(2, "0")}m`);

export function holidayRanges(rows: { id: string; date: string; name: string }[]) {
  const out: { ids: string[]; start: string; end: string; name: string }[] = [];
  for (const h of rows) {
    const last = out[out.length - 1];
    const next = last && new Date(Date.parse(`${last.end}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
    if (last && last.name === h.name && next === h.date) Object.assign(last, { end: h.date, ids: [...last.ids, h.id] });
    else out.push({ ids: [h.id], start: h.date, end: h.date, name: h.name });
  }
  return out;
}

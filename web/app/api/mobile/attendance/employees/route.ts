import { NextResponse } from "next/server";
import { prisma } from "@backend/server/prisma";
import { requireRole } from "@backend/server/require-user";
import { getPayrollEmployees, toPayrollEmployee } from "@backend/server/payroll-data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireRole(["super-admin"]);
  if (auth.response) return auth.response;
  const [employees, holidays] = await Promise.all([getPayrollEmployees(), prisma.holiday.findMany({ orderBy: { date: "asc" } })]);
  return NextResponse.json({
    employees: employees.map((e) => {
      const pe = toPayrollEmployee(e);
      return {
        id: e.id, name: e.name, employeeNumber: e.employeeNumber, department: e.department, designation: e.designation,
        email: e.email, phone: e.phone, scheduleStart: e.scheduleStart, scheduleEnd: e.scheduleEnd,
        requiredDailyMinutes: e.requiredDailyMinutes, breakMinutes: e.breakMinutes, lateGraceMinutes: e.lateGraceMinutes,
        weeklyOffDays: pe.weeklyOffDays, savedWeeklyOffDays: e.weeklyOffDays, observesHolidays: e.observesHolidays,
        hourlyRate: pe.hourlyRate, monthlySalary: pe.monthlySalary, overtimeEnabled: e.overtimeEnabled, overtimeMultiplier: pe.overtimeMultiplier,
      };
    }),
    holidays: holidays.map((h) => ({ id: h.id, date: h.date.toISOString().slice(0, 10), name: h.name })),
  });
}

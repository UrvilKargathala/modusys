import { getManagedEmployeeIds } from "@backend/server/managed-employees";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@backend/server/require-user";
import { prisma } from "@backend/server/prisma";
import { istMidnight } from "@shared/attendance-config";
import { withAttendancePhotos } from "@backend/server/serialize";

export async function GET(req: NextRequest) {
  // Whole-team attendance: super admin only, same as the /attendance page.
  const me = await getSessionUser();
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (me.role !== "super-admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const dateParam = req.nextUrl.searchParams.get("date");
  const date = istMidnight(dateParam ?? new Date());

  const managedIds = await getManagedEmployeeIds();
  const records = await prisma.attendanceRecord.findMany({
    where: { date, employeeId: { in: managedIds } },
    include: {
      employee: {
        select: { id: true, name: true, department: true, designation: true, employeeNumber: true },
      },
    },
    orderBy: { checkIn: "asc" },
  });

  const totalEmployees = managedIds.length;
  const present = records.length;
  const absent = totalEmployees - present;
  const checkedOut = records.filter((r) => r.checkOut).length;
  const stillIn = present - checkedOut;

  return NextResponse.json({
    date: date.toISOString(),
    summary: { totalEmployees, present, absent, checkedOut, stillIn },
    records: records.map(withAttendancePhotos),
  });
}

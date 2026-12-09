import { getManagedEmployeeIds } from "@backend/server/managed-employees";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@backend/server/require-user";
import { prisma } from "@backend/server/prisma";
import { formatTime, getWorkingHours } from "@backend/server/attendance-utils";
import { istMidnight, istDateString } from "@shared/attendance-config";

function csvCell(v: unknown): string {
  let s = String(v ?? "");
  if (s !== "--:--" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export async function GET(req: NextRequest) {
  const me = await getSessionUser();
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (me.role !== "super-admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const searchParams = req.nextUrl.searchParams;
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  const fromDate = istMidnight(from ?? new Date());
  const toEndInclusive = istMidnight(to ?? new Date());
  toEndInclusive.setUTCDate(toEndInclusive.getUTCDate() + 1);

  const managedIds = await getManagedEmployeeIds();
  const records = await prisma.attendanceRecord.findMany({
    where: { date: { gte: fromDate, lt: toEndInclusive }, employeeId: { in: managedIds } },
    include: {
      employee: {
        select: { name: true, email: true, department: true, employeeNumber: true },
      },
    },
    orderBy: [{ date: "asc" }, { checkIn: "asc" }],
  });

  const csvRows = [
    "Date,Employee,Email,Department,Employee No,Check In,Check Out,Working Hours,Door,Credential,Source",
  ];

  for (const r of records) {
    csvRows.push(
      [
        istDateString(r.date),
        r.employee.name,
        r.employee.email || "",
        r.employee.department || "",
        r.employee.employeeNumber || "",
        formatTime(r.checkIn),
        formatTime(r.checkOut),
        getWorkingHours(r.checkIn, r.checkOut),
        r.doorName || "",
        r.credentialType || "",
        r.source,
      ]
        .map(csvCell)
        .join(",")
    );
  }

  return new NextResponse(csvRows.join("\n"), {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": `attachment; filename=attendance-${fromDate.toISOString().split("T")[0]}-to-${(to ?? new Date().toISOString().slice(0, 10))}.csv`,
    },
  });
}

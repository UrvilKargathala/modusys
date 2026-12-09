import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@backend/server/prisma";
import { getCurrentEmployee } from "@backend/server/current-employee";
import { logAudit } from "@backend/server/audit";
import { deleteKey } from "@backend/server/s3";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function DELETE(req: NextRequest, ctx: { params: Promise<{ recordId: string }> }) {
  const { user, employee } = await getCurrentEmployee();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { recordId } = await ctx.params;
  const url = new URL(req.url);
  const side = url.searchParams.get("side") === "checkOut" ? "checkOut" : "checkIn";

  const record = await prisma.photoAttendanceRecord.findUnique({ where: { id: recordId } });
  if (!record) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const isSuper = user.role === "super-admin";
  if (!isSuper && (!employee || employee.id !== record.employeeId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const photoKey = side === "checkOut" ? record.checkOutPhotoKey : record.checkInPhotoKey;
  if (!photoKey) return NextResponse.json({ error: "No photo on that side" }, { status: 404 });

  try {
    await deleteKey(photoKey);
  } catch {
  }
  if (side === "checkOut") {
    await prisma.photoAttendanceRecord.update({
      where: { id: recordId },
      data: { checkOutPhotoKey: null, checkOutPhotoUrl: null },
    });
  } else {
    if (record.checkOutPhotoKey) {
      try {
        await deleteKey(record.checkOutPhotoKey);
      } catch {
      }
    }
    await prisma.photoAttendanceRecord.delete({ where: { id: recordId } });
  }

  void logAudit({
    action: "ATTENDANCE_PHOTO_DELETED",
    actor: { id: user.id, email: user.email, name: user.name },
    target: { type: "ATTENDANCE", id: record.employeeId, label: `Deleted photo attendance photo (${side})` },
    details: { recordId, side },
    req,
  });

  return NextResponse.json({ ok: true });
}

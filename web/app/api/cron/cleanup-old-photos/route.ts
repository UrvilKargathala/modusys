import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@backend/server/prisma";
import { deleteKey } from "@backend/server/s3";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Weekly job (Coolify scheduled task) — deletes Photo Attendance photos older
// than 90 days. Drops the whole PhotoAttendanceRecord row (both photo URLs are
// its only reason to exist). Call with POST + "Authorization: Bearer $CRON_SECRET".
// Fails closed: with no CRON_SECRET configured nobody can run it.
function authorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

const BATCH = 200;

export async function POST(req: NextRequest) {
  if (!authorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const cutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
  // One batch per run keeps it inside maxDuration; the weekly schedule (or a
  // re-run) picks up whatever is left. `remaining` says whether to re-run.
  const rows = await prisma.photoAttendanceRecord.findMany({
    where: { date: { lt: cutoff } },
    select: { id: true, checkInPhotoKey: true, checkOutPhotoKey: true },
    orderBy: { date: "asc" },
    take: BATCH,
  });

  let deletedBlobs = 0;
  for (const r of rows) {
    // Both sides of the record — a missed check-out photo would be orphaned once the row is gone.
    for (const key of [r.checkInPhotoKey, r.checkOutPhotoKey]) {
      if (!key) continue;
      try {
        await deleteKey(key);
        deletedBlobs++;
      } catch {
        /* keep going — the DB delete still runs */
      }
    }
    await prisma.photoAttendanceRecord.delete({ where: { id: r.id } });
  }

  console.log(`[Modusys] cron:cleanup-old-photos — freed ${deletedBlobs} blob(s), removed ${rows.length} row(s), cutoff=${cutoff.toISOString()}`);
  const remaining = await prisma.photoAttendanceRecord.count({ where: { date: { lt: cutoff } } });
  return NextResponse.json({ ok: true, deletedBlobs, rowsRemoved: rows.length, remaining, cutoff: cutoff.toISOString() });
}

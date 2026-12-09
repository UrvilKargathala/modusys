import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@backend/server/prisma";
import { deleteKey } from "@backend/server/s3";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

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
  const rows = await prisma.photoAttendanceRecord.findMany({
    where: { date: { lt: cutoff } },
    select: { id: true, checkInPhotoKey: true, checkOutPhotoKey: true },
    orderBy: { date: "asc" },
    take: BATCH,
  });

  let deletedBlobs = 0;
  for (const r of rows) {
    for (const key of [r.checkInPhotoKey, r.checkOutPhotoKey]) {
      if (!key) continue;
      try {
        await deleteKey(key);
        deletedBlobs++;
      } catch {
      }
    }
    await prisma.photoAttendanceRecord.delete({ where: { id: r.id } });
  }

  console.log(`[Modusys] cron:cleanup-old-photos — freed ${deletedBlobs} blob(s), removed ${rows.length} row(s), cutoff=${cutoff.toISOString()}`);
  const remaining = await prisma.photoAttendanceRecord.count({ where: { date: { lt: cutoff } } });
  return NextResponse.json({ ok: true, deletedBlobs, rowsRemoved: rows.length, remaining, cutoff: cutoff.toISOString() });
}

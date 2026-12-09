import { NextRequest, NextResponse } from "next/server";
import { getCurrentEmployee } from "@backend/server/current-employee";
import { istDateString } from "@shared/attendance-config";
import { newKey, putServerFile } from "@backend/server/s3";
import { reportRouteError } from "@backend/server/report-error";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 500 * 1024;
const ACCEPT = new Set(["image/jpeg", "image/png"]);

export async function POST(req: NextRequest) {
  const { user, employee } = await getCurrentEmployee();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!employee) {
    return NextResponse.json(
      { error: "Your user account is not linked to an employee record." },
      { status: 403 }
    );
  }
  const form = await req.formData().catch(() => null);
  const file = form?.get("photo");
  const side = form?.get("side") === "checkOut" ? "checkOut" : "checkIn";
  if (!(file instanceof Blob)) {
    return NextResponse.json({ error: "photo field is required" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: `Photo exceeds ${Math.round(MAX_BYTES / 1024)}KB limit` }, { status: 413 });
  }
  const mime = file.type || "image/jpeg";
  if (!ACCEPT.has(mime)) {
    return NextResponse.json({ error: "Only JPEG or PNG allowed" }, { status: 415 });
  }

  const ext = mime === "image/png" ? "png" : "jpg";
  const key = newKey("attendance", `${employee.id}/${istDateString()}`, `${side}.${ext}`);

  try {
    await putServerFile(key, Buffer.from(await file.arrayBuffer()), mime);
    return NextResponse.json({ key });
  } catch (e) {
    console.error("[Modusys] attendance photo upload failed", (e as { name?: string })?.name);
    await reportRouteError(req, new Error(`Photo upload failed: ${(e as { name?: string })?.name ?? "unknown"}`));
    return NextResponse.json({ error: "Photo upload failed" }, { status: 500 });
  }
}

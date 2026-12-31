import { NextResponse } from "next/server";
import { requireRole } from "@backend/server/require-user";
import { logAudit } from "@backend/server/audit";
import { queueMissingFolders, startDriveJobs } from "@backend/server/drive-jobs";
import { viewDriveSettings } from "@backend/server/drive-settings";
import { driveReady } from "@backend/server/google-drive";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const auth = await requireRole(["super-admin"]);
  if (auth.response) return auth.response;
  if (!driveReady()) return NextResponse.json({ error: "Google Drive is not connected on this server yet" }, { status: 409 });
  const added = await queueMissingFolders(auth.user.id);
  startDriveJobs();
  if (added.customers > 0 || added.shared || added.stages) {
    void logAudit({
      action: "DRIVE_FOLDERS_ADDED",
      actor: { id: auth.user.id, email: auth.user.email, name: auth.user.name },
      details: { customers: added.customers, sharedFolders: added.shared, stageFolders: added.stages },
      req,
    });
  }
  return NextResponse.json({ added, view: await viewDriveSettings() });
}

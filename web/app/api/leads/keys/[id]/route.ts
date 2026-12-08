import { NextResponse } from "next/server";
import { requireRole } from "@backend/server/require-user";
import { logAudit } from "@backend/server/audit";
import { revokeLeadApiKey } from "@backend/server/lead-api-keys";

export const dynamic = "force-dynamic";

// L6: revoke a key (it stops working at once; the row stays for the log).
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireRole(["super-admin"]);
  if (auth.response) return auth.response;
  const { id } = await params;
  if (!(await revokeLeadApiKey(id))) return NextResponse.json({ error: "Key not found or already revoked" }, { status: 404 });
  void logAudit({ action: "LEAD_API_KEY_REVOKED", actor: auth.user, target: { type: "INTEGRATION", id }, req });
  return NextResponse.json({ ok: true });
}

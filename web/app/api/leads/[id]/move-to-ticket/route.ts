import { NextResponse } from "next/server";
import { requireUser } from "@backend/server/require-user";
import { moveLeadToTicket } from "@backend/server/leads";
import { logAudit } from "@backend/server/audit";
import { startDriveJobs } from "@backend/server/drive-jobs";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const { id } = await params;
  const r = await moveLeadToTicket(id, auth.user);
  if ("error" in r) return NextResponse.json({ error: r.error }, { status: r.status });
  if (!r.already) {
    startDriveJobs();
    void logAudit({
      action: "CUSTOMER_CREATED",
      actor: { id: auth.user.id, email: auth.user.email, name: auth.user.name },
      target: { type: "CUSTOMER", id: r.customerId, label: "from Leads" },
      req,
    });
  }
  return NextResponse.json(r, { status: r.already ? 200 : 201 });
}

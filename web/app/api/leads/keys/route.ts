import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@backend/server/require-user";
import { logAudit } from "@backend/server/audit";
import { createLeadApiKey, listLeadApiKeys } from "@backend/server/lead-api-keys";

export const dynamic = "force-dynamic";

// L6: API keys for POST /api/leads. Super Admin only.
export async function GET() {
  const auth = await requireRole(["super-admin"]);
  if (auth.response) return auth.response;
  return NextResponse.json({ keys: await listLeadApiKeys() });
}

const Body = z.object({ name: z.string().trim().min(2, "Give the key a name").max(80) });

export async function POST(req: Request) {
  const auth = await requireRole(["super-admin"]);
  if (auth.response) return auth.response;
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  const { key, row } = await createLeadApiKey(parsed.data.name, auth.user.id);
  void logAudit({ action: "LEAD_API_KEY_CREATED", actor: auth.user, target: { type: "INTEGRATION", id: row.id, label: row.name }, req });
  // The only time the key itself leaves the server.
  return NextResponse.json({ key, row }, { status: 201, headers: { "Cache-Control": "no-store" } });
}

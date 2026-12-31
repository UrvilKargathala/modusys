import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@backend/server/require-user";
import { logAudit } from "@backend/server/audit";
import { addYearMembers, removeYearMembers, viewYears, yearProblem } from "@backend/server/years";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ids = z.array(z.string().min(1).max(60)).max(5000).default([]);
const Body = z.object({ customerIds: ids, architectIds: ids });

async function read(req: Request, params: Promise<{ year: string }>) {
  const auth = await requireRole(["super-admin", "admin"]);
  if (auth.response) return { response: auth.response };
  const year = Number((await params).year);
  const problem = yearProblem(year);
  if (problem) return { response: NextResponse.json({ error: problem }, { status: 400 }) };
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return { response: NextResponse.json({ error: "Pick the customers or architects first" }, { status: 400 }) };
  return { user: auth.user, year, body: parsed.data };
}

export async function POST(req: Request, { params }: { params: Promise<{ year: string }> }) {
  const input = await read(req, params);
  if (input.response) return input.response;
  const { user, year, body } = input;
  const done = await addYearMembers(year, body.customerIds, body.architectIds, user.id);
  void logAudit({
    action: done.created ? "YEAR_CREATED" : "YEAR_MEMBERS_ADDED",
    actor: { id: user.id, email: user.email, name: user.name },
    details: { year, customers: done.names.customers, architects: done.names.architects },
    req,
  });
  return NextResponse.json({ ...(await viewYears()), added: { customers: done.customers, architects: done.architects } });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ year: string }> }) {
  const input = await read(req, params);
  if (input.response) return input.response;
  const { user, year, body } = input;
  const done = await removeYearMembers(year, body.customerIds, body.architectIds);
  void logAudit({
    action: "YEAR_MEMBERS_REMOVED",
    actor: { id: user.id, email: user.email, name: user.name },
    details: { year, customers: done.customers, architects: done.architects },
    req,
  });
  return NextResponse.json({ ...(await viewYears()), removed: done });
}

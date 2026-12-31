import { NextResponse } from "next/server";
import { requireRole, requireUser } from "@backend/server/require-user";
import { logAudit } from "@backend/server/audit";
import { currentBusinessYear } from "@backend/server/years";
import { readTemplateSnapshot, takeTemplateSnapshot } from "@backend/server/template-snapshots";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const yearOf = async (params: Promise<{ year: string }>) => {
  const year = Number((await params).year);
  return Number.isInteger(year) && year >= 2000 && year < currentBusinessYear() ? year : null;
};

export async function GET(_req: Request, { params }: { params: Promise<{ year: string }> }) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const year = await yearOf(params);
  if (year === null) return NextResponse.json({ error: "Saved templates exist only for earlier years" }, { status: 400 });
  return NextResponse.json(await readTemplateSnapshot(year));
}

export async function POST(req: Request, { params }: { params: Promise<{ year: string }> }) {
  const auth = await requireRole(["super-admin"]);
  if (auth.response) return auth.response;
  const year = await yearOf(params);
  if (year === null) return NextResponse.json({ error: "Templates can be saved only for an earlier year" }, { status: 400 });
  const saved = await takeTemplateSnapshot(year, auth.user.id);
  if (!saved) return NextResponse.json({ error: `Templates for ${year} are already saved and cannot be replaced` }, { status: 409 });
  void logAudit({ action: "TEMPLATE_SNAPSHOT_SAVED", actor: { id: auth.user.id, email: auth.user.email, name: auth.user.name }, details: { year }, req });
  return NextResponse.json(await readTemplateSnapshot(year));
}

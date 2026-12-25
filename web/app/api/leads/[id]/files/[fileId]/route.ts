import { NextResponse } from "next/server";
import { requireUser } from "@backend/server/require-user";
import { removeLeadFile } from "@backend/server/lead-files";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string; fileId: string }> }) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const { id, fileId } = await params;
  if (!(await removeLeadFile(id, fileId, auth.user.id))) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}

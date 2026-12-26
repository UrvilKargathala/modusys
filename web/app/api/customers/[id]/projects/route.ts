import { NextResponse } from "next/server";
import { requireUser } from "@backend/server/require-user";
import { listProjects } from "@backend/server/customer-projects";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const { id } = await params;
  return NextResponse.json(await listProjects(id));
}

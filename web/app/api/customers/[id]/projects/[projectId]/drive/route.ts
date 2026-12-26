import { NextResponse } from "next/server";
import { prisma } from "@backend/server/prisma";
import { requireUser } from "@backend/server/require-user";
import { listProjects } from "@backend/server/customer-projects";
import { retryDriveJobs, startDriveJobs } from "@backend/server/drive-jobs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string; projectId: string }> }) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const { id, projectId } = await params;
  if (!(await prisma.customerProject.count({ where: { id: projectId, customerId: id } }))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await retryDriveJobs({ projectId, kind: { not: "copy" } });
  startDriveJobs();
  return NextResponse.json(await listProjects(id));
}

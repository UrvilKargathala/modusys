import { NextResponse } from "next/server";
import { prisma } from "@backend/server/prisma";
import { requireUser } from "@backend/server/require-user";
import { retryDriveJobs, startDriveJobs } from "@backend/server/drive-jobs";
import { serializeTask } from "@backend/server/serialize";
import { TASK_WITH_FILES } from "@backend/server/task-files";
import { canSeeTask } from "@shared/task-rules";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string; fileId: string }> }) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const { id, fileId } = await params;
  const file = await prisma.taskFile.findFirst({ where: { id: fileId, taskId: id }, include: { task: true } });
  if (!file?.driveJobId || !canSeeTask(auth.user, file.task)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await retryDriveJobs({ id: file.driveJobId });
  startDriveJobs();
  return NextResponse.json(serializeTask(await prisma.task.findUniqueOrThrow({ where: { id }, include: TASK_WITH_FILES })));
}

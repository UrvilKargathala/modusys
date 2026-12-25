import { NextResponse } from "next/server";
import { prisma } from "@backend/server/prisma";
import { requireUser } from "@backend/server/require-user";
import { logAudit } from "@backend/server/audit";
import { removeTaskFile } from "@backend/server/task-files";
import { canRemoveTaskFile, canSeeTask } from "@shared/task-rules";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string; fileId: string }> }) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const { id, fileId } = await params;
  const file = await prisma.taskFile.findFirst({ where: { id: fileId, taskId: id }, include: { task: true } });
  if (!file || !canSeeTask(auth.user, file.task)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!canRemoveTaskFile(auth.user, file.task, file)) {
    return NextResponse.json({ error: "Only the person who added this file or gave the task can remove it" }, { status: 403 });
  }
  await removeTaskFile(file);
  void logAudit({
    action: "TASK_FILE_REMOVED",
    actor: { id: auth.user.id, email: auth.user.email, name: auth.user.name },
    target: { type: "TASK", id, label: file.task.title },
    details: { file: file.name },
    req,
  });
  return NextResponse.json({ ok: true });
}

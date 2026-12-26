import { NextResponse } from "next/server";
import { prisma } from "@backend/server/prisma";
import { requireUser } from "@backend/server/require-user";
import { logAudit } from "@backend/server/audit";
import { serializeTask } from "@backend/server/serialize";
import { copyTaskFilesToDrive } from "@backend/server/drive-demo";
import { addTaskFiles, readTaskUploads } from "@backend/server/task-files";
import { canSeeTask } from "@shared/task-rules";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const { id } = await params;
  const task = await prisma.task.findUnique({ where: { id } });
  if (!task || !canSeeTask(auth.user, task)) return NextResponse.json({ error: "Task not found" }, { status: 404 });

  const b = await req.json().catch(() => null);
  const uploads = await readTaskUploads(b?.files, auth.user.id);
  if ("error" in uploads) return NextResponse.json({ error: uploads.error }, { status: 400 });
  if (uploads.files.length === 0) return NextResponse.json({ error: "No file" }, { status: 400 });

  const row = await addTaskFiles(id, uploads.files, auth.user.id);
  if (!row) return NextResponse.json({ error: "Task not found" }, { status: 404 });
  const added = new Set(uploads.files.map((f) => f.key));
  copyTaskFilesToDrive(row.linkedCustomerId, row.files.filter((f) => added.has(f.key)));
  void logAudit({
    action: "TASK_FILE_ADDED",
    actor: { id: auth.user.id, email: auth.user.email, name: auth.user.name },
    target: { type: "TASK", id, label: task.title },
    details: { files: uploads.files.map((f) => f.name) },
    req,
  });
  return NextResponse.json(serializeTask(row), { status: 201 });
}

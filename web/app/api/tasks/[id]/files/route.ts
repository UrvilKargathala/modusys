import { NextResponse } from "next/server";
import { prisma } from "@backend/server/prisma";
import { requireUser } from "@backend/server/require-user";
import { logAudit } from "@backend/server/audit";
import { serializeTask } from "@backend/server/serialize";
import { startDriveJobs } from "@backend/server/drive-jobs";
import { InputError, readProjectPick } from "@backend/server/customer-projects";
import { addTaskFiles, isForDrive, readTaskUploads } from "@backend/server/task-files";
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

  const forDrive = uploads.files.some(isForDrive);
  const project = forDrive ? readProjectPick(b?.project) : null;
  if (forDrive && !project) return NextResponse.json({ error: "Pick a project for the files" }, { status: 400 });
  const customerId = !task.linkedCustomerId && typeof b?.customerId === "string" && b.customerId ? b.customerId : null;
  if (forDrive && !task.linkedCustomerId && !customerId) return NextResponse.json({ error: "Pick a customer for files that go to Google Drive" }, { status: 400 });
  if (customerId && !(await prisma.customer.count({ where: { id: customerId, deletedAt: null } }))) {
    return NextResponse.json({ error: "Customer not found" }, { status: 400 });
  }

  const row = await addTaskFiles(id, uploads.files, auth.user, { customerId, project }).catch((e: unknown) => {
    if (e instanceof InputError) return { error: e.message };
    throw e;
  });
  if (row && "error" in row) return NextResponse.json({ error: row.error }, { status: 400 });
  if (!row) return NextResponse.json({ error: "Task not found" }, { status: 404 });
  if (forDrive) startDriveJobs();
  void logAudit({
    action: "TASK_FILE_ADDED",
    actor: { id: auth.user.id, email: auth.user.email, name: auth.user.name },
    target: { type: "TASK", id, label: task.title },
    details: { files: uploads.files.map((f) => f.name) },
    req,
  });
  return NextResponse.json(serializeTask(row), { status: 201 });
}

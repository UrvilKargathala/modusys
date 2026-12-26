import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@backend/server/prisma";
import { requireUser } from "@backend/server/require-user";
import { logAudit } from "@backend/server/audit";
import { pushToUsers } from "@backend/server/push";
import { findActiveStage } from "@backend/server/pipeline-stages";
import { serializeTask } from "@backend/server/serialize";
import { startDriveJobs } from "@backend/server/drive-jobs";
import { InputError, readProjectPick } from "@backend/server/customer-projects";
import { createTasksWithFiles, isForDrive, readTaskUploads, TASK_WITH_FILES } from "@backend/server/task-files";
import { TASK_MAX_ASSIGNEES } from "@shared/task-rules";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const AssigneeIds = z.array(z.string().min(1)).min(1).max(TASK_MAX_ASSIGNEES);

function effectiveRole(role: string) {
  return role === "no-role" ? "staff" : role;
}

export async function GET(req: Request) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const role = effectiveRole(auth.user.role);
  const canSeeAll = role === "super-admin";

  const url = new URL(req.url);
  const statusParam = url.searchParams.get("status") ?? "all";
  const assigneeParam = url.searchParams.get("assigneeId") ?? "all";

  if (!canSeeAll) {
    if (assigneeParam !== "all" && assigneeParam !== "me" && assigneeParam !== auth.user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  const where: Record<string, unknown> = {};
  if (statusParam === "pending") where.status = "pending";
  else if (statusParam === "completed") where.status = "completed";

  if (assigneeParam === "me") {
    where.assigneeId = auth.user.id;
  } else if (assigneeParam !== "all") {
    where.assigneeId = assigneeParam;
  } else if (!canSeeAll) {
    where.OR = [{ assigneeId: auth.user.id }, { createdById: auth.user.id }];
  }

  const rows = await prisma.task.findMany({
    where,
    include: TASK_WITH_FILES,
    orderBy: [{ status: "asc" }, { dueDate: "asc" }, { createdAt: "desc" }],
  });
  return NextResponse.json(rows.map(serializeTask));
}

export async function POST(req: Request) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const b = await req.json().catch(() => null);
  if (!b || typeof b.title !== "string" || !b.title.trim()) {
    return NextResponse.json({ error: "Title is required" }, { status: 400 });
  }
  const forMany = b.assigneeIds !== undefined;
  const picked = AssigneeIds.safeParse(forMany ? b.assigneeIds : [typeof b.assigneeId === "string" && b.assigneeId ? b.assigneeId : auth.user.id]);
  if (!picked.success) return NextResponse.json({ error: `Pick 1 to ${TASK_MAX_ASSIGNEES} assignees` }, { status: 400 });
  const assigneeIds = [...new Set(picked.data)];
  const linkedCustomerId = typeof b.linkedCustomerId === "string" && b.linkedCustomerId ? b.linkedCustomerId : null;

  const [found, customer] = await Promise.all([
    prisma.user.count({ where: { id: { in: assigneeIds } } }),
    linkedCustomerId ? prisma.customer.findFirst({ where: { id: linkedCustomerId, deletedAt: null }, select: { id: true, name: true, city: true } }) : null,
  ]);
  if (found !== assigneeIds.length) return NextResponse.json({ error: "Assignee not found" }, { status: 400 });
  if (linkedCustomerId && !customer) return NextResponse.json({ error: "Customer not found" }, { status: 400 });

  const stageKey = typeof b.moveToStage === "string" ? b.moveToStage : "";
  const moveTo = stageKey ? await findActiveStage(stageKey) : null;
  if (stageKey && !customer) return NextResponse.json({ error: "Pick a customer to move" }, { status: 400 });
  if (stageKey && !moveTo) return NextResponse.json({ error: "Stage not found" }, { status: 400 });

  const uploads = await readTaskUploads(b.files, auth.user.id);
  if ("error" in uploads) return NextResponse.json({ error: uploads.error }, { status: 400 });
  const forDrive = uploads.files.some(isForDrive);
  const project = forDrive ? readProjectPick(b.project) : null;
  if (forDrive && !customer) return NextResponse.json({ error: "Pick a customer for files that go to Google Drive" }, { status: 400 });
  if (forDrive && !project) return NextResponse.json({ error: "Pick a project for the files" }, { status: 400 });

  const saved = await createTasksWithFiles(
    {
      title: b.title.trim(),
      description: typeof b.description === "string" ? b.description : "",
      dueDate: typeof b.dueDate === "string" ? b.dueDate : "",
      priority: typeof b.priority === "string" ? b.priority : "normal",
      status: "pending",
      createdById: auth.user.id,
      linkedCustomerId,
    },
    assigneeIds,
    uploads.files,
    moveTo,
    project && { pick: project, user: auth.user },
  ).catch((e: unknown) => {
    if (e instanceof InputError) return { error: e.message };
    throw e;
  });
  if ("error" in saved) return NextResponse.json({ error: saved.error }, { status: 400 });
  const { tasks, moved } = saved;

  if (forDrive || moved) startDriveJobs();

  const alerts = await Promise.all(
    tasks
      .filter((t) => t.assigneeId !== auth.user.id)
      .map((t) =>
        prisma.notification.create({
          data: {
            userId: t.assigneeId,
            type: "assigned",
            relatedTaskId: t.id,
            message: `${auth.user.name} assigned you a task: "${t.title}"`,
          },
        }),
      ),
  );
  if (alerts.length > 0) pushToUsers(alerts);

  for (const t of tasks) {
    void logAudit({
      action: "TASK_CREATED",
      actor: { id: auth.user.id, email: auth.user.email, name: auth.user.name },
      target: { type: "TASK", id: t.id, label: t.title },
      details: { assigneeId: t.assigneeId, priority: t.priority, files: t.files.length },
      req,
    });
  }

  if (moved && customer) {
    void logAudit({
      action: "CUSTOMER_UPDATED",
      actor: { id: auth.user.id, email: auth.user.email, name: auth.user.name },
      target: { type: "CUSTOMER", id: customer.id, label: `${customer.name}${customer.city ? ` — ${customer.city}` : ""}` },
      details: { fields: ["stage"], stage: moveTo?.key, taskId: tasks[0].id },
      req,
    });
  }

  return NextResponse.json(forMany ? tasks.map(serializeTask) : serializeTask(tasks[0]), { status: 201 });
}

import { NextResponse } from "next/server";
import { prisma } from "@backend/server/prisma";
import { requireUser } from "@backend/server/require-user";
import { logAudit } from "@backend/server/audit";
import { pushToUsers } from "@backend/server/push";
import { findActiveStage } from "@backend/server/pipeline-stages";
import { serializeTask } from "@backend/server/serialize";
import { createTaskWithFiles, readTaskUploads, TASK_WITH_FILES } from "@backend/server/task-files";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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
  const assigneeId = typeof b.assigneeId === "string" && b.assigneeId ? b.assigneeId : auth.user.id;
  const linkedCustomerId = typeof b.linkedCustomerId === "string" && b.linkedCustomerId ? b.linkedCustomerId : null;

  const [assignee, customer] = await Promise.all([
    prisma.user.findUnique({ where: { id: assigneeId }, select: { id: true } }),
    linkedCustomerId ? prisma.customer.findFirst({ where: { id: linkedCustomerId, deletedAt: null }, select: { id: true, name: true, city: true } }) : null,
  ]);
  if (!assignee) return NextResponse.json({ error: "Assignee not found" }, { status: 400 });
  if (linkedCustomerId && !customer) return NextResponse.json({ error: "Customer not found" }, { status: 400 });

  const stageKey = typeof b.moveToStage === "string" ? b.moveToStage : "";
  const moveTo = stageKey ? await findActiveStage(stageKey) : null;
  if (stageKey && !customer) return NextResponse.json({ error: "Pick a customer to move" }, { status: 400 });
  if (stageKey && !moveTo) return NextResponse.json({ error: "Stage not found" }, { status: 400 });

  const uploads = await readTaskUploads(b.files, auth.user.id);
  if ("error" in uploads) return NextResponse.json({ error: uploads.error }, { status: 400 });

  const { task: row, moved } = await createTaskWithFiles(
    {
      title: b.title.trim(),
      description: typeof b.description === "string" ? b.description : "",
      dueDate: typeof b.dueDate === "string" ? b.dueDate : "",
      priority: typeof b.priority === "string" ? b.priority : "normal",
      status: "pending",
      assigneeId,
      createdById: auth.user.id,
      linkedCustomerId,
    },
    uploads.files,
    moveTo,
  );

  if (assigneeId !== auth.user.id) {
    const n = await prisma.notification.create({
      data: {
        userId: assigneeId,
        type: "assigned",
        relatedTaskId: row.id,
        message: `${auth.user.name} assigned you a task: "${row.title}"`,
      },
    });
    pushToUsers([n]);
  }

  void logAudit({
    action: "TASK_CREATED",
    actor: { id: auth.user.id, email: auth.user.email, name: auth.user.name },
    target: { type: "TASK", id: row.id, label: row.title },
    details: { assigneeId, priority: row.priority, files: row.files.length },
    req,
  });

  if (moved && customer) {
    void logAudit({
      action: "CUSTOMER_UPDATED",
      actor: { id: auth.user.id, email: auth.user.email, name: auth.user.name },
      target: { type: "CUSTOMER", id: customer.id, label: `${customer.name}${customer.city ? ` — ${customer.city}` : ""}` },
      details: { fields: ["stage"], stage: moveTo?.key, taskId: row.id },
      req,
    });
  }

  return NextResponse.json(serializeTask(row), { status: 201 });
}

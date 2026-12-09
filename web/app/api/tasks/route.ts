import { NextResponse } from "next/server";
import { prisma } from "@backend/server/prisma";
import { requireUser } from "@backend/server/require-user";
import { logAudit } from "@backend/server/audit";
import { pushToUsers } from "@backend/server/push";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function effectiveRole(role: string) {
  return role === "no-role" ? "staff" : role;
}

function serialize(row: {
  id: string; title: string; description: string; dueDate: string;
  priority: string; status: string; assigneeId: string; createdById: string;
  linkedCustomerId: string | null; createdAt: Date; updatedAt: Date; completedAt: Date | null;
}) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    dueDate: row.dueDate,
    priority: row.priority,
    assigneeId: row.assigneeId,
    createdById: row.createdById,
    customerId: row.linkedCustomerId,
    completed: row.status === "completed",
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    completedAt: row.completedAt?.toISOString() ?? null,
  };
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
    where.assigneeId = auth.user.id;
  }

  const rows = await prisma.task.findMany({
    where,
    orderBy: [{ status: "asc" }, { dueDate: "asc" }, { createdAt: "desc" }],
  });
  return NextResponse.json(rows.map(serialize));
}

export async function POST(req: Request) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const role = effectiveRole(auth.user.role);
  const canAssignOthers = role === "super-admin";

  const b = await req.json().catch(() => null);
  if (!b || typeof b.title !== "string" || !b.title.trim()) {
    return NextResponse.json({ error: "Title is required" }, { status: 400 });
  }
  const assigneeId = typeof b.assigneeId === "string" && b.assigneeId ? b.assigneeId : auth.user.id;

  if (!canAssignOthers && assigneeId !== auth.user.id) {
    return NextResponse.json({ error: "You can only assign tasks to yourself" }, { status: 403 });
  }

  const row = await prisma.task.create({
    data: {
      title: b.title.trim(),
      description: typeof b.description === "string" ? b.description : "",
      dueDate: typeof b.dueDate === "string" ? b.dueDate : "",
      priority: typeof b.priority === "string" ? b.priority : "normal",
      status: "pending",
      assigneeId,
      createdById: auth.user.id,
      linkedCustomerId: typeof b.linkedCustomerId === "string" && b.linkedCustomerId ? b.linkedCustomerId : null,
    },
  });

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
    details: { assigneeId, priority: row.priority },
    req,
  });

  return NextResponse.json(serialize(row), { status: 201 });
}

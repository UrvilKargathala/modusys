import { NextResponse } from "next/server";
import { prisma } from "@backend/server/prisma";
import { requireUser } from "@backend/server/require-user";
import { logAudit } from "@backend/server/audit";
import { serializeService } from "@backend/server/serialize";
import { alertAssignee, findService, serviceData, statusData, updateService } from "@backend/server/services";
import { canDeleteService, serviceInput, serviceStatusInput } from "@shared/services";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const { id } = await params;
  const existing = await findService(id);
  if (!existing) return NextResponse.json({ error: "Service not found" }, { status: 404 });

  const b = await req.json().catch(() => null);
  const onlyStatus = serviceStatusInput.safeParse(b);
  const input = onlyStatus.success ? null : serviceInput.safeParse(b);
  if (input && !input.success) return NextResponse.json({ error: input.error.issues[0].message }, { status: 400 });

  const checked = input ? await serviceData(input.data, existing) : { data: {} };
  if ("error" in checked) return NextResponse.json({ error: checked.error }, { status: 400 });
  const status = input ? input.data.status : onlyStatus.data!.status;

  const row = await updateService(id, { ...checked.data, ...statusData(status, existing.status) });
  if (row.assigneeId !== existing.assigneeId) await alertAssignee(row, auth.user);
  void logAudit({
    action: "SERVICE_UPDATED",
    actor: { id: auth.user.id, email: auth.user.email, name: auth.user.name },
    target: { type: "SERVICE", id, label: row.customerName },
    details: status !== existing.status ? { field: "status", from: existing.status, to: status } : null,
    req,
  });
  return NextResponse.json(serializeService(row));
}

export async function DELETE(req: Request, { params }: Ctx) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  if (!canDeleteService(auth.user)) return NextResponse.json({ error: "Only a Super Admin can delete a service" }, { status: 403 });
  const { id } = await params;
  const existing = await findService(id);
  if (!existing) return NextResponse.json({ error: "Service not found" }, { status: 404 });
  await prisma.service.update({ where: { id }, data: { deletedAt: new Date() } });
  void logAudit({
    action: "SERVICE_DELETED",
    actor: { id: auth.user.id, email: auth.user.email, name: auth.user.name },
    target: { type: "SERVICE", id, label: existing.customerName },
    req,
  });
  return NextResponse.json({ ok: true });
}

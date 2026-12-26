import { NextResponse } from "next/server";
import { prisma } from "@backend/server/prisma";
import { requireUser } from "@backend/server/require-user";
import { logAudit } from "@backend/server/audit";
import { removeServiceFile } from "@backend/server/services";
import { canRemoveServiceFile } from "@shared/services";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string; fileId: string }> }) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const { id, fileId } = await params;
  const file = await prisma.serviceFile.findFirst({
    where: { id: fileId, serviceId: id, service: { deletedAt: null } },
    include: { service: true },
  });
  if (!file) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!canRemoveServiceFile(auth.user, file.service, file)) {
    return NextResponse.json({ error: "Only the person who added this file or the service can remove it" }, { status: 403 });
  }
  await removeServiceFile(file);
  void logAudit({
    action: "SERVICE_FILE_REMOVED",
    actor: { id: auth.user.id, email: auth.user.email, name: auth.user.name },
    target: { type: "SERVICE", id, label: file.service.customerName },
    details: { file: file.name },
    req,
  });
  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import { prisma } from "@backend/server/prisma";
import { requireUser } from "@backend/server/require-user";
import { logAudit } from "@backend/server/audit";
import { serializeService } from "@backend/server/serialize";
import { alertAssignee, createService, readServiceUploads, SERVICE_WITH_FILES, serviceData, statusData } from "@backend/server/services";
import { newServiceInput } from "@shared/services";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const rows = await prisma.service.findMany({
    where: { deletedAt: null },
    include: SERVICE_WITH_FILES,
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ services: rows.map(serializeService) });
}

export async function POST(req: Request) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const b = await req.json().catch(() => null);
  const input = newServiceInput.safeParse(b);
  if (!input.success) return NextResponse.json({ error: input.error.issues[0].message }, { status: 400 });

  const checked = await serviceData(input.data);
  if ("error" in checked) return NextResponse.json({ error: checked.error }, { status: 400 });
  const uploads = await readServiceUploads(b.files, auth.user.id);
  if ("error" in uploads) return NextResponse.json({ error: uploads.error }, { status: 400 });

  const row = await createService(
    { ...checked.data, ...statusData(input.data.status), createdById: auth.user.id },
    uploads.files,
  );
  await alertAssignee(row, auth.user);
  void logAudit({
    action: "SERVICE_CREATED",
    actor: { id: auth.user.id, email: auth.user.email, name: auth.user.name },
    target: { type: "SERVICE", id: row.id, label: row.customerName },
    details: { assigneeId: row.assigneeId, files: row.files.length },
    req,
  });
  return NextResponse.json(serializeService(row), { status: 201 });
}

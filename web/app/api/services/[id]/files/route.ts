import { NextResponse } from "next/server";
import { requireUser } from "@backend/server/require-user";
import { logAudit } from "@backend/server/audit";
import { serializeService } from "@backend/server/serialize";
import { addServiceFiles, findService, readServiceUploads } from "@backend/server/services";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const { id } = await params;
  const service = await findService(id);
  if (!service) return NextResponse.json({ error: "Service not found" }, { status: 404 });

  const b = await req.json().catch(() => null);
  const uploads = await readServiceUploads(b?.files, auth.user.id);
  if ("error" in uploads) return NextResponse.json({ error: uploads.error }, { status: 400 });
  if (uploads.files.length === 0) return NextResponse.json({ error: "No file" }, { status: 400 });

  const row = await addServiceFiles(id, uploads.files);
  if (!row) return NextResponse.json({ error: "Service not found" }, { status: 404 });
  void logAudit({
    action: "SERVICE_FILE_ADDED",
    actor: { id: auth.user.id, email: auth.user.email, name: auth.user.name },
    target: { type: "SERVICE", id, label: service.customerName },
    details: { files: uploads.files.map((f) => f.name) },
    req,
  });
  return NextResponse.json(serializeService(row), { status: 201 });
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@backend/server/prisma";
import { requireUser } from "@backend/server/require-user";
import { addLeadFile } from "@backend/server/lead-files";
import { headObject } from "@backend/server/s3";
import { serializeLeadFile } from "@backend/server/serialize";
import { fileKind, leadFileMime } from "@shared/file-types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({ key: z.string().max(400), name: z.string().trim().min(1).max(200) });

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const { id } = await params;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success || !parsed.data.key.startsWith(`leads/${id}/`) || !leadFileMime(parsed.data.name)) {
    return NextResponse.json({ error: "Invalid file" }, { status: 400 });
  }
  const { key, name } = parsed.data;

  const used = await prisma.leadFile.count({ where: { key } });
  if (used) return NextResponse.json({ error: "File already saved" }, { status: 409 });
  const head = await headObject(key).catch(() => null);
  if (!head) return NextResponse.json({ error: "File not found in storage" }, { status: 400 });

  const file = await addLeadFile(
    {
      leadId: id,
      type: fileKind(head.ContentType ?? ""),
      name,
      key,
      sizeBytes: head.ContentLength ?? 0,
      source: "upload",
      uploadedById: auth.user.id,
    },
    `File added: ${name}`,
  );
  if (!file) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ file: serializeLeadFile(file) }, { status: 201 });
}

import { NextResponse } from "next/server";
import { Readable } from "stream";
import { prisma } from "@backend/server/prisma";
import { getSessionUser } from "@backend/server/require-user";
import { getCurrentEmployee } from "@backend/server/current-employee";
import { getObject, headObject } from "@backend/server/s3";
import { reportRouteError } from "@backend/server/report-error";
import { canOpenTaskFile } from "@shared/team-chat";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Target = { key: string; name: string };
type Denied = NextResponse;

async function resolve(ref: string, sp: URLSearchParams): Promise<Target | Denied> {
  const sep = ref.indexOf("_");
  const kind = sep > 0 ? ref.slice(0, sep) : "";
  const id = sep > 0 ? ref.slice(sep + 1) : "";
  if (!id) return NextResponse.json({ error: "Bad ref" }, { status: 400 });

  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const notFound = () => NextResponse.json({ error: "Not found" }, { status: 404 });

  if (kind === "msg") {
    const m = await prisma.message.findUnique({
      where: { id },
      select: { imageKeys: true, imageNames: true, imageName: true, pdfKey: true, pdfName: true, audioKey: true },
    });
    if (!m) return notFound();
    if (m.imageKeys.length > 0) {
      const i = Number(sp.get("i") ?? 0);
      const key = Number.isInteger(i) && i >= 0 ? m.imageKeys[i] : undefined;
      if (!key) return notFound();
      return { key, name: m.imageNames[i] ?? m.imageName ?? `image-${id}-${i + 1}` };
    }
    if (m.pdfKey) return { key: m.pdfKey, name: m.pdfName ?? `document-${id}.pdf` };
    if (m.audioKey) return { key: m.audioKey, name: `voice-${id}.webm` };
    return notFound();
  }

  if (kind === "media") {
    const a = await prisma.mediaAttachment.findUnique({ where: { id }, select: { pathname: true, name: true } });
    if (!a?.pathname) return notFound();
    return { key: a.pathname, name: a.name };
  }

  if (kind === "lead") {
    const f = await prisma.leadFile.findFirst({ where: { id, lead: { deletedAt: null } }, select: { key: true, name: true } });
    if (!f) return notFound();
    return { key: f.key, name: f.name };
  }

  if (kind === "task") {
    const f = await prisma.taskFile.findUnique({ where: { id }, include: { task: true } });
    if (!f) return notFound();
    const allowed =
      canOpenTaskFile(user, f.task, false) || canOpenTaskFile(user, f.task, (await prisma.teamMessage.count({ where: { taskIds: { has: f.taskId } } })) > 0);
    return allowed ? { key: f.key, name: f.name } : notFound();
  }

  if (kind === "team") {
    const m = await prisma.teamMessage.findUnique({ where: { id }, select: { imageKeys: true, imageNames: true, pdfKey: true, pdfName: true, audioKey: true } });
    if (!m) return notFound();
    const i = Number(sp.get("i") ?? 0);
    if (Number.isInteger(i) && i >= 0 && m.imageKeys[i]) return { key: m.imageKeys[i], name: m.imageNames[i] ?? `image-${i + 1}` };
    if (m.pdfKey) return { key: m.pdfKey, name: m.pdfName ?? `document-${id}` };
    if (m.audioKey) return { key: m.audioKey, name: `voice-${id}.webm` };
    return notFound();
  }

  if (kind === "service") {
    const f = await prisma.serviceFile.findFirst({ where: { id, service: { deletedAt: null } }, select: { key: true, name: true } });
    if (!f) return notFound();
    return { key: f.key, name: f.name };
  }

  if (kind === "att") {
    const side = sp.get("side") === "checkOut" ? "checkOut" : "checkIn";
    const select = { employeeId: true, checkInPhotoKey: true, checkOutPhotoKey: true } as const;
    const rec =
      (await prisma.attendanceRecord.findUnique({ where: { id }, select })) ??
      (await prisma.photoAttendanceRecord.findUnique({ where: { id }, select }));
    if (!rec) return notFound();
    if (user.role !== "super-admin") {
      const { employee } = await getCurrentEmployee();
      if (!employee || employee.id !== rec.employeeId) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }
    const key = side === "checkOut" ? rec.checkOutPhotoKey : rec.checkInPhotoKey;
    if (!key) return notFound();
    return { key, name: key.split("/").pop() ?? `attendance-${id}.jpg` };
  }

  if (kind === "acc") {
    if (user.role !== "super-admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    const e = await prisma.accountEntry.findUnique({ where: { id }, select: { attachmentKey: true, attachmentName: true } });
    if (!e?.attachmentKey) return notFound();
    return { key: e.attachmentKey, name: e.attachmentName ?? "attachment" };
  }

  return NextResponse.json({ error: "Bad ref" }, { status: 400 });
}

function contentDisposition(download: boolean, name: string) {
  if (!download) return "inline";
  const ascii = name.replace(/["\\\r\n]/g, "").replace(/[^\x20-\x7e]/g, "_") || "download";
  const utf8 = encodeURIComponent(name).replace(/['()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
  return `attachment; filename="${ascii}"; filename*=UTF-8''${utf8}`;
}

function isMissing(e: unknown) {
  const err = e as { name?: string; $metadata?: { httpStatusCode?: number } };
  return err?.name === "NoSuchKey" || err?.name === "NotFound" || err?.$metadata?.httpStatusCode === 404;
}

function isBadRange(e: unknown) {
  const err = e as { name?: string; $metadata?: { httpStatusCode?: number } };
  return err?.name === "InvalidRange" || err?.$metadata?.httpStatusCode === 416;
}

async function handle(req: Request, ctx: { params: Promise<{ ref: string }> }, headOnly: boolean) {
  const { ref } = await ctx.params;
  const sp = new URL(req.url).searchParams;
  const target = await resolve(ref, sp);
  if (target instanceof NextResponse) return target;

  const baseHeaders = (type: string | undefined, etag: string | undefined) => {
    const h = new Headers({
      "Content-Type": type || "application/octet-stream",
      "Content-Disposition": contentDisposition(sp.get("download") === "1", target.name),
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    });
    if (etag) h.set("ETag", etag);
    return h;
  };

  try {
    if (headOnly) {
      const head = await headObject(target.key);
      const h = baseHeaders(head.ContentType, head.ETag);
      if (head.ContentLength != null) h.set("Content-Length", String(head.ContentLength));
      return new NextResponse(null, { status: 200, headers: h });
    }

    const inm = req.headers.get("if-none-match");
    const range = req.headers.get("range") ?? undefined;
    if (inm && !range) {
      const head = await headObject(target.key);
      if (head.ETag && inm === head.ETag) {
        return new NextResponse(null, { status: 304, headers: baseHeaders(head.ContentType, head.ETag) });
      }
    }

    const obj = await getObject(target.key, range);
    const body = obj.Body as Readable | undefined;
    if (!body) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const partial = obj.$metadata.httpStatusCode === 206;
    const h = baseHeaders(obj.ContentType, obj.ETag);
    if (obj.ContentLength != null) h.set("Content-Length", String(obj.ContentLength));
    if (partial && obj.ContentRange) h.set("Content-Range", obj.ContentRange);

    req.signal.addEventListener("abort", () => body.destroy(), { once: true });
    return new NextResponse(Readable.toWeb(body) as ReadableStream, { status: partial ? 206 : 200, headers: h });
  } catch (e) {
    if (isMissing(e)) return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (isBadRange(e)) {
      const len = await headObject(target.key).then((r) => r.ContentLength).catch(() => undefined);
      return new NextResponse(null, { status: 416, headers: { "Content-Range": `bytes */${len ?? "*"}` } });
    }
    console.error("[files] broker failure", ref, (e as { name?: string })?.name);
    await reportRouteError(req, new Error(`Storage error: ${(e as { name?: string })?.name ?? "unknown"}`));
    return NextResponse.json({ error: "Storage error" }, { status: 502 });
  }
}

export const GET = (req: Request, ctx: { params: Promise<{ ref: string }> }) => handle(req, ctx, false);
export const HEAD = (req: Request, ctx: { params: Promise<{ ref: string }> }) => handle(req, ctx, true);

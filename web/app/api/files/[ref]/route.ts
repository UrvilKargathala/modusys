import { NextResponse } from "next/server";
import { Readable } from "stream";
import { findFile } from "@backend/server/file-refs";
import { getObject, headObject } from "@backend/server/s3";
import { reportRouteError } from "@backend/server/report-error";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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
  const target = await findFile(ref, sp);
  if ("error" in target) return NextResponse.json({ error: target.error }, { status: target.status });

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

import "server-only";
import { NextResponse } from "next/server";
import { requireUser } from "./require-user";
import { newKey, presignPut } from "./s3";

export async function handlePresign(
  req: Request,
  opts: { prefix: string; owner: string; accept: string[]; maxBytes: number; maxBytesByType?: Record<string, number>; allowName?: (name: string) => boolean }
) {
  const auth = await requireUser();
  if (auth.response) return auth.response;

  const b = await req.json().catch(() => null);
  const name = typeof b?.name === "string" ? b.name : "";
  const contentType = typeof b?.contentType === "string" ? b.contentType : "";
  const size = typeof b?.size === "number" ? b.size : NaN;

  const base = contentType.split(";")[0].trim().toLowerCase();
  if (!name || !opts.accept.includes(base) || opts.allowName?.(name) === false) {
    return NextResponse.json({ error: "File type not allowed" }, { status: 400 });
  }
  const maxBytes = opts.maxBytesByType?.[base] ?? opts.maxBytes;
  if (!Number.isInteger(size) || size <= 0 || size > maxBytes) {
    return NextResponse.json({ error: "File too large" }, { status: 400 });
  }

  const key = newKey(opts.prefix, opts.owner, name);
  return NextResponse.json({ putUrl: await presignPut(key, contentType, size), key });
}

import "server-only";
import { NextResponse } from "next/server";
import { prisma } from "./prisma";

/* eslint-disable @typescript-eslint/no-explicit-any */
export async function replaceCollection<T extends { id: string }>(delegate: any, rows: T[]) {
  await prisma.$transaction([
    delegate.deleteMany({}),
    ...(rows.length > 0 ? [delegate.createMany({ data: rows })] : []),
  ]);
}

export async function readBulkRows(req: Request): Promise<Array<Record<string, unknown>> | Response> {
  const body = await req.json().catch(() => null);
  if (!Array.isArray(body)) {
    return NextResponse.json({ error: "Expected a list of rows" }, { status: 400 });
  }
  if (body.length === 0 && new URL(req.url).searchParams.get("allowEmpty") !== "1") {
    return NextResponse.json({ error: "Refusing to save an empty list" }, { status: 400 });
  }
  return body as Array<Record<string, unknown>>;
}

export function toDate(v: unknown): Date {
  return v ? new Date(v as string) : new Date();
}

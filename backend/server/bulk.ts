import "server-only";
import { NextResponse } from "next/server";
import { prisma } from "./prisma";

// Full-collection replace: clear the table, then insert the incoming rows.
// These stores always send their COMPLETE array.
//
// Both statements run in ONE transaction (the array form, no interactive
// session), so a failed insert rolls back the delete and the old rows stay.
// The old "no transaction" workaround was for Neon's HTTP driver; production
// now runs on its own Postgres through `pg`, where this is safe.
/* eslint-disable @typescript-eslint/no-explicit-any */
export async function replaceCollection<T extends { id: string }>(delegate: any, rows: T[]) {
  await prisma.$transaction([
    delegate.deleteMany({}),
    ...(rows.length > 0 ? [delegate.createMany({ data: rows })] : []),
  ]);
}

// Reads a bulk PUT body. Refuses anything that isn't an array, and refuses an
// EMPTY array unless the caller sent ?allowEmpty=1 — a tab that loaded
// nothing (or stale code) must never wipe a whole table.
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

// ISO string → Date for DateTime columns (stores carry createdAt as ISO).
export function toDate(v: unknown): Date {
  return v ? new Date(v as string) : new Date();
}

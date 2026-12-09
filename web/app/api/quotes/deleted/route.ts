import { NextResponse } from "next/server";
import { requireRole } from "@backend/server/require-user";
import { QUOTE_BIN_ROLES, deletedQuotes, reservedQuoteNumbers } from "@backend/server/quote-bin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireRole(QUOTE_BIN_ROLES);
  if (auth.response) return auth.response;
  const query = new URL(req.url).searchParams;
  if (query.get("reservedOnly") === "1") return NextResponse.json({ reserved: await reservedQuoteNumbers() });
  return NextResponse.json(await deletedQuotes(query.get("all") === "1"));
}

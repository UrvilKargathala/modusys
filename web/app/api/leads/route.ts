import { NextResponse } from "next/server";
import { prisma } from "@backend/server/prisma";
import { requireUser } from "@backend/server/require-user";

export const dynamic = "force-dynamic";

// Leads board: every live lead (newest activity first).
export async function GET() {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const leads = await prisma.lead.findMany({
    where: { deletedAt: null },
    orderBy: { lastActivity: "desc" },
    take: 2000,
  });
  return NextResponse.json({ leads });
}

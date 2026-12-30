import { NextResponse } from "next/server";
import { prisma } from "@backend/server/prisma";
import { serializeCustomer } from "@backend/server/serialize";
import { requireUser } from "@backend/server/require-user";
import { logAudit } from "@backend/server/audit";
import { queueDriveSetup, startDriveJobs } from "@backend/server/drive-jobs";
import { isRetiredStage } from "@shared/constants/pipelineStages";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const { searchParams } = new URL(req.url);
  const stage = searchParams.get("stage");
  const q = searchParams.get("q");
  const customers = await prisma.customer.findMany({
    where: {
      deletedAt: null,
      ...(stage ? { stage } : {}),
      ...(q ? { name: { contains: q, mode: "insensitive" } } : {}),
    },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(customers.map(serializeCustomer));
}

export async function POST(req: Request) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const b = await req.json();
  if (typeof b.stage === "string" && isRetiredStage(b.stage)) {
    return NextResponse.json({ error: "This stage is no longer used" }, { status: 400 });
  }
  const firstName = (b.firstName ?? "").trim();
  const lastName = (b.lastName ?? "").trim();
  const name = [firstName, lastName].filter(Boolean).join(" ") || (b.name ?? "");
  const customerCode = (b.customerCode ?? `${firstName[0] ?? ""}${lastName[0] ?? ""}`).toUpperCase();
  const max = await prisma.customer.aggregate({ _max: { srNo: true } });
  const srNo = (max._max.srNo ?? 0) + 1;

  const data = {
    name,
    prefix: b.prefix ?? "",
    firstName,
    lastName,
    srNo,
    customerCode,
    mobile: b.mobile ?? "",
    email: b.email ?? "",
    gst: b.gst ?? "",
    address: b.address ?? "",
    city: b.city ?? "",
    state: b.state ?? "",
    postcode: b.postcode ?? "",
    birthdayMonth: b.birthdayMonth ?? "",
    birthdayDay: b.birthdayDay ?? "",
    birthdayYear: b.birthdayYear ?? "",
    architectId: b.architectId || null,
    stage: b.stage ?? "upcoming-inquiry",
    assignee: b.assignee ?? "",
    createdById: b.createdById ?? null,
  };
  const customer = await prisma.$transaction(async (tx) => {
    const created = await tx.customer.create({ data });
    await queueDriveSetup(tx, created, auth.user.id);
    return created;
  });
  startDriveJobs();
  void logAudit({
    action: "CUSTOMER_CREATED",
    actor: { id: auth.user.id, email: auth.user.email, name: auth.user.name },
    target: { type: "CUSTOMER", id: customer.id, label: `${customer.name}${customer.city ? ` — ${customer.city}` : ""}` },
    req,
  });
  return NextResponse.json(serializeCustomer(customer), { status: 201 });
}

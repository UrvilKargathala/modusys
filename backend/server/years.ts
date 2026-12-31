import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { carryCandidates, yearOf, type CarryInput } from "@shared/year";
import { ensureYearEndSnapshot, listTemplateSnapshots } from "./template-snapshots";

const istDay = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(d);

export const currentBusinessYear = () => Number(istDay(new Date()).slice(0, 4));

export type YearsView = {
  current: number;
  years: { year: number; createdAt: string }[];
  customers: Record<string, string[]>;
  architects: Record<string, string[]>;
  snapshots: { year: number; takenAt: string }[];
};

async function carryInput(db: Prisma.TransactionClient, year: number): Promise<CarryInput> {
  const [customers, architects, quotes, orders, customerYears, architectYears] = await Promise.all([
    db.customer.findMany({ where: { deletedAt: null }, select: { id: true, createdAt: true, stage: true, architectId: true } }),
    db.architect.findMany({ where: { deletedAt: null }, select: { id: true, createdAt: true } }),
    db.quote.findMany({ where: { deletedAt: null }, select: { customerId: true, architectId: true, status: true } }),
    db.purchaseOrder.findMany({ where: { deletedAt: null }, select: { customerId: true, status: true } }),
    db.customerYear.findMany({ where: { year }, select: { customerId: true } }),
    db.architectYear.findMany({ where: { year }, select: { architectId: true } }),
  ]);
  return {
    customers: customers.map((c) => ({ ...c, createdAt: istDay(c.createdAt) })),
    architects: architects.map((a) => ({ ...a, createdAt: istDay(a.createdAt) })),
    quotes,
    orders,
    carried: { customers: customerYears.map((r) => r.customerId), architects: architectYears.map((r) => r.architectId) },
  };
}

export async function ensureCurrentYear(): Promise<number> {
  const year = currentBusinessYear();
  if (await prisma.businessYear.findUnique({ where: { year }, select: { year: true } })) return year;
  try {
    await prisma.$transaction(async (tx) => {
      await tx.businessYear.create({ data: { year } });
      const picks = carryCandidates(await carryInput(tx, year), year);
      if (picks.tickedCustomers.length) await tx.customerYear.createMany({ data: picks.tickedCustomers.map((customerId) => ({ customerId, year })), skipDuplicates: true });
      if (picks.tickedArchitects.length) await tx.architectYear.createMany({ data: picks.tickedArchitects.map((architectId) => ({ architectId, year })), skipDuplicates: true });
    });
  } catch (e) {
    if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
  }
  return year;
}

const group = (rows: { year: number; id: string }[]) => {
  const out: Record<string, string[]> = {};
  for (const r of rows) (out[r.year] ??= []).push(r.id);
  return out;
};

export async function viewYears(): Promise<YearsView> {
  const current = await ensureCurrentYear();
  await ensureYearEndSnapshot(current);
  const [snapshots, years, customerYears, architectYears] = await Promise.all([
    listTemplateSnapshots(),
    prisma.businessYear.findMany({ orderBy: { year: "desc" } }),
    prisma.customerYear.findMany({ select: { customerId: true, year: true } }),
    prisma.architectYear.findMany({ select: { architectId: true, year: true } }),
  ]);
  return {
    current,
    years: years.map((y) => ({ year: y.year, createdAt: y.createdAt.toISOString() })),
    customers: group(customerYears.map((r) => ({ year: r.year, id: r.customerId }))),
    architects: group(architectYears.map((r) => ({ year: r.year, id: r.architectId }))),
    snapshots,
  };
}

export const yearProblem = (year: number): string | null =>
  !Number.isInteger(year) || year < 2000 ? "That year is not valid" : year > currentBusinessYear() + 1 ? "Only the next year can be prepared ahead" : null;

async function earlierIds(customerIds: string[], architectIds: string[], year: number) {
  const [customers, architects] = await Promise.all([
    prisma.customer.findMany({ where: { id: { in: customerIds }, deletedAt: null }, select: { id: true, name: true, createdAt: true } }),
    prisma.architect.findMany({ where: { id: { in: architectIds }, deletedAt: null }, select: { id: true, firstName: true, lastName: true, createdAt: true } }),
  ]);
  const before = (d: Date) => (yearOf(istDay(d)) ?? year) < year;
  return {
    customers: customers.filter((c) => before(c.createdAt)),
    architects: architects.filter((a) => before(a.createdAt)).map((a) => ({ id: a.id, name: `${a.firstName} ${a.lastName}`.trim() })),
  };
}

export async function addYearMembers(year: number, customerIds: string[], architectIds: string[], userId: string | null) {
  const found = await earlierIds(customerIds, architectIds, year);
  const result = await prisma.$transaction(async (tx) => {
    const existed = await tx.businessYear.findUnique({ where: { year }, select: { year: true } });
    if (!existed) await tx.businessYear.create({ data: { year, createdById: userId } });
    const c = found.customers.length ? await tx.customerYear.createMany({ data: found.customers.map((x) => ({ customerId: x.id, year, addedById: userId })), skipDuplicates: true }) : { count: 0 };
    const a = found.architects.length ? await tx.architectYear.createMany({ data: found.architects.map((x) => ({ architectId: x.id, year, addedById: userId })), skipDuplicates: true }) : { count: 0 };
    return { created: !existed, customers: c.count, architects: a.count };
  });
  return { ...result, names: { customers: found.customers.map((c) => c.name), architects: found.architects.map((a) => a.name) } };
}

export async function removeYearMembers(year: number, customerIds: string[], architectIds: string[]) {
  const [c, a] = await prisma.$transaction([
    prisma.customerYear.deleteMany({ where: { year, customerId: { in: customerIds } } }),
    prisma.architectYear.deleteMany({ where: { year, architectId: { in: architectIds } } }),
  ]);
  return { customers: c.count, architects: a.count };
}

export async function joinYearOfNewWork(date: string, customerId: string | null, architectId: string | null) {
  const year = yearOf(date) ?? currentBusinessYear();
  if (yearProblem(year)) return;
  const found = await earlierIds(customerId ? [customerId] : [], architectId ? [architectId] : [], year);
  if (found.customers.length) await prisma.customerYear.createMany({ data: found.customers.map((c) => ({ customerId: c.id, year })), skipDuplicates: true });
  if (found.architects.length) await prisma.architectYear.createMany({ data: found.architects.map((a) => ({ architectId: a.id, year })), skipDuplicates: true });
}

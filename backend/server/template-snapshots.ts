import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { toSnapshotData, type TemplateSnapshotData } from "@shared/template-snapshot";

export type TemplateSnapshotView = { year: number; takenAt: string | null; data: TemplateSnapshotData | null };

async function currentTemplates(): Promise<Prisma.InputJsonObject> {
  const [materialItems, furniturePrices, hardwarePrices, purchaseFurniturePrices, cabinetTypes, unitTypes, panelCalcSpecs, quoteTemplates] = await Promise.all([
    prisma.materialItem.findMany(),
    prisma.furniturePriceItem.findMany(),
    prisma.hardwarePriceItem.findMany(),
    prisma.purchaseFurniturePriceItem.findMany(),
    prisma.cabinetType.findMany(),
    prisma.unitType.findMany(),
    prisma.panelCalcSpec.findMany(),
    prisma.quoteTemplateSettings.findMany(),
  ]);
  return JSON.parse(JSON.stringify({ materialItems, furniturePrices, hardwarePrices, purchaseFurniturePrices, cabinetTypes, unitTypes, panelCalcSpecs, quoteTemplates })) as Prisma.InputJsonObject;
}

export async function takeTemplateSnapshot(year: number, userId: string | null): Promise<boolean> {
  if (await prisma.templateSnapshot.findUnique({ where: { year }, select: { year: true } })) return false;
  try {
    await prisma.templateSnapshot.create({ data: { year, data: await currentTemplates(), takenById: userId } });
    return true;
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return false;
    throw e;
  }
}

export async function ensureYearEndSnapshot(current: number) {
  const year = current - 1;
  if (await prisma.templateSnapshot.findUnique({ where: { year }, select: { year: true } })) return;
  const yearStart = new Date(`${current}-01-01T00:00:00+05:30`);
  const [made, customer, quote] = await Promise.all([
    prisma.businessYear.findUnique({ where: { year }, select: { year: true } }),
    prisma.customer.findFirst({ where: { createdAt: { lt: yearStart } }, select: { id: true } }),
    prisma.quote.findFirst({ where: { createdAt: { lt: yearStart } }, select: { id: true } }),
  ]);
  if (made || customer || quote) await takeTemplateSnapshot(year, null);
}

export const listTemplateSnapshots = async () =>
  (await prisma.templateSnapshot.findMany({ select: { year: true, takenAt: true }, orderBy: { year: "desc" } })).map((s) => ({ year: s.year, takenAt: s.takenAt.toISOString() }));

export async function readTemplateSnapshot(year: number): Promise<TemplateSnapshotView> {
  const row = await prisma.templateSnapshot.findUnique({ where: { year } });
  return row ? { year, takenAt: row.takenAt.toISOString(), data: toSnapshotData(row.data) } : { year, takenAt: null, data: null };
}

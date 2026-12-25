import "server-only";
import { prisma } from "./prisma";
import { quoteNumberWithCode } from "@shared/quote-number";

export async function quoteNoReader(): Promise<(q: { quoteNumber: string; productTypeId: string }) => string> {
  const types = await prisma.materialItem.findMany({ where: { category: "product-type" }, select: { id: true, description: true } });
  const codes = new Map(types.map((t) => [t.id, t.description]));
  return (q) => quoteNumberWithCode(q.quoteNumber, codes.get(q.productTypeId));
}

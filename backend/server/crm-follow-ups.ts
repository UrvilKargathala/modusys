import "server-only";
import { prisma } from "./prisma";
import { quietCustomerIds } from "@shared/crm-kpis";

export async function followUpCustomerIds(): Promise<string[]> {
  const customers = await prisma.$queryRaw<{ id: string; stage: string; lastUpdate: Date }[]>`
    SELECT c."id", c."stage",
      GREATEST(c."lastActivity", c."createdAt", m."at", g."at", t."at", q."at", s."at") AS "lastUpdate"
    FROM "Customer" c
    LEFT JOIN (SELECT "customerId", MAX("createdAt") AS "at" FROM "Message" GROUP BY 1) m ON m."customerId" = c."id"
    LEFT JOIN (SELECT "customerId", MAX("uploadedAt") AS "at" FROM "MediaAttachment" GROUP BY 1) g ON g."customerId" = c."id"
    LEFT JOIN (SELECT "linkedCustomerId", MAX("updatedAt") AS "at" FROM "Task" GROUP BY 1) t ON t."linkedCustomerId" = c."id"
    LEFT JOIN (SELECT "customerId", MAX("updatedAt") AS "at" FROM "Quote" WHERE "deletedAt" IS NULL GROUP BY 1) q ON q."customerId" = c."id"
    LEFT JOIN (SELECT "customerId", MAX("updatedAt") AS "at" FROM "Service" WHERE "deletedAt" IS NULL GROUP BY 1) s ON s."customerId" = c."id"
    WHERE c."deletedAt" IS NULL`;
  return quietCustomerIds(customers, new Date());
}

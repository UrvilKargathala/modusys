import { PrismaPg } from "@prisma/adapter-pg";

export function makeDbAdapter(connectionString: string | undefined) {
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  return new PrismaPg({ connectionString, keepAlive: true, connectionTimeoutMillis: 15_000, idleTimeoutMillis: 10_000 });
}

import "server-only";
import { prisma } from "./prisma";

export async function getManagedEmployeeIds(): Promise<string[]> {
  const [users, employees] = await Promise.all([
    prisma.user.findMany({ where: { status: "active" }, select: { email: true, employeeId: true } }),
    prisma.employee.findMany({ where: { isActive: true }, select: { id: true, email: true } }),
  ]);
  const linkedIds = new Set(users.map((u) => u.employeeId).filter((id): id is string => !!id));
  const emails = new Set(users.map((u) => u.email.trim().toLowerCase()));
  return employees
    .filter((e) => linkedIds.has(e.id) || (!!e.email && emails.has(e.email.trim().toLowerCase())))
    .map((e) => e.id);
}

import "server-only";
import { prisma } from "./prisma";

const norm = (email: string | null) => (email ?? "").trim().toLowerCase();

export async function isAnotherEmployeesEmail(email: string, user: { id: string; email: string }): Promise<boolean> {
  const wanted = norm(email);
  if (!wanted || wanted === norm(user.email)) return false;
  const [me, employees] = await Promise.all([
    prisma.user.findUnique({ where: { id: user.id }, select: { employeeId: true } }),
    prisma.employee.findMany({ where: { email: { not: null } }, select: { id: true, email: true } }),
  ]);
  return employees.some((e) => norm(e.email) === wanted && e.id !== me?.employeeId);
}

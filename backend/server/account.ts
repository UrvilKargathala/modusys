import "server-only";
import { prisma } from "./prisma";
import { getCurrentEmployee } from "./current-employee";

const date = (d: Date | null) => d?.toLocaleDateString("en-GB", { timeZone: "Asia/Kolkata" }) ?? null;

export async function getMyAccount() {
  const { user, employee } = await getCurrentEmployee();
  if (!user) return null;
  const [row, details] = await Promise.all([
    prisma.user.findUnique({ where: { id: user.id }, select: { createdAt: true, passwordUpdatedAt: true } }),
    employee
      ? prisma.employee.findUnique({
          where: { id: employee.id },
          select: { name: true, employeeNumber: true, department: true, designation: true, phone: true },
        })
      : null,
  ]);
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    joined: date(row?.createdAt ?? null),
    passwordChanged: date(row?.passwordUpdatedAt ?? null),
    employee: details,
  };
}

export type MyAccount = NonNullable<Awaited<ReturnType<typeof getMyAccount>>>;

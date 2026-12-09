import "server-only";
import { prisma } from "./prisma";
import { getSessionUser, type SessionUser } from "./require-user";

export async function getCurrentEmployee(): Promise<
  | { user: SessionUser; employee: { id: string; name: string } }
  | { user: SessionUser; employee: null }
  | { user: null; employee: null }
> {
  const user = await getSessionUser();
  if (!user) return { user: null, employee: null };
  const userRow = await prisma.user.findUnique({
    where: { id: user.id },
    select: { employeeId: true },
  });
  if (userRow?.employeeId) {
    const linked = await prisma.employee.findFirst({
      where: { id: userRow.employeeId, isActive: true },
      select: { id: true, name: true },
    });
    if (linked) return { user, employee: linked };
  }
  const byEmail = await prisma.employee.findFirst({
    where: { email: user.email, isActive: true },
    select: { id: true, name: true },
  });
  return { user, employee: byEmail };
}

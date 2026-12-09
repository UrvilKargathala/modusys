import "server-only";
import { redirect } from "next/navigation";
import { getSessionUser } from "./require-user";

export async function requireRoleOrRedirect(allowed: string[], fallback: string) {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");
  if (!allowed.includes(user.role)) redirect(fallback);
  return user;
}

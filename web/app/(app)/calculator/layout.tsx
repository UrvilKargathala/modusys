import { requireRoleOrRedirect } from "@backend/server/require-role";

export default async function CalculatorLayout({ children }: { children: React.ReactNode }) {
  await requireRoleOrRedirect(["admin", "super-admin"], "/crm");
  return <>{children}</>;
}

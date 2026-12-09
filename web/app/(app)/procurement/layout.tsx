import { requireRoleOrRedirect } from "@backend/server/require-role";

export default async function ProcurementLayout({ children }: { children: React.ReactNode }) {
  await requireRoleOrRedirect(["admin", "super-admin"], "/crm");
  return <>{children}</>;
}

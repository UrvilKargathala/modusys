import { requireRoleOrRedirect } from "@backend/server/require-role";
import { getMasters } from "@backend/server/accounts-data";
import { MastersProvider } from "@/components/accounts/masters-context";

export const dynamic = "force-dynamic";

export default async function AccountsLayout({ children }: { children: React.ReactNode }) {
  await requireRoleOrRedirect(["super-admin"], "/crm");
  const masters = await getMasters();
  return (
    <MastersProvider masters={masters}>
      <div className="accounts-print flex flex-col gap-5">{children}</div>
    </MastersProvider>
  );
}

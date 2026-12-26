import { redirect } from "next/navigation";
import { getSessionUser } from "@backend/server/require-user";
import { DriveSettingsForm } from "@/components/admin/drive-settings-form";

export const dynamic = "force-dynamic";

export default async function DriveSettingsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");
  if (user.role !== "super-admin") redirect("/crm");
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-heading text-2xl font-semibold text-grey-900">Google Drive</h1>
        <p className="text-sm font-body text-grey-500">
          Choose which customers have their task files copied to the shared drive. Files always stay in modusys too.
        </p>
      </div>
      <DriveSettingsForm />
    </div>
  );
}

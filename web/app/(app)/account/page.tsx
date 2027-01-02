import Link from "next/link";
import { redirect } from "next/navigation";
import { Camera, KeyRound } from "lucide-react";
import { getMyAccount } from "@backend/server/account";
import { getRole } from "@shared/constants/roles";
import type { RoleKey } from "@shared/constants/roles";
import { NameForm } from "@/components/account/name-form";
import { Preferences } from "@/components/account/preferences";
import { AccountCard, Detail, SettingRow } from "@/components/account/parts";
import { SignOutEverywhere } from "@/components/auth/sign-out-everywhere";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const account = await getMyAccount();
  if (!account) redirect("/sign-in");
  const { employee } = account;

  return (
    <div className="flex w-full flex-col gap-4 lg:gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-2xl font-semibold text-grey-900">Profile & Settings</h1>
        <p className="text-sm font-body text-grey-500">Your details, security and preferences.</p>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2 lg:gap-5">
      <div className="flex min-w-0 flex-col gap-4 lg:gap-5">
      <AccountCard title="Profile">
        <NameForm userId={account.id} name={account.name} />
        <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] gap-4">
          <Detail label="Email" value={account.email} />
          <Detail label="Role" value={getRole(account.role as RoleKey)?.label ?? "No role"} />
          <Detail label="Account created" value={account.joined} />
        </dl>
        <p className="text-xs font-body text-grey-500">
          {account.role === "super-admin" ? (
            <>Change your email in <Link href="/users" className="text-secondary hover:underline">User Management</Link>.</>
          ) : (
            "To change your email or role, ask a Super Admin."
          )}
        </p>
      </AccountCard>

      <AccountCard title="Work details">
        {employee ? (
          <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-4">
            <Detail label="Employee name" value={employee.name} />
            <Detail label="Employee number" value={employee.employeeNumber} />
            <Detail label="Department" value={employee.department} />
            <Detail label="Designation" value={employee.designation} />
            <Detail label="Phone" value={employee.phone} />
          </dl>
        ) : (
          <p className="text-sm font-body text-grey-500">
            Your login is not linked to an employee record. Ask a Super Admin to link it.
          </p>
        )}
      </AccountCard>

      </div>

      <div className="flex min-w-0 flex-col gap-4 lg:gap-5">
      <AccountCard title="Security">
        <SettingRow
          icon={<KeyRound className="h-[18px] w-[18px]" />}
          title="Password"
          hint={account.passwordChanged ? `Last changed on ${account.passwordChanged}` : "Change the password you sign in with."}
        >
          <Link href="/account/change-password" className={buttonVariants({ variant: "outline" })}>
            Change Password
          </Link>
        </SettingRow>
        <SettingRow icon={<Camera className="h-[18px] w-[18px]" />} title="Attendance photos" hint="See the selfies stored from your check-ins.">
          <Link href="/settings/privacy" className={buttonVariants({ variant: "outline" })}>
            Manage photos
          </Link>
        </SettingRow>
      </AccountCard>

      <Preferences />
      <SignOutEverywhere />
      </div>
      </div>
    </div>
  );
}

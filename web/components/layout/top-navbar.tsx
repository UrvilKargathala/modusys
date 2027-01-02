"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, LogOut, KeyRound, UserCog, UserRound, Download } from "lucide-react";
import { pwaInstallStore, usePwaInstall, isStandalone } from "@/lib/store/pwa-install-store";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { GlobalSearch } from "@/components/layout/global-search";
import { YearSwitcher } from "@/components/layout/year-switcher";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { TeamChatButton } from "@/components/crm/team-chat/team-chat-button";
import { NotificationPanel } from "@/components/layout/notification-panel";
import { SantaHat } from "@/components/festive/santa-hat";
import { SnowEdge } from "@/components/festive/snow-edge";
import { SnowMenuItem } from "@/components/festive/snow-menu-item";
import { useNotificationRows } from "@/components/layout/use-notification-rows";
import { useCurrentUser, signOut } from "@/lib/auth/session";
import { getRole } from "@shared/constants/roles";
import { unsaved } from "@/lib/unsaved/unsaved-store";

export function TopNavbar() {
  const router = useRouter();
  const currentUser = useCurrentUser();
  const roleLabel = currentUser.role === "no-role" ? "" : getRole(currentUser.role)?.label ?? currentUser.role;
  const { variant: pwaVariant } = usePwaInstall();

  const handleSignOut = () =>
    unsaved.leave(async () => {
      await signOut();
      router.push("/sign-in");
    });
  const { rows: notificationRows, markAllRead } = useNotificationRows();

  return (
    <header className="relative flex h-16 items-center justify-between gap-4 lg:hidden border-b border-grey-100 bg-card px-4 md:px-6">
      <SnowEdge className="inset-x-0 top-full z-[21] -mt-1.5 w-full" />
      <Link href="/crm" className="relative flex shrink-0 items-center gap-2 lg:hidden">
        <SantaHat className="-left-2 -top-2.5 w-6" />
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--avatar,#B08B8B)] font-heading text-sm font-bold text-white">
          M
        </div>
        <span className="hidden font-heading text-lg font-semibold text-grey-900 sm:inline">
          Modusys
        </span>
      </Link>

      <div className="flex shrink-0 items-center gap-2">
        <YearSwitcher />
        <GlobalSearch />

        <TeamChatButton />
        <NotificationPanel rows={notificationRows} onMarkAllRead={markAllRead} />

        <div className="lg:hidden">
        <DropdownMenu>
          <DropdownMenuTrigger className="flex items-center gap-2 rounded-full py-1 pl-1 pr-2 transition-colors hover:bg-light-600">
            <Avatar className="h-8 w-8">
              <AvatarFallback className="bg-primary-transparent text-primary">
                <UserRound className="h-4 w-4" />
              </AvatarFallback>
            </Avatar>
            <span className="hidden flex-col items-start leading-tight sm:flex">
              <span className="text-sm font-body font-medium text-grey-800">
                {currentUser.name || "Not signed in"}
              </span>
              <span className="text-xs font-body text-grey-400">{roleLabel}</span>
            </span>
            <ChevronDown className="hidden h-3.5 w-3.5 text-grey-400 sm:block" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-52">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="px-2.5 py-2 text-sm font-medium text-grey-700">
                {currentUser.name || "Not signed in"}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem render={<Link href="/account" />} className="flex items-center gap-2.5 whitespace-nowrap px-2.5 py-2 text-sm">
                <UserCog className="h-4 w-4 shrink-0 text-grey-400" />
                Profile & Settings
              </DropdownMenuItem>
              {pwaVariant && !isStandalone() && (
                <DropdownMenuItem
                  onClick={() => pwaInstallStore.show()}
                  className="flex items-center gap-2.5 whitespace-nowrap px-2.5 py-2 text-sm"
                >
                  <Download className="h-4 w-4 shrink-0 text-grey-400" />
                  Install App
                </DropdownMenuItem>
              )}
              <SnowMenuItem />
              <DropdownMenuItem
                render={<Link href="/account/change-password" />}
                className="flex items-center gap-2.5 whitespace-nowrap px-2.5 py-2 text-sm"
              >
                <KeyRound className="h-4 w-4 shrink-0 text-grey-400" />
                Change Password
              </DropdownMenuItem>
              <DropdownMenuItem
                variant="destructive"
                onClick={handleSignOut}
                className="flex items-center gap-2.5 whitespace-nowrap px-2.5 py-2 text-sm"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        </div>
      </div>
    </header>
  );
}

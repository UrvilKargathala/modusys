import { Sidebar } from "@/components/layout/sidebar";
import { TopNavbar } from "@/components/layout/top-navbar";
import { YearBanner } from "@/components/layout/year-banner";
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav";
import { TaskPanel } from "@/components/crm/tasks/task-panel";
import { AssignmentGreeter } from "@/components/crm/tasks/assignment-greeter";
import { TeamChatPopup } from "@/components/crm/team-chat/team-chat-popup";
import { CustomerPanel } from "@/components/crm/pipeline/customer-panel/customer-panel";
import { ArchitectPanel } from "@/components/architects/architect-panel";
import { AuthGuard } from "@/components/layout/auth-guard";
import { ResizableTables } from "@/components/layout/resizable-tables";
import { PaletteApplier } from "@/components/layout/palette-applier";
import { NoNumberArrows } from "@/components/layout/no-number-arrows";
import { PageEnter } from "@/components/layout/page-enter";
import { Snowfall } from "@/components/festive/snowfall";
import { LeaveGuard } from "@/components/layout/leave-guard";
import { SaveShortcut } from "@/components/layout/save-shortcut";
import { ComputerAlerts } from "@/components/layout/computer-alerts";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard>
      <div className="glass-app relative isolate flex h-dvh w-full overflow-hidden bg-[linear-gradient(135deg,var(--page-1)_0%,var(--page-2)_55%,var(--page-3)_100%)]">
        <div aria-hidden className="pointer-events-none absolute -top-24 right-0 -z-10 h-[30rem] w-[30rem] rounded-full bg-[#84CEF0]/35 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-28 -left-16 -z-10 h-[28rem] w-[28rem] rounded-full bg-[#FFD599]/22 blur-3xl" />
        <ResizableTables />
        <PaletteApplier />
        <NoNumberArrows />
        <LeaveGuard />
        <SaveShortcut />
        <ComputerAlerts />
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <TopNavbar />
          <YearBanner />
          <main className="flex-1 overflow-auto p-4 pb-20 lg:p-6 lg:pb-6">
            <PageEnter>{children}</PageEnter>
          </main>
        </div>
        <MobileBottomNav />
        <TaskPanel />
        <CustomerPanel />
        <ArchitectPanel />
        <TeamChatPopup />
        <AssignmentGreeter />
        <Snowfall burst />
      </div>
    </AuthGuard>
  );
}

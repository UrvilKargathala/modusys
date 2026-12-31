"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Settings, Plus } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { PipelineTab } from "@/components/crm/pipeline/pipeline-tab";
import { TaskFormDialog } from "@/components/crm/tasks/task-form-dialog";
import { TasksTab } from "@/components/crm/tasks/tasks-tab";
import { LeadsTab } from "@/components/crm/leads/leads-tab";
import { VendorsTab } from "@/components/crm/vendors/vendors-tab";
import { ServicesTab } from "@/components/crm/services/services-tab";
import { TeamChatBar } from "@/components/crm/team-chat/team-chat-bar";
import type { Drafts } from "@/components/crm/team-chat/team-chat-input";
import { TeamChatTab } from "@/components/crm/team-chat/team-chat-tab";
import { useTeamUnread } from "@/lib/chat/team-chat";
import { useLeads } from "@/lib/store/leads-store";
import { useArchitects } from "@/lib/store/architects-store";
import { getCurrentUser } from "@/lib/auth/session";
import { useTasks, visibleTasks } from "@/lib/store/tasks-store";
import { cn } from "@/lib/utils";

const tabLabels: Record<string, string> = {
  tickets: "Tickets",
  leads: "Leads",
  tasks: "Tasks",
  vendors: "Vendors",
  services: "Services",
  "team-chat": "Team Chat",
};

function CrmPageContent() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tab = searchParams.get("tab") ?? "tickets";
  const inChat = tab === "team-chat";
  const [drafts] = useState<Drafts>(() => new Map());
  const [addOpen, setAddOpen] = useState(false);
  const newLeadCount = useLeads().filter((l) => l.status === "new").length;
  const teamUnread = useTeamUnread();
  useArchitects();

  const currentUser = getCurrentUser();
  const canSeeAllTasks = currentUser.role === "super-admin" || currentUser.role === "admin";
  const allTasks = useTasks();
  const pendingTaskCount = visibleTasks(
    allTasks,
    currentUser.id,
    currentUser.role === "no-role" ? "staff" : currentUser.role,
    canSeeAllTasks ? "all" : "mine"
  ).filter((t) => !t.completed).length;

  const setTab = (value: string) => {
    const params = new URLSearchParams(searchParams);
    params.set("tab", value);
    window.history.replaceState(null, "", `${pathname}?${params}`);
  };

  useEffect(() => {
    if (!searchParams.get("tab")) setTab("tickets");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tabRow = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = tabRow.current;
    const active = row?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
    if (!row || !active) return;
    const box = row.getBoundingClientRect();
    const at = active.getBoundingClientRect();
    row.scrollLeft += at.left - box.left - (box.width - at.width) / 2;
  }, [tab]);

  return (
    <div className={cn("flex flex-col gap-6", !inChat && "min-h-[calc(100dvh-10rem)] lg:min-h-[calc(100dvh-3rem)]")}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-heading font-semibold text-grey-900">
            CRM · {tabLabels[tab] ?? "Tickets"}
          </h1>
          <p className="text-sm font-body text-grey-400">
            Manage your customer pipeline and track performance
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/admin/pipeline-stages" className={buttonVariants({ variant: "outline", size: "sm" })}>
            <Settings className="h-4 w-4" />
            Settings
          </Link>
          <Button size="sm" onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" />
            Create Task
          </Button>
        </div>
      </div>

      <Tabs value={tab} onValueChange={(value) => setTab(String(value))}>
        <div ref={tabRow} className="-m-2 overflow-x-auto p-2 scrollbar-hide">
          <TabsList>
            <TabsTrigger value="tickets" className="w-[100px] h-[25px]">Tickets</TabsTrigger>
            <TabsTrigger value="leads" className="w-[100px] h-[25px]">
              Leads
              {newLeadCount > 0 && (
                <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-error px-1 text-[10px] font-number font-medium text-white">
                  {newLeadCount > 9 ? "9+" : newLeadCount}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="tasks" className="w-[100px] h-[25px]">
              Tasks
              {pendingTaskCount > 0 && (
                <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-error px-1 text-[10px] font-number font-medium text-white">
                  {pendingTaskCount > 9 ? "9+" : pendingTaskCount}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="vendors" className="w-[100px] h-[25px]">Vendors</TabsTrigger>
            <TabsTrigger value="services" className="w-[100px] h-[25px]">Services</TabsTrigger>
            <TabsTrigger value="team-chat" className="w-[100px] h-[25px]">
              Team Chat
              {teamUnread > 0 && !inChat && (
                <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-error px-1 text-[10px] font-number font-medium text-white">
                  {teamUnread > 9 ? "9+" : teamUnread}
                </span>
              )}
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="tickets" className="pt-6">
          <PipelineTab />
        </TabsContent>

        <TabsContent value="leads" className="pt-6">
          <LeadsTab />
        </TabsContent>

        <TabsContent value="tasks" className="pt-6">
          <TasksTab />
        </TabsContent>

        <TabsContent value="vendors" className="pt-6">
          <VendorsTab />
        </TabsContent>

        <TabsContent value="services" className="pt-6">
          <ServicesTab />
        </TabsContent>

        <TabsContent value="team-chat" className="pt-6">
          <TeamChatTab drafts={drafts} />
        </TabsContent>
      </Tabs>

      {!inChat && <TeamChatBar drafts={drafts} />}

      <TaskFormDialog open={addOpen} onOpenChange={setAddOpen} />
    </div>
  );
}

export default function CrmPage() {
  return (
    <Suspense fallback={null}>
      <CrmPageContent />
    </Suspense>
  );
}

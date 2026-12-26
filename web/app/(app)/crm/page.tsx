"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Settings, Plus } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { PipelineTab } from "@/components/crm/pipeline/pipeline-tab";
import { TasksTab } from "@/components/crm/tasks/tasks-tab";
import { LeadsTab } from "@/components/crm/leads/leads-tab";
import { VendorsTab } from "@/components/crm/vendors/vendors-tab";
import { ServicesTab } from "@/components/crm/services/services-tab";
import { useLeads } from "@/lib/store/leads-store";
import { CustomerFormDialog } from "@/components/customers/customer-form-dialog";
import { customersStore } from "@/lib/store/customers-store";
import { useArchitects } from "@/lib/store/architects-store";
import { CURRENT_USER_ID, getCurrentUser } from "@/lib/auth/session";
import { toastStore } from "@/lib/store/toast-store";
import { useTasks, visibleTasks } from "@/lib/store/tasks-store";

const tabLabels: Record<string, string> = {
  tickets: "Tickets",
  leads: "Leads",
  tasks: "Tasks",
  vendors: "Vendors",
  services: "Services",
};

function CrmPageContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tab = searchParams.get("tab") ?? "tickets";
  const [addOpen, setAddOpen] = useState(false);
  const newLeadCount = useLeads().filter((l) => l.status === "new").length;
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
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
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
    <div className="flex flex-col gap-6">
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
            New Customer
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
      </Tabs>

      <CustomerFormDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        onSubmit={async (values) => {
          await customersStore.createCustomer({
            prefix: values.prefix,
            firstName: values.firstName,
            lastName: values.lastName,
            customerCode: values.customerCode,
            mobile: values.mobile,
            email: values.email,
            gst: values.gst,
            address: values.address,
            city: values.city,
            state: values.state,
            postcode: values.postcode,
            birthdayMonth: values.birthdayMonth,
            birthdayDay: values.birthdayDay,
            birthdayYear: values.birthdayYear,
            architectId: values.architectId,
            createdById: CURRENT_USER_ID,
          });
          toastStore.show(`${values.firstName} ${values.lastName} added to Upcoming Inquiry in Leads`, "success");
        }}
      />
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

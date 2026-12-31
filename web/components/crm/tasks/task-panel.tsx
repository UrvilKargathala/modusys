"use client";

import { useEffect, type ReactNode } from "react";
import { Check, Pencil, RotateCcw, Trash2, Users } from "lucide-react";
import { dmy } from "@/components/crm/services/service-date";
import { useTaskActions } from "@/components/crm/tasks/task-actions";
import { PersonName, PriorityTag } from "@/components/crm/tasks/task-bits";
import { TaskDate } from "@/components/crm/tasks/task-date";
import { TaskFiles } from "@/components/crm/tasks/task-file-list";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useCurrentUser } from "@/lib/auth/session";
import { customerPanelStore } from "@/lib/store/customer-panel-store";
import { useCustomers } from "@/lib/store/customers-store";
import { taskPanelStore, useOpenTaskId } from "@/lib/store/task-panel-store";
import { tasksStore, useTasks } from "@/lib/store/tasks-store";
import { useOrgUsers } from "@/lib/store/users-store";
import { markTask } from "@/lib/tasks/mark-task";
import { canManageTasks, canToggleTask } from "@shared/task-rules";

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-3 px-3 py-2">
      <dt className="text-sm font-body text-grey-500">{label}</dt>
      <dd className="min-w-0 text-sm font-body text-grey-900">{children}</dd>
    </div>
  );
}

export function TaskPanel() {
  const taskId = useOpenTaskId();
  const tasks = useTasks();
  const users = useOrgUsers();
  const user = useCurrentUser();
  const customers = useCustomers();
  const actions = useTaskActions(() => taskPanelStore.close());
  const userName = (id: string) => users.find((u) => u.id === id)?.name ?? "Unknown";
  const task = taskId ? tasks.find((t) => t.id === taskId) : undefined;
  const customer = task?.customerId ? customers.find((c) => c.id === task.customerId) : null;
  const canManage = canManageTasks(user);
  const canToggle = !!task && canToggleTask(user, task);

  useEffect(() => {
    if (taskId) void tasksStore.refetch();
  }, [taskId]);

  return (
    <Sheet open={taskId !== null} onOpenChange={(open) => !open && taskPanelStore.close()}>
      <SheetContent
        side="right"
        className="flex flex-col gap-0 p-0 data-[side=right]:w-screen sm:data-[side=right]:w-full sm:data-[side=right]:max-w-[420px]"
        showCloseButton
      >
        {task && (
          <>
            <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-5">
              <div className="flex flex-col items-start gap-2 pr-8">
                <SheetTitle className="max-w-full break-words font-heading text-lg font-semibold text-grey-900">{task.title}</SheetTitle>
                <PriorityTag priority={task.priority} />
                {task.description && (
                  <p className="max-w-full whitespace-pre-wrap break-words text-sm font-body text-grey-700">{task.description}</p>
                )}
              </div>

              <dl className="divide-y divide-grey-100 rounded-xl border border-grey-100 bg-card">
                <Fact label={task.completed ? "Status" : "Due"}>
                  <span className="flex flex-wrap items-center gap-x-3">
                    <TaskDate task={task} now={new Date()} canEdit={canManage} />
                    {!task.completed && task.dueDate && <span className="font-number text-grey-500">{dmy(task.dueDate)}</span>}
                  </span>
                </Fact>
                <Fact label="Assigned to">
                  <PersonName name={userName(task.assigneeId)} className="text-grey-900" />
                </Fact>
                {task.createdById !== task.assigneeId && (
                  <Fact label="Given by">
                    <PersonName name={userName(task.createdById)} className="text-grey-900" />
                  </Fact>
                )}
                {customer && (
                  <Fact label="Customer">
                    <button
                      type="button"
                      onClick={() => {
                        taskPanelStore.close();
                        customerPanelStore.open(customer.id);
                      }}
                      className="flex max-w-full items-center gap-1.5 text-left text-primary hover:underline"
                    >
                      <Users className="h-3.5 w-3.5 shrink-0" />
                      <span className="min-w-0 break-words">{customer.name}</span>
                    </button>
                  </Fact>
                )}
                {(task.priority === "low" || task.priority === "normal") && (
                  <Fact label="Priority">{task.priority === "low" ? "Low" : "Normal"}</Fact>
                )}
                {task.createdAt && (
                  <Fact label="Added on">
                    <span className="font-number">{dmy(task.createdAt)}</span>
                  </Fact>
                )}
              </dl>

              <TaskFiles key={task.id} task={task} nameOf={userName} />
            </div>

            {(canToggle || canManage) && (
              <div className="flex shrink-0 gap-2 border-t border-grey-100 p-4">
                {canToggle && (
                  <Button variant={task.completed ? "outline" : "default"} className="flex-1" onClick={() => void markTask(task)}>
                    {task.completed ? <RotateCcw className="h-4 w-4" /> : <Check className="h-4 w-4" />}
                    {task.completed ? "Mark as Pending" : "Mark Complete"}
                  </Button>
                )}
                {canManage && (
                  <>
                    <Button variant="outline" onClick={() => actions.edit(task)}>
                      <Pencil className="h-4 w-4" />
                      Edit
                    </Button>
                    <Button variant="outline" size="icon" aria-label="Delete task" title="Delete task" onClick={() => actions.askDelete(task)}>
                      <Trash2 className="h-4 w-4 text-error" />
                    </Button>
                  </>
                )}
              </div>
            )}
          </>
        )}
        {actions.dialogs}
      </SheetContent>
    </Sheet>
  );
}

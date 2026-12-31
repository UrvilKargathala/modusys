"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, CalendarClock, CalendarOff, CircleCheckBig, ListTodo, Search } from "lucide-react";
import { TabKpis } from "@/components/crm/tab-kpis";
import { useTaskActions } from "@/components/crm/tasks/task-actions";
import { CompletedGroup, TaskGroup } from "@/components/crm/tasks/task-group";
import type { TaskRowInfo } from "@/components/crm/tasks/task-row";
import { EmptyState } from "@/components/shared/empty-state";
import { SelectField } from "@/components/shared/select-field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useCurrentUser } from "@/lib/auth/session";
import { useCustomers } from "@/lib/store/customers-store";
import { tasksStore, useTaskLoadState, useTasks, visibleTasks, type Task, type TaskScope } from "@/lib/store/tasks-store";
import { useOrgUsers } from "@/lib/store/users-store";
import { groupByDue, groupByPerson, matchesSearch, newestDone } from "@/lib/tasks/task-groups";
import { cn } from "@/lib/utils";
import { taskDue } from "@shared/crm-kpis";
import { canManageTasks, canToggleTask } from "@shared/task-rules";

type Focus = "overdue" | "today" | "none" | "completed";

const NOTHING: Record<Focus, string> = {
  overdue: "Nothing is overdue.",
  today: "Nothing is due today.",
  none: "Every pending task has a due date.",
  completed: "No completed tasks yet.",
};

const FILTER = "h-9 w-full rounded-lg border border-grey-100 bg-card px-3 text-sm font-body text-grey-900 outline-none focus:border-primary sm:w-44";

export function TasksTab() {
  const me = useCurrentUser();
  const canManage = canManageTasks(me);
  const allTasks = useTasks();
  const load = useTaskLoadState();
  const users = useOrgUsers();
  const customers = useCustomers();
  const actions = useTaskActions();
  const [scope, setScope] = useState<TaskScope>(canManage ? "all" : "mine");
  const [person, setPerson] = useState("all");
  const [groupBy, setGroupBy] = useState<"due" | "person">("due");
  const [query, setQuery] = useState("");
  const [focus, setFocus] = useState<Focus | null>(null);

  const userNames = useMemo(() => new Map(users.map((u) => [u.id, u.name])), [users]);
  const customerNames = useMemo(() => new Map(customers.map((c) => [c.id, c.name])), [customers]);
  const nameOf = (id: string) => userNames.get(id) ?? "Unknown";
  const customerOf = (task: Task) => (task.customerId ? customerNames.get(task.customerId) : undefined);

  const picksPerson = canManage && scope === "all";
  const oneList = !canManage && scope === "mine";
  const inScope = visibleTasks(allTasks, me.id, me.role === "no-role" ? "staff" : me.role, scope).filter(
    (t) => !picksPerson || person === "all" || t.assigneeId === person
  );

  const now = new Date();
  const isIn = (task: Task, key: Focus) => (key === "completed" ? task.completed : !task.completed && taskDue(task.dueDate, now) === key);
  const card = (key: Focus) => ({
    value: load === "ready" ? inScope.filter((t) => isIn(t, key)).length : null,
    active: focus === key,
    onClick: () => setFocus(focus === key ? null : key),
  });

  const search = query.trim();
  const found = inScope.filter((t) => (!focus || isIn(t, focus)) && matchesSearch(search, t.title, t.description, customerOf(t), nameOf(t.assigneeId)));
  const pending = found.filter((t) => !t.completed);
  const completed = newestDone(found.filter((t) => t.completed));
  const groups = groupBy === "person" && !oneList ? groupByPerson(pending, nameOf, now) : groupByDue(pending, now);

  const info: TaskRowInfo = {
    now,
    nameOf,
    customerOf,
    canToggle: (task) => canToggleTask(me, task),
    canManage,
    onEdit: actions.edit,
    onDelete: actions.askDelete,
  };

  const nothing = () => {
    if (search) {
      return <EmptyState icon={Search} message={`No tasks match "${search}".`} cta={{ label: "Clear search", onClick: () => setQuery("") }} />;
    }
    if (focus) return <EmptyState icon={CircleCheckBig} message={NOTHING[focus]} cta={{ label: "Show all tasks", onClick: () => setFocus(null) }} />;
    return <EmptyState icon={ListTodo} message="No tasks here yet. Use Create Task above to add one." />;
  };

  return (
    <div className="flex flex-col gap-4">
      <TabKpis
        label="Task numbers"
        smallOnPhone
        items={[
          { label: "Overdue", icon: AlertTriangle, accent: "error", ...card("overdue") },
          { label: "Due today", icon: CalendarClock, accent: "orange", ...card("today") },
          { label: "No date", icon: CalendarOff, accent: "info", ...card("none") },
          { label: "Completed", icon: CircleCheckBig, accent: "success", ...card("completed") },
        ]}
      />

      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
        <div className="relative col-span-2 sm:min-w-52 sm:flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-grey-400" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search task, customer or person"
            aria-label="Search tasks"
            className="h-9 border-grey-100 bg-card pl-8"
          />
        </div>
        <SelectField aria-label="Which tasks" value={scope} onChange={(e) => setScope(e.target.value as TaskScope)} className={FILTER}>
          {canManage && <option value="all">All Tasks</option>}
          <option value="mine">My Tasks</option>
          <option value="assigned-by-me">Assigned by Me</option>
        </SelectField>
        {picksPerson && (
          <SelectField aria-label="Show tasks for" value={person} onChange={(e) => setPerson(e.target.value)} className={FILTER}>
            <option value="all">Everyone</option>
            <option value={me.id}>Me ({me.name})</option>
            {users
              .filter((u) => u.id !== me.id)
              .map((u) => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
          </SelectField>
        )}
        {!oneList && (
          <SelectField aria-label="Group tasks by" value={groupBy} onChange={(e) => setGroupBy(e.target.value as "due" | "person")} className={cn(FILTER, picksPerson && "col-span-2")}>
            <option value="due">Group by due date</option>
            <option value="person">Group by person</option>
          </SelectField>
        )}
      </div>

      {load === "loading" ? (
        <div role="status" aria-label="Loading tasks" className="flex flex-col gap-2">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : load === "error" ? (
        <EmptyState
          icon={AlertTriangle}
          message="Could not load the tasks. Check your connection and try again."
          cta={{ label: "Try again", onClick: () => void tasksStore.retryLoad() }}
        />
      ) : found.length === 0 ? (
        nothing()
      ) : (
        <div className="flex flex-col gap-5">
          {pending.length === 0 && !focus && !search && (
            <p className="px-1 text-sm font-body text-grey-600">All caught up. Nothing is pending here.</p>
          )}
          {groups.map((group) => (
            <TaskGroup key={group.key} group={group} info={info} />
          ))}
          {completed.length > 0 && (
            <CompletedGroup tasks={completed} info={info} forceOpen={focus === "completed" || (!!search && pending.length === 0)} />
          )}
        </div>
      )}

      {actions.dialogs}
    </div>
  );
}

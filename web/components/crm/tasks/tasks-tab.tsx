"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, CircleCheckBig, ListTodo, Search } from "lucide-react";
import { useTaskActions } from "@/components/crm/tasks/task-actions";
import { CompletedList, PlainTaskList, TaskSection } from "@/components/crm/tasks/task-group";
import type { TaskRowInfo } from "@/components/crm/tasks/task-row";
import { TASK_VIEWS, TaskViewTabs } from "@/components/crm/tasks/task-view-tabs";
import { EmptyState } from "@/components/shared/empty-state";
import { SelectField } from "@/components/shared/select-field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useCurrentUser } from "@/lib/auth/session";
import { useCustomers } from "@/lib/store/customers-store";
import { tasksStore, useTaskLoadState, useTasks, visibleTasks, type Task, type TaskScope } from "@/lib/store/tasks-store";
import { useOrgUsers } from "@/lib/store/users-store";
import { groupByPerson, groupToDo, inView, matchesSearch, newestDone, type TaskView } from "@/lib/tasks/task-groups";
import { canManageTasks, canToggleTask } from "@shared/task-rules";

const NOTHING: Record<TaskView, string> = {
  todo: "All caught up. Nothing is pending here.",
  late: "Nothing is late.",
  today: "Nothing is due today.",
  done: "No completed tasks yet.",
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
  const [groupBy, setGroupBy] = useState<"urgency" | "person">("urgency");
  const [query, setQuery] = useState("");
  const [view, setView] = useState<TaskView>("todo");

  const userNames = useMemo(() => new Map(users.map((u) => [u.id, u.name])), [users]);
  const customerNames = useMemo(() => new Map(customers.map((c) => [c.id, c.name])), [customers]);
  const nameOf = (id: string) => userNames.get(id) ?? "Unknown";
  const customerOf = (task: Task) => (task.customerId ? customerNames.get(task.customerId) : undefined);

  const picksPerson = canManage && scope === "all";
  const oneList = !canManage && scope === "mine";
  const personOf = (task: Task) => nameOf(oneList ? task.createdById : task.assigneeId);
  const inScope = visibleTasks(allTasks, me.id, me.role === "no-role" ? "staff" : me.role, scope).filter(
    (t) => !picksPerson || person === "all" || t.assigneeId === person
  );

  const now = new Date();
  const search = query.trim();
  const found = inScope.filter((t) => matchesSearch(search, t.title, t.description, customerOf(t), personOf(t)));
  const inTab = (tab: TaskView) => found.filter((t) => inView(t, tab, now));
  const counts = { todo: inTab("todo").length, late: inTab("late").length, today: inTab("today").length, done: inTab("done").length };
  const shown = inTab(view);
  const byPerson = groupBy === "person" && !oneList;
  const viewLabel = (tab: TaskView) => TASK_VIEWS.find((v) => v.value === tab)?.label ?? "";

  const info: TaskRowInfo = {
    now,
    personHeading: oneList ? "Given by" : "Person",
    personOf,
    nameOf,
    customerOf,
    canToggle: (task) => canToggleTask(me, task),
    canManage,
    onEdit: actions.edit,
    onDelete: actions.askDelete,
  };

  const nothing = () => {
    if (search) {
      const other = (["todo", "done"] as const).find((tab) => tab !== view && counts[tab] > 0);
      if (!other) return <EmptyState icon={Search} message={`No tasks match "${search}".`} cta={{ label: "Clear search", onClick: () => setQuery("") }} />;
      return (
        <EmptyState
          icon={Search}
          message={`Nothing in ${viewLabel(view)} matches "${search}".`}
          cta={{ label: `Show ${counts[other]} in ${viewLabel(other)}`, onClick: () => setView(other) }}
        />
      );
    }
    if (inScope.length === 0) return <EmptyState icon={ListTodo} message="No tasks here yet. Use Create Task above to add one." />;
    return <EmptyState icon={CircleCheckBig} message={NOTHING[view]} />;
  };

  const list = () => {
    if (view === "done") return <CompletedList tasks={newestDone(shown)} info={info} />;
    if (byPerson) {
      return groupByPerson(shown, nameOf, now).map((group, i) => (
        <TaskSection key={group.key} label={group.label} count={group.tasks.length} late={group.late} tasks={group.tasks} info={info} showHeadings={i === 0} />
      ));
    }
    const groups = groupToDo(shown, now);
    if (view !== "todo" || groups.length < 2) return <PlainTaskList label={viewLabel(view)} tasks={groups.flatMap((g) => g.tasks)} info={info} />;
    return groups.map((group) => <TaskSection key={group.key} label={group.label} tasks={group.tasks} info={info} />);
  };

  return (
    <div className="flex flex-col gap-4">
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
        {!oneList && view !== "done" && (
          <SelectField aria-label="Order tasks by" value={groupBy} onChange={(e) => setGroupBy(e.target.value as "urgency" | "person")} className={picksPerson ? `${FILTER} max-sm:col-span-2` : FILTER}>
            <option value="urgency">Most urgent first</option>
            <option value="person">Group by person</option>
          </SelectField>
        )}
      </div>

      <TaskViewTabs value={view} counts={load === "ready" ? counts : null} onChange={setView} />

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
      ) : shown.length === 0 ? (
        nothing()
      ) : (
        <div className="flex flex-col gap-5">{list()}</div>
      )}

      {actions.dialogs}
    </div>
  );
}

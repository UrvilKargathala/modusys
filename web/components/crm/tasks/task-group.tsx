"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { TaskRow, type TaskRowInfo } from "@/components/crm/tasks/task-row";
import { Button } from "@/components/ui/button";
import type { Task } from "@/lib/store/tasks-store";
import type { TaskGroup as Group } from "@/lib/tasks/task-groups";
import { cn } from "@/lib/utils";

const DONE_STEP = 20;
const HEADING = "font-heading text-sm font-semibold text-grey-900";

function Rows({ tasks, info }: { tasks: Task[]; info: TaskRowInfo }) {
  return (
    <ul className="@container divide-y divide-grey-100 overflow-hidden rounded-xl border border-grey-100 bg-card">
      {tasks.map((task) => (
        <TaskRow key={task.id} task={task} info={info} />
      ))}
    </ul>
  );
}

export function TaskGroup({ group, info }: { group: Group; info: TaskRowInfo }) {
  const overdue = group.key === "overdue";
  return (
    <section aria-label={group.label} className="flex flex-col gap-2">
      <div className="flex items-baseline gap-2 px-1">
        <h2 className={cn(HEADING, overdue && "text-error")}>{group.label}</h2>
        <span className="text-sm font-number text-grey-500">{group.tasks.length}</span>
        {!overdue && group.late > 0 && <span className="text-xs font-body font-medium text-error">{group.late} overdue</span>}
      </div>
      <Rows tasks={group.tasks} info={info} />
    </section>
  );
}

export function CompletedGroup({ tasks, info, forceOpen }: { tasks: Task[]; info: TaskRowInfo; forceOpen: boolean }) {
  const [opened, setOpened] = useState(false);
  const [shown, setShown] = useState(DONE_STEP);
  const open = forceOpen || opened;
  const left = tasks.length - shown;

  return (
    <section aria-label="Completed" className="flex flex-col gap-2">
      <h2 className={HEADING}>
        <button
          type="button"
          aria-expanded={open}
          disabled={forceOpen}
          onClick={() => setOpened(!opened)}
          className="flex items-center gap-2 rounded-md px-1 py-1 outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          {!forceOpen && <ChevronRight className={cn("h-4 w-4 text-grey-500 transition-transform motion-reduce:transition-none", open && "rotate-90")} />}
          Completed
          <span className="font-number font-normal text-grey-500">{tasks.length}</span>
        </button>
      </h2>
      {open && <Rows tasks={tasks.slice(0, shown)} info={info} />}
      {open && left > 0 && (
        <Button variant="outline" size="sm" className="self-center" onClick={() => setShown(shown + DONE_STEP)}>
          Show {Math.min(left, DONE_STEP)} more
        </Button>
      )}
    </section>
  );
}

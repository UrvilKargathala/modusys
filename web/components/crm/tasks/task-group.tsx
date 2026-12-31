"use client";

import { useState } from "react";
import { TASK_COLUMNS, TaskRow, type TaskRowInfo } from "@/components/crm/tasks/task-row";
import { Button } from "@/components/ui/button";
import type { Task } from "@/lib/store/tasks-store";
import { cn } from "@/lib/utils";

const DONE_STEP = 20;

type ListProps = { tasks: Task[]; info: TaskRowInfo; dateHeading?: string; showHeadings?: boolean };

function TaskList({ tasks, info, dateHeading = "When", showHeadings = true }: ListProps) {
  return (
    <div className="@container overflow-hidden rounded-xl border border-grey-100 bg-card">
      {showHeadings && (
        <div aria-hidden className={cn("hidden border-b border-grey-100 px-4 py-2 text-xs font-body text-grey-500 @3xl:grid", TASK_COLUMNS)}>
          <span className="col-start-2">Task</span>
          <span>{info.personHeading}</span>
          <span>{dateHeading}</span>
        </div>
      )}
      <ul className="divide-y divide-grey-100">
        {tasks.map((task) => (
          <TaskRow key={task.id} task={task} info={info} />
        ))}
      </ul>
    </div>
  );
}

export function TaskSection({ label, count, late = 0, ...list }: ListProps & { label: string; count?: number; late?: number }) {
  return (
    <section aria-label={label} className="flex flex-col gap-2">
      <div className="flex items-baseline gap-2 px-1">
        <h2 className="font-heading text-sm font-semibold text-grey-900">{label}</h2>
        {count !== undefined && <span className="text-sm font-number text-grey-500">{count}</span>}
        {late > 0 && <span className="text-xs font-body font-medium text-error">{late} late</span>}
      </div>
      <TaskList {...list} />
    </section>
  );
}

export function PlainTaskList({ label, ...list }: ListProps & { label: string }) {
  return (
    <section aria-label={label}>
      <TaskList {...list} />
    </section>
  );
}

export function CompletedList({ tasks, info }: { tasks: Task[]; info: TaskRowInfo }) {
  const [shown, setShown] = useState(DONE_STEP);
  const left = tasks.length - shown;
  return (
    <div className="flex flex-col gap-3">
      <PlainTaskList label="Completed" tasks={tasks.slice(0, shown)} info={info} dateHeading="Completed" />
      {left > 0 && (
        <Button variant="outline" size="sm" className="self-center" onClick={() => setShown(shown + DONE_STEP)}>
          Show {Math.min(left, DONE_STEP)} more
        </Button>
      )}
    </div>
  );
}

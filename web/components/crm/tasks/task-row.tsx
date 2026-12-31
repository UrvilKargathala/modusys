"use client";

import { Check, EllipsisVertical, Paperclip, Pencil, Trash2, Users } from "lucide-react";
import { PersonName, PriorityTag } from "@/components/crm/tasks/task-bits";
import { TaskDate } from "@/components/crm/tasks/task-date";
import { GlassDropdownMenu, GlassDropdownMenuContent, GlassDropdownMenuItem } from "@/components/liquid-glass/glass-dropdown-menu";
import { GlassIconMenuTrigger } from "@/components/shared/glass-icon-menu-trigger";
import { taskPanelStore } from "@/lib/store/task-panel-store";
import type { Task } from "@/lib/store/tasks-store";
import { agoText } from "@/lib/tasks/due-text";
import { markTask } from "@/lib/tasks/mark-task";
import { cn } from "@/lib/utils";

export const TASK_COLUMNS = "@3xl:grid-cols-[1.5rem_minmax(0,1fr)_11rem_10rem_2.5rem_2rem] @3xl:gap-x-4";

export type TaskRowInfo = {
  now: Date;
  personHeading: string;
  personOf: (task: Task) => string;
  nameOf: (userId: string) => string;
  customerOf: (task: Task) => string | undefined;
  canToggle: (task: Task) => boolean;
  canManage: boolean;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
};

export function TaskRow({ task, info }: { task: Task; info: TaskRowInfo }) {
  const { now, personOf, nameOf, customerOf, canToggle, canManage, onEdit, onDelete } = info;
  const customer = customerOf(task);
  const files = task.files.length;
  const age = task.createdAt ? `${task.createdById === task.assigneeId ? "Added" : "Given"} ${agoText(task.createdAt, now)}` : undefined;

  return (
    <li
      className={cn(
        "relative grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1 px-3 py-3 transition-colors hover:bg-light-600 @3xl:items-center @3xl:px-4 @3xl:py-2.5",
        TASK_COLUMNS
      )}
    >
      <label className={cn("relative z-10 -m-2 flex w-fit p-2", canToggle(task) ? "cursor-pointer" : "cursor-not-allowed")}>
        <input
          type="checkbox"
          checked={task.completed}
          disabled={!canToggle(task)}
          onChange={() => void markTask(task)}
          title={canToggle(task) ? undefined : `Only ${nameOf(task.assigneeId)} or a Super Admin can mark this task`}
          aria-label={`Mark "${task.title}" as ${task.completed ? "pending" : "completed"}`}
          className="peer h-5 w-5 cursor-[inherit] appearance-none rounded-full border-[1.5px] border-grey-300 bg-card outline-none transition-colors checked:border-success checked:bg-success enabled:hover:border-success focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-50"
        />
        <Check aria-hidden strokeWidth={3} className="pointer-events-none absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 text-white opacity-0 peer-checked:opacity-100" />
      </label>

      <div className="flex min-w-0 flex-col gap-0.5">
        <div className="min-w-0">
          <button
            type="button"
            onClick={() => taskPanelStore.open(task.id)}
            className={cn(
              "mr-2 max-w-full break-words text-left align-middle text-sm font-body font-semibold outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-primary",
              task.completed ? "text-grey-500" : "text-grey-900"
            )}
          >
            <span className="line-clamp-2">{task.title}</span>
          </button>
          {!task.completed && <PriorityTag priority={task.priority} />}
        </div>
        {customer && (
          <span className="flex min-w-0 items-center gap-1 text-xs font-body text-grey-600">
            <Users className="h-3 w-3 shrink-0" />
            <span className="truncate">{customer}</span>
          </span>
        )}
      </div>

      <div className="col-span-2 col-start-2 row-start-2 flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 @3xl:contents">
        <PersonName name={personOf(task)} className="@3xl:col-start-3 @3xl:row-start-1" />
        <div className="relative z-10 @3xl:col-start-4 @3xl:row-start-1">
          <TaskDate task={task} now={now} canEdit={canManage} age={age} />
        </div>
        {files > 0 && (
          <span className="flex items-center gap-1 text-xs font-number text-grey-500 @3xl:col-start-5 @3xl:row-start-1">
            <Paperclip className="h-3.5 w-3.5" />
            {files}
            <span className="sr-only">{files === 1 ? "file" : "files"}</span>
          </span>
        )}
      </div>

      {canManage && (
        <div className="relative z-10 col-start-3 row-start-1 -my-0.5 @3xl:col-start-6">
          <GlassDropdownMenu>
            <GlassIconMenuTrigger aria-label={`More actions for "${task.title}"`} title="More actions">
              <EllipsisVertical className="h-4 w-4" />
            </GlassIconMenuTrigger>
            <GlassDropdownMenuContent align="end" className="font-body text-sm">
              <GlassDropdownMenuItem className="text-sm" onSelect={() => onEdit(task)}>
                <Pencil className="h-4 w-4 text-grey-400" />
                Edit
              </GlassDropdownMenuItem>
              <GlassDropdownMenuItem className="text-sm text-error" onSelect={() => onDelete(task)}>
                <Trash2 className="h-4 w-4" />
                Delete
              </GlassDropdownMenuItem>
            </GlassDropdownMenuContent>
          </GlassDropdownMenu>
        </div>
      )}
    </li>
  );
}

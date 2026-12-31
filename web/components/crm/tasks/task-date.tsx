"use client";

import { useState } from "react";
import { CalendarPlus } from "lucide-react";
import { dmy } from "@/components/crm/services/service-date";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SAVE_BUTTON } from "@/lib/layout/save-shortcut";
import { tasksStore, type Task } from "@/lib/store/tasks-store";
import { toastStore } from "@/lib/store/toast-store";
import { dayFromToday, dueText } from "@/lib/tasks/due-text";
import { cn } from "@/lib/utils";
import { taskDue } from "@shared/crm-kpis";

const QUICK = [
  { label: "Today", days: 0 },
  { label: "Tomorrow", days: 1 },
  { label: "In 7 days", days: 7 },
];

function DateForm({ task, onDone }: { task: Task; onDone: () => void }) {
  const [date, setDate] = useState(task.dueDate);
  const [saving, setSaving] = useState(false);

  const save = async (dueDate: string) => {
    setSaving(true);
    try {
      await tasksStore.updateTask(task.id, { dueDate });
      onDone();
      toastStore.show(dueDate ? `Due date set to ${dmy(dueDate)}` : "Due date removed", "success");
    } catch (e) {
      toastStore.show(e instanceof Error ? e.message : "Could not save the date. Try again.", "error");
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save(date);
      }}
      className="flex flex-col gap-3"
    >
      <div className="grid grid-cols-3 gap-1.5">
        {QUICK.map((q) => (
          <Button key={q.label} type="button" variant="outline" size="sm" disabled={saving} onClick={() => void save(dayFromToday(q.days))}>
            {q.label}
          </Button>
        ))}
      </div>
      <div className="flex gap-2">
        <Input
          type="date"
          aria-label="Due date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="h-9 min-w-0 flex-1 border-grey-100 bg-card px-3 font-number"
        />
        <Button {...SAVE_BUTTON} type="submit" className="h-9" disabled={saving || !date || date === task.dueDate}>
          Save
        </Button>
      </div>
      {task.dueDate && (
        <Button type="button" variant="ghost" size="sm" disabled={saving} onClick={() => void save("")}>
          Remove date
        </Button>
      )}
    </form>
  );
}

type TaskDateProps = { task: Task; now: Date; canEdit: boolean; age?: string; className?: string };

export function TaskDate({ task, now, canEdit, age, className }: TaskDateProps) {
  const [open, setOpen] = useState(false);
  const look = "text-sm font-body";

  if (task.completed) {
    return <span className={cn(look, "text-grey-500", className)}>{task.completedAt ? `Done ${dmy(task.completedAt)}` : "Done"}</span>;
  }

  const due = taskDue(task.dueDate, now);
  const text = due === "none" ? age ?? (canEdit ? "Set date" : "No date") : dueText(task.dueDate, now);
  const tone =
    due === "overdue" ? "font-semibold text-error" : due === "today" ? "font-semibold text-grey-900" : due === "none" && canEdit && !age ? "text-primary" : "text-grey-600";
  const title = task.dueDate ? `Due ${dmy(task.dueDate)}` : canEdit ? "Set a due date" : undefined;

  if (!canEdit) return <span title={title} className={cn(look, tone, className)}>{text}</span>;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        title={title}
        aria-label={task.dueDate ? `Due ${dmy(task.dueDate)}, ${text}. Change the date of "${task.title}"` : `${text}. Set a due date for "${task.title}"`}
        className={cn(look, tone, "-mx-1.5 flex w-fit items-center gap-1.5 rounded-md px-1.5 py-1 text-left outline-none hover:bg-grey-100 focus-visible:ring-2 focus-visible:ring-primary", className)}
      >
        {text}
        {due === "none" && age && <CalendarPlus className="h-3.5 w-3.5 shrink-0 text-grey-400" />}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-3">
        <DateForm task={task} onDone={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  );
}

import type { TaskView } from "@/lib/tasks/task-groups";
import { cn } from "@/lib/utils";

export const TASK_VIEWS: { value: TaskView; label: string }[] = [
  { value: "todo", label: "To do" },
  { value: "late", label: "Late" },
  { value: "today", label: "Today" },
  { value: "done", label: "Completed" },
];

type Props = { value: TaskView; counts: Record<TaskView, number> | null; onChange: (view: TaskView) => void };

export function TaskViewTabs({ value, counts, onChange }: Props) {
  return (
    <div role="group" aria-label="Show tasks" className="flex overflow-x-auto border-b border-grey-100 scrollbar-hide">
      {TASK_VIEWS.map((view) => {
        const active = view.value === value;
        const late = view.value === "late" && !!counts?.late;
        return (
          <button
            key={view.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(view.value)}
            className={cn(
              "flex shrink-0 items-center gap-1.5 border-b-2 px-2.5 py-2.5 text-sm font-body font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary sm:px-4",
              active ? "border-primary text-primary" : "border-transparent text-grey-600 hover:text-grey-900"
            )}
          >
            {view.label}
            {counts && <span className={cn("font-number", late ? "text-error" : !active && "text-grey-500")}>{counts[view.value]}</span>}
          </button>
        );
      })}
    </div>
  );
}

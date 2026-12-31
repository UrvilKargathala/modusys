"use client";

import { useState } from "react";
import { TaskEditDialog } from "@/components/crm/tasks/task-edit-dialog";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { tasksStore, type Task } from "@/lib/store/tasks-store";
import { toastStore } from "@/lib/store/toast-store";

function deleteNote(task: Task) {
  const files = task.files.length === 0 ? "" : task.customerId ? " Its files stay in the customer's Media and chat." : " Its files are deleted too.";
  return `"${task.title}" will be deleted for good.${files} This cannot be undone.`;
}

export function useTaskActions(onDeleted?: () => void) {
  const [task, setTask] = useState<Task | null>(null);
  const [doing, setDoing] = useState<"edit" | "delete" | null>(null);

  const start = (next: "edit" | "delete") => (picked: Task) => {
    setTask(picked);
    setDoing(next);
  };

  const remove = async () => {
    if (!task) return;
    try {
      await tasksStore.deleteTask(task.id);
      onDeleted?.();
      toastStore.show("Task deleted", "success");
    } catch (e) {
      toastStore.show(e instanceof Error ? e.message : "Could not delete the task. Try again.", "error");
    }
  };

  const dialogs = task && (
    <>
      {doing === "edit" && <TaskEditDialog key={task.id} task={task} onClose={() => setDoing(null)} />}
      <ConfirmDialog
        open={doing === "delete"}
        onOpenChange={(open) => !open && setDoing(null)}
        title="Delete this task?"
        description={deleteNote(task)}
        onConfirm={remove}
      />
    </>
  );

  return { edit: start("edit"), askDelete: start("delete"), dialogs };
}

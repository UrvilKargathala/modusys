import { tasksStore, type Task } from "@/lib/store/tasks-store";
import { toastStore } from "@/lib/store/toast-store";

const FAILED = "Could not update the task. Check your connection and try again.";
const UNDO_MS = 6000;

async function undo(taskId: string) {
  try {
    await tasksStore.setCompleted(taskId, false);
  } catch {
    toastStore.show(FAILED, "error");
  }
}

export async function markTask(task: Task) {
  const saved = await tasksStore.toggleComplete(task.id);
  if (!saved) toastStore.show(FAILED, "error");
  else if (task.completed) toastStore.show("Task moved back to pending", "success");
  else toastStore.show("Task completed", "success", { durationMs: UNDO_MS, action: { label: "Undo", onClick: () => void undo(task.id) } });
}

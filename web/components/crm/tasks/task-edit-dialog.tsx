"use client";

import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CustomerSelect } from "@/components/crm/tasks/customer-select";
import { UserPicker } from "@/components/crm/tasks/user-picker";
import { SelectField } from "@/components/shared/select-field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { typedNote } from "@/lib/capital-first";
import { SAVE_BUTTON } from "@/lib/layout/save-shortcut";
import { tasksStore, type Task, type TaskEdit } from "@/lib/store/tasks-store";
import { toastStore } from "@/lib/store/toast-store";
import { useCloseGuard } from "@/lib/unsaved/use-unsaved";
import { priorities } from "@shared/constants/priority";

const editSchema = z.object({
  title: z.string().trim().min(1, "Title is required"),
  description: z.string().trim(),
  dueDate: z.string(),
  priority: z.enum(["low", "normal", "high", "urgent"]),
  assigneeId: z.string().min(1, "Pick who does this task"),
  customerId: z.string(),
});

type EditValues = z.infer<typeof editSchema>;

export function TaskEditDialog({ task, onClose }: { task: Task; onClose: () => void }) {
  const {
    register,
    control,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting, dirtyFields, isDirty },
  } = useForm<EditValues>({
    resolver: zodResolver(editSchema),
    defaultValues: {
      title: task.title,
      description: task.description,
      dueDate: task.dueDate,
      priority: task.priority,
      assigneeId: task.assigneeId,
      customerId: task.customerId ?? "",
    },
  });
  const values = watch();
  const sharesFiles = task.files.length > 0 && !!values.customerId && values.customerId !== task.customerId;

  const change = useCloseGuard(true, values, "this task", (next) => {
    if (!next) onClose();
  });

  const onSubmit = async (saved: EditValues) => {
    const { customerId, ...rest } = Object.fromEntries(
      Object.entries(saved).filter(([key]) => dirtyFields[key as keyof EditValues])
    ) as Partial<EditValues>;
    const edit: TaskEdit = customerId === undefined ? rest : { ...rest, customerId: customerId || null };
    try {
      await tasksStore.updateTask(task.id, edit);
      onClose();
      toastStore.show("Task saved", "success");
    } catch (e) {
      toastStore.show(e instanceof Error ? e.message : "Could not save the task. Try again.", "error");
    }
  };

  return (
    <Dialog open onOpenChange={change}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
        <DialogHeader className="shrink-0 border-b border-grey-100 py-4 pl-4 pr-12 sm:pl-6">
          <DialogTitle>Edit Task</DialogTitle>
          <DialogDescription>Files are added and removed in the task itself.</DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} noValidate className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-5 sm:px-6">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="edit-task-title">Title</Label>
              <Input id="edit-task-title" className="h-9.5 border-grey-100 bg-card px-3" aria-invalid={!!errors.title} {...register("title")} />
              {errors.title && <span className="text-xs font-body text-error">{errors.title.message}</span>}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="edit-task-description">Description (optional)</Label>
              <textarea
                id="edit-task-description"
                rows={3}
                {...register("description")}
                onChange={(e) => {
                  typedNote(e);
                  void register("description").onChange(e);
                }}
                className="min-h-20 w-full resize-y rounded-lg border border-grey-100 bg-card px-3 py-2 text-sm font-body text-grey-900 outline-none focus:border-primary"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex min-w-0 flex-col gap-1.5">
                <Label htmlFor="edit-task-due">Due Date (optional)</Label>
                <Input id="edit-task-due" type="date" className="h-9.5 border-grey-100 bg-card px-3 font-number" {...register("dueDate")} />
              </div>
              <div className="flex min-w-0 flex-col gap-1.5">
                <Label htmlFor="edit-task-priority">Priority</Label>
                <Controller
                  control={control}
                  name="priority"
                  render={({ field }) => (
                    <SelectField
                      id="edit-task-priority"
                      value={field.value}
                      onChange={(e) => field.onChange(e.target.value)}
                      className="w-full rounded-lg border border-grey-100 bg-card px-3 py-2 text-sm font-body text-grey-900 outline-none focus:border-primary"
                    >
                      {priorities.map((p) => (
                        <option key={p.key} value={p.key}>{p.label}</option>
                      ))}
                    </SelectField>
                  )}
                />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="edit-task-assignee">Assigned To</Label>
              <Controller
                control={control}
                name="assigneeId"
                render={({ field }) => <UserPicker id="edit-task-assignee" value={field.value} onChange={field.onChange} />}
              />
              {errors.assigneeId && <span className="text-xs font-body text-error">{errors.assigneeId.message}</span>}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="edit-task-customer">Linked Customer (optional)</Label>
              <Controller
                control={control}
                name="customerId"
                render={({ field }) => (
                  <CustomerSelect id="edit-task-customer" value={field.value} onChange={(e) => field.onChange(e.target.value)} emptyLabel="None" />
                )}
              />
              {sharesFiles && (
                <span role="status" className="text-xs font-body text-grey-500">
                  This task&apos;s files will also be added to this customer&apos;s Media and chat.
                </span>
              )}
            </div>
          </div>
          <DialogFooter className="mx-0 mb-0 shrink-0 flex-row justify-end px-4 py-3 sm:px-6">
            <Button type="button" variant="outline" className="flex-1 sm:flex-none" onClick={() => change(false)}>
              Cancel
            </Button>
            <Button {...SAVE_BUTTON} type="submit" disabled={isSubmitting || !isDirty} className="flex-1 sm:min-w-32 sm:flex-none">
              {isSubmitting ? "Saving…" : "Save Changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

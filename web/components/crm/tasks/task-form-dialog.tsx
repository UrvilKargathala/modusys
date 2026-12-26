"use client";

import { useRef, useState } from "react";
import { SelectField } from "@/components/shared/select-field";
import { useForm, useWatch, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { UsersPicker } from "@/components/crm/tasks/user-picker";
import { TaskFilePicker, type PickedFile } from "@/components/crm/tasks/task-files";
import { tasksStore, type TaskUpload } from "@/lib/store/tasks-store";
import { priorities } from "@shared/constants/priority";
import { shortAddress } from "@shared/customer-address";
import { TASK_MAX_ASSIGNEES } from "@shared/task-rules";
import { useEffectivePipelineStages } from "@/lib/store/custom-pipeline-stages-store";
import { customersStore, useCustomers } from "@/lib/store/customers-store";
import { useCurrentUser } from "@/lib/auth/session";
import { toastStore } from "@/lib/store/toast-store";
import { cn } from "@/lib/utils";
import { typedNote } from "@/lib/capital-first";

const taskSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string(),
  dueDate: z.string(),
  assigneeIds: z.array(z.string()).min(1, "Pick at least one assignee").max(TASK_MAX_ASSIGNEES),
  priority: z.enum(["low", "normal", "high", "urgent"]),
  customerId: z.string(),
  moveToStage: z.string(),
});

type TaskFormValues = z.infer<typeof taskSchema>;

export function TaskFormDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const customers = useCustomers();
  const currentUser = useCurrentUser();
  const [picked, setPicked] = useState<PickedFile[]>([]);
  const attempt = useRef(0);
  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<TaskFormValues>({
    resolver: zodResolver(taskSchema),
    defaultValues: {
      title: "",
      description: "",
      dueDate: "",
      assigneeIds: [currentUser.id],
      priority: "normal",
      customerId: "",
      moveToStage: "",
    },
  });

  const stages = useEffectivePipelineStages();
  const customerId = useWatch({ control, name: "customerId" });
  const people = useWatch({ control, name: "assigneeIds" }).length;
  const customer = customers.find((c) => c.id === customerId);
  const currentStage = stages.find((s) => s.key === customer?.stage);
  const customerField = register("customerId");

  const clear = () => {
    attempt.current += 1;
    setPicked([]);
    reset();
  };

  const uploadPicked = async (stillOpen: () => boolean): Promise<TaskUpload[] | null> => {
    const files: TaskUpload[] = [];
    for (const p of picked) {
      const patch = (next: Partial<PickedFile>) => setPicked((all) => all.map((x) => (x.id === p.id ? { ...x, ...next } : x)));
      let key = p.key;
      if (!key) {
        try {
          key = await tasksStore.uploadFile(p.file, (percent) => patch({ percent }));
        } catch {
          patch({ percent: null });
          if (stillOpen()) toastStore.show(`Could not upload ${p.file.name}. Try again.`, "error");
          return null;
        }
        patch({ key, percent: 100 });
      }
      if (!stillOpen()) return null;
      files.push({ key, name: p.file.name });
    }
    return files;
  };

  const onSubmit = async (values: TaskFormValues) => {
    const mine = attempt.current;
    const files = await uploadPicked(() => attempt.current === mine);
    if (!files) return;
    const stage = values.customerId ? stages.find((s) => s.key === values.moveToStage) : undefined;
    try {
      await tasksStore.createTask({
        title: values.title,
        description: values.description,
        dueDate: values.dueDate,
        assigneeIds: values.assigneeIds,
        priority: values.priority,
        customerId: values.customerId || null,
        files,
        moveToStage: stage?.key,
      });
      if (stage) customersStore.stageMovedOnServer(values.customerId, stage.key);
      clear();
      onOpenChange(false);
      const created = values.assigneeIds.length > 1 ? `Task given to ${values.assigneeIds.length} people` : "Task created";
      toastStore.show(stage ? `${created} and customer moved to ${stage.label}` : created, "success");
    } catch (err) {
      toastStore.show(err instanceof Error ? err.message : "Failed to create task", "error");
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) clear();
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create Task</DialogTitle>
          <DialogDescription>Add a task and assign it to one or more team members.</DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} noValidate className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="task-title">Title</Label>
            <Input id="task-title" placeholder="e.g. Follow up on quote" {...register("title")} />
            {errors.title && <span className="text-xs font-body text-error">{errors.title.message}</span>}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="task-description">Description (optional)</Label>
            <textarea
              id="task-description"
              rows={3}
              placeholder="Add any extra context"
              {...register("description")} onChange={(e) => { typedNote(e); void register("description").onChange(e); }}
              className="w-full resize-none rounded-lg border border-grey-100 bg-card px-3 py-2 text-sm font-body text-grey-900 outline-none focus:border-primary"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="task-due-date">Due Date (optional)</Label>
              <Input id="task-due-date" type="date" className="font-number" {...register("dueDate")} />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="task-priority">Priority</Label>
              <SelectField
                id="task-priority"
                {...register("priority")}
                defaultValue="normal"
                className="w-full rounded-lg border border-grey-100 bg-card px-3 py-2 text-sm font-body text-grey-900 outline-none focus:border-primary"
              >
                {priorities.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.label}
                  </option>
                ))}
              </SelectField>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="task-assignees">Assignees</Label>
            <Controller
              control={control}
              name="assigneeIds"
              render={({ field }) => (
                <UsersPicker id="task-assignees" value={field.value} onChange={field.onChange} max={TASK_MAX_ASSIGNEES} />
              )}
            />
            {people > 1 && (
              <span className="text-xs font-body text-grey-500">Each person gets their own task to mark done.</span>
            )}
            {errors.assigneeIds && (
              <span className="text-xs font-body text-error">{errors.assigneeIds.message}</span>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="task-customer">Linked Customer (optional)</Label>
            <SelectField
              id="task-customer"
              {...customerField}
              onChange={(e) => {
                setValue("moveToStage", "");
                void customerField.onChange(e);
              }}
              defaultValue=""
              searchPlaceholder="Search name or address"
              menuClassName="w-(--anchor-width) min-w-72"
              className="w-full rounded-lg border border-grey-100 bg-card px-3 py-2 text-sm font-body text-grey-900 outline-none focus:border-primary"
            >
              <option value="">None</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id} data-hint={shortAddress(c)}>
                  {c.name}
                </option>
              ))}
            </SelectField>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="task-stage">Move to stage (optional)</Label>
            <Controller
              control={control}
              name="moveToStage"
              render={({ field }) => (
                <SelectField
                  id="task-stage"
                  value={field.value}
                  onChange={(e) => field.onChange(e.target.value)}
                  disabled={!customer}
                  searchPlaceholder="Search stages"
                  className="w-full rounded-lg border border-grey-100 bg-card px-3 py-2 text-sm font-body text-grey-900 outline-none focus:border-primary"
                >
                  <option value="">
                    {!customer ? "Pick a customer first" : currentStage ? `Keep current stage (${currentStage.label})` : "Keep current stage"}
                  </option>
                  {stages
                    .filter((s) => s.key !== customer?.stage)
                    .map((s) => (
                      <option key={s.key} value={s.key}>
                        {s.label}
                      </option>
                    ))}
                </SelectField>
              )}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>Files (optional)</Label>
            <TaskFilePicker picked={picked} onChange={setPicked} disabled={isSubmitting} />
          </div>

          <DialogFooter>
            <Button type="submit" disabled={isSubmitting} className={cn("w-full")}>
              {isSubmitting && picked.length > 0 ? "Uploading files…" : "Create Task"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

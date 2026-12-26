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
import { CustomerSelect } from "@/components/crm/tasks/customer-select";
import { ProjectField } from "@/components/crm/tasks/project-field";
import { choicesReady, goesToDrive, TaskFilePicker, usePickedFiles } from "@/components/crm/tasks/task-files";
import { tasksStore } from "@/lib/store/tasks-store";
import { priorities } from "@shared/constants/priority";
import { TASK_MAX_ASSIGNEES } from "@shared/task-rules";
import { useEffectivePipelineStages } from "@/lib/store/custom-pipeline-stages-store";
import { customersStore, useCustomers } from "@/lib/store/customers-store";
import { useDriveUse } from "@/lib/hooks/use-drive-settings";
import { useProjectPick } from "@/lib/hooks/use-project-pick";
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
  const { picked, setPicked, uploadPicked } = usePickedFiles(tasksStore.uploadFile);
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
  const project = useProjectPick(customerId);
  const [tried, setTried] = useState(false);
  const withFiles = picked.length > 0;
  const toDrive = goesToDrive(picked);
  const drive = useDriveUse(customerId);

  const clear = () => {
    attempt.current += 1;
    setPicked([]);
    setTried(false);
    project.clear();
    reset();
  };

  const onSubmit = async (values: TaskFormValues) => {
    if (toDrive && (!values.customerId || !project.pick || !choicesReady(picked))) return;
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
        project: toDrive ? project.pick : null,
        moveToStage: stage?.key,
      });
      if (stage) customersStore.stageMovedOnServer(values.customerId, stage.key);
      if (toDrive) project.refresh();
      clear();
      onOpenChange(false);
      const created = values.assigneeIds.length > 1 ? `Task given to ${values.assigneeIds.length} people` : "Task created";
      toastStore.show(stage ? `${created} and customer moved to ${stage.label}` : created, "success");
    } catch (err) {
      if (toDrive) project.refresh();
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

        <form onSubmit={(e) => { setTried(true); void handleSubmit(onSubmit)(e); }} noValidate className="flex min-w-0 flex-col gap-4">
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
            <Label htmlFor="task-customer">{toDrive ? "Linked Customer" : "Linked Customer (optional)"}</Label>
            <CustomerSelect
              id="task-customer"
              {...customerField}
              onChange={(e) => {
                setValue("moveToStage", "");
                void customerField.onChange(e);
              }}
              defaultValue=""
              emptyLabel="None"
            />
            {tried && toDrive && !customerId && (
              <span className="text-xs font-body text-error">Pick a customer for files that go to Google Drive</span>
            )}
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
            <TaskFilePicker picked={picked} onChange={setPicked} disabled={isSubmitting} askDrive={drive.ask} showProblems={tried} />
          </div>

          {toDrive && !customerId && (
            <p className="text-xs font-body text-grey-500">Pick a customer above. Google Drive keeps files under a customer&apos;s project.</p>
          )}
          {toDrive && drive.offForCustomer && (
            <p role="status" className="text-xs font-body text-grey-500">Google Drive is off for this customer, so these files will stay in modusys only.</p>
          )}
          {toDrive && customerId && <ProjectField id="task-project" project={project} showProblem={tried} disabled={isSubmitting} />}

          <DialogFooter>
            <Button type="submit" disabled={isSubmitting} className={cn("w-full")}>
              {isSubmitting && withFiles ? "Uploading files…" : "Create Task"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

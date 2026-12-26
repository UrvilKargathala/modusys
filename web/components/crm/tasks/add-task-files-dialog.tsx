"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { CustomerSelect } from "@/components/crm/tasks/customer-select";
import { ProjectField } from "@/components/crm/tasks/project-field";
import { choicesReady, newPicked, TaskFilePicker, usePickedFiles } from "@/components/crm/tasks/task-files";
import { useProjectPick } from "@/lib/hooks/use-project-pick";
import { tasksStore, type Task } from "@/lib/store/tasks-store";
import { toastStore } from "@/lib/store/toast-store";
import { TASK_FILE_MAX_COUNT } from "@shared/file-types";

export function AddTaskFilesDialog({ task, files, onClose }: { task: Task; files: File[]; onClose: () => void }) {
  const { picked, setPicked, uploadPicked } = usePickedFiles(tasksStore.uploadFile, () =>
    files.slice(0, TASK_FILE_MAX_COUNT).map((f) => newPicked(f, true)),
  );
  const [askCustomer] = useState(!task.customerId);
  const [customerId, setCustomerId] = useState(task.customerId ?? "");
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const project = useProjectPick(customerId);

  const save = async () => {
    setTried(true);
    if (picked.length === 0 || !customerId || !project.pick || !choicesReady(picked)) return;
    setSaving(true);
    try {
      const uploads = await uploadPicked(() => true);
      if (!uploads) return;
      await tasksStore.saveFiles(task.id, uploads, { customerId, project: project.pick });
      project.refresh();
      toastStore.show(uploads.length === 1 ? "File added" : `${uploads.length} files added`, "success");
      onClose();
    } catch (e) {
      project.refresh();
      toastStore.show(e instanceof Error ? e.message : "Could not add the files", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add files</DialogTitle>
          <DialogDescription>Say what each file is, so it goes in the right place.</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
          className="flex min-w-0 flex-col gap-4"
        >
          {askCustomer && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="add-files-customer">Customer</Label>
              <CustomerSelect
                id="add-files-customer"
                emptyLabel="Pick a customer"
                value={customerId}
                disabled={saving}
                onChange={(e) => setCustomerId(e.target.value)}
              />
              <span className="text-xs font-body text-grey-500">This also links the task to the customer.</span>
              {tried && !customerId && <span className="text-xs font-body text-error">Pick a customer</span>}
            </div>
          )}
          {customerId && <ProjectField id="add-files-project" project={project} showProblem={tried} disabled={saving} />}
          <div className="flex min-w-0 flex-col gap-1.5">
            <Label>Files</Label>
            <TaskFilePicker picked={picked} onChange={setPicked} disabled={saving} inputLabel="Add more files" askChoices showProblems={tried} />
            {tried && picked.length === 0 && <span className="text-xs font-body text-error">Add at least one file</span>}
          </div>
          <DialogFooter>
            <Button type="submit" disabled={saving} className="w-full">{saving ? "Uploading files…" : "Save files"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

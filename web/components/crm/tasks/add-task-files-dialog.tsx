"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { CustomerSelect } from "@/components/crm/tasks/customer-select";
import { FileTypeField, NO_CHOICE } from "@/components/crm/tasks/file-choice";
import { goesToDrive, newPicked, TaskFilePicker, usePickedFiles } from "@/components/crm/tasks/task-files";
import { useDriveUse } from "@/lib/hooks/use-drive-settings";
import { useRefreshProjects } from "@/lib/hooks/use-customer-projects";
import { tasksStore, type Task } from "@/lib/store/tasks-store";
import { toastStore } from "@/lib/store/toast-store";
import { TASK_FILE_MAX_COUNT } from "@shared/file-types";
import { driveChoiceProblem } from "@shared/task-docs";
import { useCloseGuard } from "@/lib/unsaved/use-unsaved";
import { SAVE_BUTTON } from "@/lib/layout/save-shortcut";

export function AddTaskFilesDialog({ task, files, startWithDrive, onClose }: { task: Task; files: File[]; startWithDrive: boolean; onClose: () => void }) {
  const { picked, setPicked, uploadPicked } = usePickedFiles(tasksStore.uploadFile, () =>
    files.slice(0, TASK_FILE_MAX_COUNT).map((f) => newPicked(f, startWithDrive)),
  );
  const [customerId, setCustomerId] = useState(task.customerId ?? "");
  const [fileType, setFileType] = useState(NO_CHOICE);
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const change = useCloseGuard(true, { customerId, fileType }, "these files", (next) => { if (!next && !saving) onClose(); });
  const refreshProjects = useRefreshProjects();
  const drive = useDriveUse(customerId);
  const toDrive = goesToDrive(picked);
  const askCustomer = toDrive && !task.customerId;

  const save = async () => {
    setTried(true);
    if (picked.length === 0) return;
    if (toDrive && (!customerId || driveChoiceProblem(fileType))) return;
    setSaving(true);
    try {
      const uploads = await uploadPicked(() => true, fileType);
      if (!uploads) return;
      await tasksStore.saveFiles(task.id, uploads, toDrive ? customerId : undefined);
      if (toDrive) refreshProjects(customerId);
      toastStore.show(uploads.length === 1 ? "File added" : `${uploads.length} files added`, "success");
      onClose();
    } catch (e) {
      toastStore.show(e instanceof Error ? e.message : "Could not add the files", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={change}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add files</DialogTitle>
          <DialogDescription>{toDrive ? "Say what the files are, so they go in the right Google Drive folder." : "These files stay in modusys only."}</DialogDescription>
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
          {toDrive && <FileTypeField id="add-files-type" choice={fileType} onChange={setFileType} needed showProblem={tried} disabled={saving} />}
          {toDrive && drive.offForCustomer && (
            <p role="status" className="text-xs font-body text-grey-500">Google Drive is off for this customer, so these files will stay in modusys only.</p>
          )}
          <div className="flex min-w-0 flex-col gap-1.5">
            <Label>Files</Label>
            <TaskFilePicker picked={picked} onChange={setPicked} disabled={saving} inputLabel="Add more files" askDrive={drive.ask} />
            {tried && picked.length === 0 && <span className="text-xs font-body text-error">Add at least one file</span>}
          </div>
          <DialogFooter>
            <Button {...SAVE_BUTTON} type="submit" disabled={saving} className="w-full">{saving ? "Uploading files…" : "Save files"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

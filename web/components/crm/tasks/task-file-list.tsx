"use client";

import { useEffect, useState } from "react";
import { AddTaskFilesDialog } from "@/components/crm/tasks/add-task-files-dialog";
import { DriveQuestion } from "@/components/crm/tasks/drive-question";
import { TASK_FILE_RULES } from "@/components/crm/tasks/task-files";
import { AttachedFiles } from "@/components/shared/attached-files";
import { DriveStatus } from "@/components/shared/drive-status";
import { useCurrentUser } from "@/lib/auth/session";
import { useDriveUse } from "@/lib/hooks/use-drive-settings";
import { tasksStore, type Task } from "@/lib/store/tasks-store";
import { driveCopyLabel, driveCopyMoving } from "@shared/drive-copy";
import { fileChoiceLabel } from "@shared/task-docs";
import { canRemoveTaskFile } from "@shared/task-rules";

export function TaskFiles({ task, nameOf }: { task: Task; nameOf: (userId: string) => string }) {
  const user = useCurrentUser();
  const drive = useDriveUse(task.customerId ?? "");
  const [asking, setAsking] = useState<File[] | null>(null);
  const [adding, setAdding] = useState<{ files: File[]; toDrive: boolean } | null>(null);
  const copying = task.files.some((f) => f.drive && driveCopyMoving(f.drive));

  useEffect(() => {
    if (!copying) return;
    const timer = setInterval(() => void tasksStore.refetch(), 5000);
    return () => clearInterval(timer);
  }, [copying]);

  return (
    <>
      <AttachedFiles
        files={task.files}
        rules={TASK_FILE_RULES}
        owner={task.title}
        inputLabel="Add files to this task"
        emptyText="No files yet. Add photos, videos, PDF, Word, Excel or AutoCAD files, up to 100 MB each."
        sourceOf={(f) => (f.uploadedById ? nameOf(f.uploadedById) : "Unknown")}
        noteOf={fileChoiceLabel}
        footerOf={(f) =>
          f.drive && (
            <DriveStatus
              copy={f.drive}
              label={driveCopyLabel(f.drive)}
              retryLabel={`Try again to copy ${f.name} to Drive`}
              onRetry={() => tasksStore.retryDrive(task.id, f.id)}
              className="border-t border-grey-100 pt-1.5"
            />
          )
        }
        removeNote={`will be removed from this task.${task.customerId ? " It stays in the customer's Media and chat." : " This cannot be undone."}`}
        canRemove={(f) => canRemoveTaskFile(user, task, f)}
        onPick={(files) => (drive.ask ? setAsking(files) : setAdding({ files, toDrive: false }))}
        onRemove={(fileId) => tasksStore.removeFile(task.id, fileId)}
      />
      <DriveQuestion files={asking} onAnswer={(toDrive) => setAdding({ files: asking ?? [], toDrive })} onCancel={() => setAsking(null)} />
      {adding && <AddTaskFilesDialog task={task} files={adding.files} startWithDrive={adding.toDrive} onClose={() => setAdding(null)} />}
    </>
  );
}

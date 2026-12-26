"use client";

import { useRef, useState } from "react";
import { Paperclip, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AttachedFiles, fileIcon, fileProblem, type FileRules } from "@/components/shared/attached-files";
import { useCurrentUser } from "@/lib/auth/session";
import { tasksStore, type Task } from "@/lib/store/tasks-store";
import { toastStore } from "@/lib/store/toast-store";
import {
  fileKind,
  formatFileSize,
  TASK_FILE_ACCEPT,
  TASK_FILE_MAX_BYTES,
  TASK_FILE_MAX_COUNT,
  taskFileMime,
  uploadContentType,
} from "@shared/file-types";
import { canRemoveTaskFile } from "@shared/task-rules";

export const TASK_FILE_RULES: FileRules = {
  accept: TASK_FILE_ACCEPT,
  maxBytes: TASK_FILE_MAX_BYTES,
  allowed: (name) => taskFileMime(name) !== null,
  kinds: "photo, video, PDF, Word, Excel or AutoCAD",
};

export function TaskFiles({ task, nameOf }: { task: Task; nameOf: (userId: string) => string }) {
  const user = useCurrentUser();
  return (
    <AttachedFiles
      files={task.files}
      rules={TASK_FILE_RULES}
      owner={task.title}
      inputLabel="Add files to this task"
      emptyText="No files yet. Add photos, videos, PDF, Word, Excel or AutoCAD files, up to 100 MB each."
      sourceOf={(f) => (f.uploadedById ? nameOf(f.uploadedById) : "Unknown")}
      removeNote={`will be removed from this task.${task.customerId ? " It stays in the customer's Media and chat." : " This cannot be undone."}`}
      canRemove={(f) => canRemoveTaskFile(user, task, f)}
      onUpload={(files, onProgress) => tasksStore.addFiles(task.id, files, onProgress)}
      onRemove={(fileId) => tasksStore.removeFile(task.id, fileId)}
    />
  );
}

export type PickedFile = { id: string; file: File; percent: number | null; key?: string };

export function usePickedFiles(upload: (file: File, onProgress: (percent: number) => void) => Promise<string>) {
  const [picked, setPicked] = useState<PickedFile[]>([]);
  const uploadPicked = async (stillOpen: () => boolean): Promise<{ key: string; name: string }[] | null> => {
    const files: { key: string; name: string }[] = [];
    for (const p of picked) {
      const patch = (next: Partial<PickedFile>) => setPicked((all) => all.map((x) => (x.id === p.id ? { ...x, ...next } : x)));
      let key = p.key;
      if (!key) {
        try {
          key = await upload(p.file, (percent) => patch({ percent }));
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
  return { picked, setPicked, uploadPicked };
}

export function TaskFilePicker({
  picked,
  onChange,
  disabled,
  inputLabel = "Add files to the new task",
}: {
  picked: PickedFile[];
  onChange: (next: PickedFile[]) => void;
  disabled: boolean;
  inputLabel?: string;
}) {
  const input = useRef<HTMLInputElement>(null);

  const add = (list: FileList | null) => {
    const good: PickedFile[] = [];
    for (const file of Array.from(list ?? [])) {
      const problem = fileProblem(file, TASK_FILE_RULES);
      if (problem) toastStore.show(problem, "error");
      else good.push({ id: `${Date.now()}-${Math.random()}`, file, percent: null });
    }
    if (picked.length + good.length > TASK_FILE_MAX_COUNT) {
      toastStore.show(`Add up to ${TASK_FILE_MAX_COUNT} files at a time`, "error");
    }
    onChange([...picked, ...good].slice(0, TASK_FILE_MAX_COUNT));
  };

  return (
    <div
      className="flex flex-col gap-2 rounded-lg border border-dashed border-grey-200 p-3"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (!disabled) add(e.dataTransfer.files);
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-body text-grey-400">Photos, videos, PDF, Word, Excel or AutoCAD, up to 100 MB each</span>
        <Button type="button" variant="outline" size="sm" className="shrink-0" disabled={disabled} onClick={() => input.current?.click()}>
          <Paperclip className="h-3.5 w-3.5" /> Add files
        </Button>
        <input
          ref={input}
          type="file"
          multiple
          accept={TASK_FILE_ACCEPT}
          className="hidden"
          aria-label={inputLabel}
          onChange={(e) => {
            add(e.target.files);
            e.target.value = "";
          }}
        />
      </div>
      {picked.length > 0 && (
        <ul className="flex max-h-40 flex-col gap-1.5 overflow-y-auto">
          {picked.map((p) => {
            const Icon = fileIcon(p.file.name, fileKind(uploadContentType(p.file.name, p.file.type)));
            return (
              <li key={p.id} className="flex items-center gap-2 rounded-md border border-grey-100 bg-card px-2 py-1.5">
                <Icon className="h-4 w-4 shrink-0 text-grey-500" />
                <span className="min-w-0 flex-1 truncate text-xs font-body text-grey-800" title={p.file.name}>{p.file.name}</span>
                <span className="shrink-0 text-[11px] font-number text-grey-400">
                  {p.percent === null ? formatFileSize(p.file.size) : `${Math.round(p.percent)}%`}
                </span>
                <button
                  type="button"
                  aria-label={`Remove ${p.file.name}`}
                  disabled={disabled}
                  onClick={() => onChange(picked.filter((x) => x.id !== p.id))}
                  className="rounded p-1 text-grey-400 hover:text-error disabled:opacity-40"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

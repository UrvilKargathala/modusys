"use client";

import { useRef, useState } from "react";
import { Paperclip, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DriveQuestion } from "@/components/crm/tasks/drive-question";
import { fileIcon, fileProblem, type FileRules } from "@/components/shared/attached-files";
import type { TaskUpload } from "@/lib/store/tasks-store";
import { toastStore } from "@/lib/store/toast-store";
import { cn } from "@/lib/utils";
import {
  fileKind,
  formatFileSize,
  TASK_FILE_ACCEPT,
  TASK_FILE_MAX_BYTES,
  TASK_FILE_MAX_COUNT,
  taskFileMime,
  uploadContentType,
} from "@shared/file-types";
import type { FileChoice } from "@shared/task-docs";

export const TASK_FILE_RULES: FileRules = {
  accept: TASK_FILE_ACCEPT,
  maxBytes: TASK_FILE_MAX_BYTES,
  allowed: (name) => taskFileMime(name) !== null,
  kinds: "photo, video, PDF, Word, Excel or AutoCAD",
};

export type PickedFile = { id: string; file: File; percent: number | null; key?: string; toDrive: boolean };

const kindOf = (file: File) => fileKind(uploadContentType(file.name, file.type));

export const newPicked = (file: File, toDrive: boolean): PickedFile => ({
  id: `${Date.now()}-${Math.random()}`,
  file,
  percent: null,
  toDrive,
});

export const goesToDrive = (picked: PickedFile[]) => picked.some((p) => p.toDrive);

export function usePickedFiles(
  upload: (file: File, onProgress: (percent: number) => void) => Promise<string>,
  initial: () => PickedFile[] = () => [],
) {
  const [picked, setPicked] = useState<PickedFile[]>(initial);
  const uploadPicked = async (stillOpen: () => boolean, choice?: FileChoice): Promise<TaskUpload[] | null> => {
    const files: TaskUpload[] = [];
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
      files.push({ key, name: p.file.name, drive: p.toDrive, ...(p.toDrive ? choice : null) });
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
  askDrive,
}: {
  picked: PickedFile[];
  onChange: (next: PickedFile[]) => void;
  disabled: boolean;
  inputLabel?: string;
  askDrive?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);

  const [asking, setAsking] = useState<File[] | null>(null);
  const forTasks = askDrive !== undefined;

  const take = (files: File[], toDrive: boolean) => onChange([...picked, ...files.map((f) => newPicked(f, toDrive))]);

  const add = (list: FileList | null) => {
    const good: File[] = [];
    for (const file of Array.from(list ?? [])) {
      const problem = fileProblem(file, TASK_FILE_RULES);
      if (problem) toastStore.show(problem, "error");
      else good.push(file);
    }
    if (picked.length + good.length > TASK_FILE_MAX_COUNT) {
      toastStore.show(`Add up to ${TASK_FILE_MAX_COUNT} files at a time`, "error");
    }
    const fits = good.slice(0, TASK_FILE_MAX_COUNT - picked.length);
    if (fits.length === 0) return;
    if (askDrive) setAsking(fits);
    else take(fits, false);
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
        <div className="@container">
          <ul className={cn("grid content-start gap-1.5 overflow-y-auto @xl:grid-cols-2", forTasks ? "max-h-72" : "max-h-40")}>
            {picked.map((p) => {
              const Icon = fileIcon(p.file.name, kindOf(p.file));
              return (
                <li key={p.id} className="flex min-w-0 flex-col gap-1.5 rounded-md border border-grey-100 bg-card px-2 py-1.5">
                  <div className="flex items-center gap-2">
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
                  </div>
                  {forTasks && (
                    <span className="text-xs font-body text-grey-500">{p.toDrive ? "Also saves to Google Drive" : "Stays in modusys only"}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <DriveQuestion files={asking} onAnswer={(toDrive) => take(asking ?? [], toDrive)} onCancel={() => setAsking(null)} />
    </div>
  );
}

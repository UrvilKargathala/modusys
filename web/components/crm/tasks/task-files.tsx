"use client";

import { useRef, useState } from "react";
import { Paperclip, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FileChoiceFields } from "@/components/crm/tasks/file-choice";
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
import { fileChoiceProblem, suggestDocType, type FileChoice } from "@shared/task-docs";

export const TASK_FILE_RULES: FileRules = {
  accept: TASK_FILE_ACCEPT,
  maxBytes: TASK_FILE_MAX_BYTES,
  allowed: (name) => taskFileMime(name) !== null,
  kinds: "photo, video, PDF, Word, Excel or AutoCAD",
};

export type PickedFile = { id: string; file: File; percent: number | null; key?: string; choice?: FileChoice };

const kindOf = (file: File) => fileKind(uploadContentType(file.name, file.type));

export const newPicked = (file: File, askChoices: boolean): PickedFile => ({
  id: `${Date.now()}-${Math.random()}`,
  file,
  percent: null,
  choice: askChoices ? { docType: suggestDocType(file.name, kindOf(file)), product: null } : undefined,
});

export const choicesReady = (picked: PickedFile[]) => picked.every((p) => fileChoiceProblem(p.choice ?? {}) === null);

export function usePickedFiles(
  upload: (file: File, onProgress: (percent: number) => void) => Promise<string>,
  initial: () => PickedFile[] = () => [],
) {
  const [picked, setPicked] = useState<PickedFile[]>(initial);
  const uploadPicked = async (stillOpen: () => boolean): Promise<TaskUpload[] | null> => {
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
      files.push({ key, name: p.file.name, ...p.choice });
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
  askChoices = false,
  showProblems = false,
}: {
  picked: PickedFile[];
  onChange: (next: PickedFile[]) => void;
  disabled: boolean;
  inputLabel?: string;
  askChoices?: boolean;
  showProblems?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);

  const add = (list: FileList | null) => {
    const good: PickedFile[] = [];
    for (const file of Array.from(list ?? [])) {
      const problem = fileProblem(file, TASK_FILE_RULES);
      if (problem) toastStore.show(problem, "error");
      else good.push(newPicked(file, askChoices));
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
        <ul className={cn("flex flex-col gap-1.5 overflow-y-auto", askChoices ? "max-h-72" : "max-h-40")}>
          {picked.map((p, i) => {
            const Icon = fileIcon(p.file.name, kindOf(p.file));
            const { choice } = p;
            return (
              <li key={p.id} className="flex flex-col gap-1.5 rounded-md border border-grey-100 bg-card px-2 py-1.5">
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
                {choice && (
                  <FileChoiceFields
                    fileName={p.file.name}
                    choice={choice}
                    disabled={disabled}
                    showProblem={showProblems}
                    onChange={(next) => onChange(picked.map((x) => (x.id === p.id ? { ...x, choice: next } : x)))}
                  />
                )}
                {choice && i === 0 && picked.length > 1 && (
                  <button
                    type="button"
                    disabled={disabled || fileChoiceProblem(choice) !== null}
                    onClick={() => onChange(picked.map((x) => ({ ...x, choice })))}
                    className="self-start rounded py-0.5 text-xs font-body font-medium text-primary hover:underline disabled:text-grey-400 disabled:no-underline"
                  >
                    Use this for all {picked.length} files
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

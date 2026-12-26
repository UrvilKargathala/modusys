"use client";

import { useRef, useState, type ReactNode } from "react";
import { Download, DraftingCompass, FileText, Film, Image as ImageIcon, Paperclip, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { BulkDownloadBar, useBulkDownload } from "@/components/shared/bulk-download";
import { MediaLightbox } from "@/components/crm/pipeline/customer-panel/media-lightbox";
import { dmyTime } from "@/components/crm/leads/lead-format";
import { toastStore } from "@/lib/store/toast-store";
import { formatFileSize, isCadFile, isPdfFile, type FileKind } from "@shared/file-types";

type Upload = { id: string; name: string; percent: number };

export type AttachedFile = { id: string; type: FileKind; name: string; url: string; sizeBytes: number; createdAt: string };

export type FileRules = { accept: string; maxBytes: number; allowed: (name: string) => boolean; kinds: string };

export function fileProblem(file: File, rules: FileRules): string | null {
  if (!rules.allowed(file.name)) return `${file.name}: use ${rules.kinds} files`;
  if (file.size === 0) return `${file.name} is empty`;
  if (file.size > rules.maxBytes) return `${file.name} is over ${Math.round(rules.maxBytes / (1024 * 1024))} MB`;
  return null;
}

const canView = (f: AttachedFile) => f.type === "image" || f.type === "video" || isPdfFile(f.name);

export function fileIcon(name: string, type: FileKind) {
  if (type === "video") return Film;
  if (type === "image") return ImageIcon;
  return isCadFile(name) ? DraftingCompass : FileText;
}

export function AttachedFiles<T extends AttachedFile>({
  files,
  rules,
  owner,
  inputLabel,
  emptyText,
  sourceOf,
  removeNote,
  canRemove = () => true,
  onUpload,
  onPick,
  noteOf,
  footerOf,
  onRemove,
  className,
}: {
  files: T[];
  rules: FileRules;
  owner: string;
  inputLabel: string;
  emptyText: string;
  sourceOf: (file: T) => string;
  removeNote: string;
  canRemove?: (file: T) => boolean;
  onUpload?: (files: File[], onProgress: (index: number, percent: number) => void) => Promise<string[]>;
  onPick?: (files: File[]) => void;
  noteOf?: (file: T) => string;
  footerOf?: (file: T) => ReactNode;
  onRemove: (fileId: string) => Promise<void>;
  className?: string;
}) {
  const viewable = files.filter(canView);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [viewing, setViewing] = useState<number | null>(null);
  const [removing, setRemoving] = useState<T | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const bulk = useBulkDownload(files, owner);

  const uploadAll = async (list: FileList | null) => {
    const good: File[] = [];
    for (const file of Array.from(list ?? [])) {
      const problem = fileProblem(file, rules);
      if (problem) toastStore.show(problem, "error");
      else good.push(file);
    }
    if (good.length === 0) return;
    onPick?.(good);
    if (!onUpload) return;
    const rows = good.map((file) => ({ id: `${Date.now()}-${Math.random()}`, name: file.name, percent: 0 }));
    const ids = new Set(rows.map((r) => r.id));
    setUploads((u) => [...u, ...rows]);
    try {
      const failed = await onUpload(good, (index, percent) =>
        setUploads((u) => u.map((x) => (x.id === rows[index].id ? { ...x, percent } : x)))
      );
      if (failed.length > 0) toastStore.show(`Could not add ${failed.join(", ")}. Try again.`, "error");
    } finally {
      setUploads((u) => u.filter((x) => !ids.has(x.id)));
    }
  };

  const remove = async () => {
    if (!removing) return;
    const { id } = removing;
    setRemoving(null);
    try {
      await onRemove(id);
      toastStore.show("File removed", "success");
    } catch (e) {
      toastStore.show(e instanceof Error ? e.message : "Could not remove the file", "error");
    }
  };

  return (
    <div
      className={cn("flex flex-col gap-3", className, dragOver && "bg-primary-transparent")}
      onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => { e.preventDefault(); setDragOver(false); void uploadAll(e.dataTransfer.files); }}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-heading text-sm font-semibold text-grey-800">
          Files{files.length > 0 && <span className="font-number text-grey-400"> ({files.length})</span>}
        </h3>
        <Button variant="outline" size="sm" onClick={() => input.current?.click()}>
          <Paperclip className="h-3.5 w-3.5" /> Add files
        </Button>
        <input ref={input} type="file" multiple accept={rules.accept} className="hidden" aria-label={inputLabel}
          onChange={(e) => { const list = e.target.files; void uploadAll(list).finally(() => { if (input.current) input.current.value = ""; }); }} />
      </div>

      <BulkDownloadBar bulk={bulk} />

      {files.length === 0 && uploads.length === 0 && (
        <p className="text-xs font-body text-grey-400">{emptyText}</p>
      )}

      {(files.length > 0 || uploads.length > 0) && (
        <ul className="flex flex-col gap-2">
          {files.map((f) => {
            const Icon = fileIcon(f.name, f.type);
            const body = (
              <>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md bg-light-600">
                  {f.type === "image"
                    ? <img src={f.url} alt="" loading="lazy" className="h-full w-full object-cover" />
                    : <Icon className="h-5 w-5 text-grey-500" />}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-body font-medium text-grey-800" title={f.name}>{f.name}</span>
                  <span className="truncate text-[11px] font-body text-grey-400">
                    <span className="font-number">{formatFileSize(f.sizeBytes)} · {dmyTime(f.createdAt)}</span>
                    {" · "}{sourceOf(f)}
                  </span>
                  {noteOf?.(f) && <span className="break-words text-[11px] font-body text-grey-600">{noteOf(f)}</span>}
                </span>
              </>
            );
            const row = "flex min-w-0 flex-1 items-center gap-2.5 text-left";
            return (
              <li key={f.id} className="flex flex-wrap items-center gap-1 rounded-lg border border-grey-100 bg-card p-2">
                {bulk.selecting && (
                  <input
                    type="checkbox"
                    checked={bulk.isTicked(f.id)}
                    onChange={() => bulk.toggle(f.id)}
                    aria-label={`Select ${f.name}`}
                    className="mx-1 h-4 w-4 shrink-0 accent-primary"
                  />
                )}
                {canView(f)
                  ? <button type="button" className={row} aria-label={`Open ${f.name}`} onClick={() => setViewing(viewable.indexOf(f))}>{body}</button>
                  : <div className={row}>{body}</div>}
                <a href={`${f.url}?download=1`} download={f.name} aria-label={`Download ${f.name}`} title="Download"
                  className="rounded-md p-2 text-grey-500 hover:bg-light-600 hover:text-primary">
                  <Download className="h-4 w-4" />
                </a>
                {canRemove(f) && (
                  <button type="button" aria-label={`Remove ${f.name}`} title="Remove" onClick={() => setRemoving(f)}
                    className="rounded-md p-2 text-grey-400 hover:bg-light-600 hover:text-error">
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
                {footerOf?.(f)}
              </li>
            );
          })}
          {uploads.map((u) => (
            <li key={u.id} className="flex flex-col gap-1.5 rounded-lg border border-grey-100 bg-card p-2.5">
              <span className="flex justify-between gap-2 text-xs font-body text-grey-600">
                <span className="truncate">{u.name}</span>
                <span className="font-number">{Math.round(u.percent)}%</span>
              </span>
              <span className="h-1 overflow-hidden rounded-full bg-grey-100">
                <span className="block h-full bg-primary transition-all" style={{ width: `${u.percent}%` }} />
              </span>
            </li>
          ))}
        </ul>
      )}

      {viewing !== null && (
        <MediaLightbox items={viewable} index={viewing} onClose={() => setViewing(null)} onNavigate={setViewing} />
      )}

      <AlertDialog open={removing !== null} onOpenChange={(open) => !open && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this file?</AlertDialogTitle>
            <AlertDialogDescription>
              {removing?.name} {removeNote}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={remove}>Remove</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

"use client";

import { useRef, useState } from "react";
import { Download, DraftingCompass, FileText, Paperclip, Trash2 } from "lucide-react";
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
import { MediaLightbox } from "@/components/crm/pipeline/customer-panel/media-lightbox";
import { dmyTime } from "@/components/crm/leads/lead-format";
import { leadsStore, type Lead, type LeadFile } from "@/lib/store/leads-store";
import { toastStore } from "@/lib/store/toast-store";
import { formatFileSize, isCadFile, isPdfFile, LEAD_FILE_ACCEPT, LEAD_FILE_MAX_BYTES, leadFileMime } from "@shared/file-types";

type Upload = { id: string; name: string; percent: number };

const canView = (f: LeadFile) => f.type === "image" || isPdfFile(f.name);

export function LeadFiles({ lead, nameOf }: { lead: Lead; nameOf: (userId: string | null) => string }) {
  const files = lead.files ?? [];
  const viewable = files.filter(canView);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [viewing, setViewing] = useState<number | null>(null);
  const [removing, setRemoving] = useState<LeadFile | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const upload = async (file: File) => {
    if (!leadFileMime(file.name)) {
      toastStore.show(`${file.name}: use AutoCAD, PDF, photo, Word or Excel files`, "error");
      return;
    }
    if (file.size > LEAD_FILE_MAX_BYTES || file.size === 0) {
      toastStore.show(file.size === 0 ? `${file.name} is empty` : `${file.name} is over 100 MB`, "error");
      return;
    }
    const id = `${Date.now()}-${Math.random()}`;
    setUploads((u) => [...u, { id, name: file.name, percent: 0 }]);
    try {
      await leadsStore.addFile(lead.id, file, (percent) => setUploads((u) => u.map((x) => (x.id === id ? { ...x, percent } : x))));
    } catch {
      toastStore.show(`Could not add ${file.name}. Try again.`, "error");
    } finally {
      setUploads((u) => u.filter((x) => x.id !== id));
    }
  };

  const uploadAll = async (list: FileList | null) => {
    for (const file of Array.from(list ?? [])) await upload(file);
  };

  const remove = async () => {
    if (!removing) return;
    try {
      await leadsStore.removeFile(lead.id, removing.id);
      toastStore.show("File removed", "success");
    } catch (e) {
      toastStore.show(e instanceof Error ? e.message : "Could not remove the file", "error");
    }
  };

  return (
    <div
      className={cn("flex flex-col gap-3 border-b border-grey-100 p-5", dragOver && "bg-primary-transparent")}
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
        <input ref={input} type="file" multiple accept={LEAD_FILE_ACCEPT} className="hidden" aria-label="Add files to this lead"
          onChange={(e) => { const list = e.target.files; void uploadAll(list).finally(() => { if (input.current) input.current.value = ""; }); }} />
      </div>

      {files.length === 0 && uploads.length === 0 && (
        <p className="text-xs font-body text-grey-400">No files yet. Add AutoCAD, PDF, photo, Word or Excel files, up to 100 MB each.</p>
      )}

      {(files.length > 0 || uploads.length > 0) && (
        <ul className="flex flex-col gap-2">
          {files.map((f) => {
            const Icon = isCadFile(f.name) ? DraftingCompass : FileText;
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
                    {" · "}{f.source === "email" ? "From email" : nameOf(f.uploadedById)}
                  </span>
                </span>
              </>
            );
            const row = "flex min-w-0 flex-1 items-center gap-2.5 text-left";
            return (
              <li key={f.id} className="flex items-center gap-1 rounded-lg border border-grey-100 bg-card p-2">
                {canView(f)
                  ? <button type="button" className={row} aria-label={`Open ${f.name}`} onClick={() => setViewing(viewable.indexOf(f))}>{body}</button>
                  : <div className={row}>{body}</div>}
                <a href={`${f.url}?download=1`} download={f.name} aria-label={`Download ${f.name}`} title="Download"
                  className="rounded-md p-2 text-grey-500 hover:bg-light-600 hover:text-primary">
                  <Download className="h-4 w-4" />
                </a>
                <button type="button" aria-label={`Remove ${f.name}`} title="Remove" onClick={() => setRemoving(f)}
                  className="rounded-md p-2 text-grey-400 hover:bg-light-600 hover:text-error">
                  <Trash2 className="h-4 w-4" />
                </button>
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
              {removing?.name} will be removed from this lead.{lead.customerId ? " The copy in the customer's gallery stays." : " This cannot be undone."}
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

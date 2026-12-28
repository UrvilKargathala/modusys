"use client";

import { useRef, useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { downloadFiles, ZipTooBigError, type DownloadableFile } from "@/lib/files/download-files";
import { ZIP_MAX_BYTES, zipFileName } from "@/lib/files/zip-names";
import { toastStore } from "@/lib/store/toast-store";
import { formatFileSize } from "@shared/file-types";

const tooBig = () => toastStore.show(`That is over ${formatFileSize(ZIP_MAX_BYTES)}. Select fewer files.`, "error");

export function useBulkDownload(files: DownloadableFile[], owner: string) {
  const [selecting, setSelecting] = useState(false);
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const [percent, setPercent] = useState<number | null>(null);
  const abort = useRef<AbortController | null>(null);
  const selected = files.filter((f) => ticked.has(f.id));

  const stopSelecting = () => {
    setSelecting(false);
    setTicked(new Set());
  };

  const download = async (list: DownloadableFile[]) => {
    if (list.length === 0 || abort.current) return;
    if (list.reduce((sum, f) => sum + (f.sizeBytes ?? 0), 0) > ZIP_MAX_BYTES) {
      tooBig();
      return;
    }
    const controller = new AbortController();
    abort.current = controller;
    setPercent(0);
    try {
      const { failed } = await downloadFiles(list, zipFileName(owner), controller.signal, setPercent);
      if (failed.length === list.length) toastStore.show("Could not download the files. Try again.", "error");
      else if (failed.length > 0) toastStore.show(`Not in the ZIP: ${failed.join(", ")}`, "error");
      else {
        if (list.length > 1) toastStore.show(`${list.length} files downloaded`, "success");
        stopSelecting();
      }
    } catch (e) {
      if (e instanceof ZipTooBigError) tooBig();
      else if (!controller.signal.aborted) toastStore.show("Could not download the files. Try again.", "error");
    } finally {
      abort.current = null;
      setPercent(null);
    }
  };

  return {
    files,
    selecting,
    selected,
    percent,
    isTicked: (id: string) => ticked.has(id),
    toggle: (id: string) =>
      setTicked((prev) => {
        const next = new Set(prev);
        if (!next.delete(id)) next.add(id);
        return next;
      }),
    startSelecting: () => setSelecting(true),
    stopSelecting,
    tickAll: () => setTicked(new Set(selected.length === files.length ? [] : files.map((f) => f.id))),
    download,
    cancel: () => abort.current?.abort(),
  };
}

export type BulkDownload = ReturnType<typeof useBulkDownload>;

export function BulkDownloadBar({ bulk }: { bulk: BulkDownload }) {
  const { files, selected, percent } = bulk;

  if (percent !== null) {
    return (
      <div className="flex items-center gap-3">
        <span className="text-xs font-body text-grey-500" role="status">
          Preparing ZIP <span className="font-number">{Math.round(percent)}%</span>
        </span>
        <span className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-grey-100">
          <span className="block h-full bg-primary transition-all" style={{ width: `${percent}%` }} />
        </span>
        <Button type="button" variant="outline" size="sm" onClick={bulk.cancel}>Cancel</Button>
      </div>
    );
  }

  if (!bulk.selecting) {
    if (files.length < 2) return null;
    return (
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button type="button" variant="outline" size="sm" onClick={bulk.startSelecting}>Select</Button>
        <Button type="button" variant="outline" size="sm" onClick={() => void bulk.download(files)}>
          <Download className="h-3.5 w-3.5" /> Download all <span className="font-number">({files.length})</span>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <Button type="button" variant="ghost" size="sm" onClick={bulk.stopSelecting}>Cancel</Button>
      <Button type="button" variant="outline" size="sm" onClick={bulk.tickAll}>
        {selected.length === files.length ? "Clear all" : "Select all"}
      </Button>
      <Button type="button" size="sm" disabled={selected.length === 0} onClick={() => void bulk.download(selected)}>
        <Download className="h-3.5 w-3.5" />
        {selected.length === 0 ? "Download" : `Download ${selected.length} ${selected.length === 1 ? "file" : "files"}`}
      </Button>
    </div>
  );
}

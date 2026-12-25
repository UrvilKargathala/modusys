"use client";

import { uniqueFileNames } from "@/lib/files/zip-names";

export type DownloadableFile = { id: string; name: string; url: string; sizeBytes: number };

const PARALLEL = 3;

function save(url: string, name: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
}

async function readFile(url: string, signal: AbortSignal, onBytes: (count: number) => void): Promise<Blob> {
  const res = await fetch(url, { signal });
  if (!res.ok || !res.body) throw new Error("download failed");
  const reader = res.body.getReader();
  const chunks: BlobPart[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return new Blob(chunks);
    chunks.push(value);
    onBytes(value.byteLength);
  }
}

export async function downloadFiles(
  files: DownloadableFile[],
  zipName: string,
  signal: AbortSignal,
  onProgress: (percent: number) => void
): Promise<{ failed: string[] }> {
  if (files.length === 1) {
    save(`${files[0].url}?download=1`, files[0].name);
    return { failed: [] };
  }

  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  const names = uniqueFileNames(files.map((f) => f.name));
  const total = files.reduce((sum, f) => sum + f.sizeBytes, 0) || 1;
  const blobs = new Array<Blob | null>(files.length).fill(null);
  let received = 0;
  let next = 0;

  const worker = async () => {
    while (next < files.length) {
      const i = next++;
      try {
        blobs[i] = await readFile(files[i].url, signal, (count) => {
          received += count;
          onProgress(Math.min(99, (received / total) * 100));
        });
      } catch (e) {
        if (signal.aborted) throw e;
      }
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  signal.throwIfAborted();

  const failed = files.filter((_, i) => !blobs[i]).map((f) => f.name);
  if (failed.length === files.length) return { failed };
  blobs.forEach((blob, i) => {
    if (blob) zip.file(names[i], blob);
  });
  const url = URL.createObjectURL(await zip.generateAsync({ type: "blob", compression: "STORE" }));
  signal.throwIfAborted();
  save(url, zipName);
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return { failed };
}

"use client";

import { ZIP_MAX_BYTES, downloadPercent, downloadUrl, uniqueFileNames, type DownloadPart } from "@/lib/files/zip-names";

export type DownloadableFile = { id: string; name: string; url: string; sizeBytes?: number };

export class ZipTooBigError extends Error {}

const PARALLEL = 3;

function save(url: string, name: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
}

async function readFile(
  url: string,
  signal: AbortSignal,
  onSize: (bytes: number) => void,
  onBytes: (count: number) => void
): Promise<Blob> {
  const res = await fetch(url, { signal });
  if (!res.ok || !res.body) throw new Error("download failed");
  onSize(Number(res.headers.get("content-length")) || 0);
  const reader = res.body.getReader();
  const chunks: BlobPart[] = [];
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return new Blob(chunks);
      onBytes(value.byteLength);
      chunks.push(value);
    }
  } catch (e) {
    void reader.cancel().catch(() => {});
    throw e;
  }
}

export async function downloadFiles(
  files: DownloadableFile[],
  zipName: string,
  signal: AbortSignal,
  onProgress: (percent: number) => void
): Promise<{ failed: string[] }> {
  if (files.length === 1) {
    save(downloadUrl(files[0].url), files[0].name);
    return { failed: [] };
  }

  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  const names = uniqueFileNames(files.map((f) => f.name));
  const bySize = files.every((f) => f.sizeBytes);
  const parts: DownloadPart[] = files.map((f) => ({ received: 0, total: f.sizeBytes ?? 0 }));
  const blobs = new Array<Blob | null>(files.length).fill(null);
  let received = 0;
  let next = 0;

  const worker = async () => {
    while (next < files.length) {
      const i = next++;
      try {
        blobs[i] = await readFile(
          files[i].url,
          signal,
          (bytes) => {
            if (!parts[i].total) parts[i].total = bytes;
          },
          (count) => {
            received += count;
            if (received > ZIP_MAX_BYTES) throw new ZipTooBigError();
            parts[i].received += count;
            onProgress(downloadPercent(parts, bySize));
          }
        );
      } catch (e) {
        if (signal.aborted || e instanceof ZipTooBigError) throw e;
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

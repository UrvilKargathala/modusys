import { TASK_FILE_MAX_COUNT, uploadContentType } from "@shared/file-types";

export async function uploadToStorage(
  presignUrl: string,
  file: File | Blob,
  onProgress?: (percent: number) => void
): Promise<string> {
  const contentType = file instanceof File ? uploadContentType(file.name, file.type) : file.type || "application/octet-stream";
  const ext = contentType.split("/")[1]?.split(";")[0] || "bin";
  const name = file instanceof File ? file.name : `${Date.now()}.${ext}`;

  for (let attempt = 1; ; attempt++) {
    const res = await fetch(presignUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, contentType, size: file.size }),
    });
    if (!res.ok) throw new Error("presign failed");
    const { putUrl, key } = (await res.json()) as { putUrl: string; key: string };

    const status = await put(putUrl, file, contentType, onProgress);
    if (status >= 200 && status < 300) return key;
    if (attempt >= 2 || (status !== 403 && status !== 400)) throw new Error(`upload failed (${status})`);
  }
}

export async function uploadInBatches(
  files: File[],
  upload: (file: File, onProgress: (percent: number) => void) => Promise<string>,
  save: (uploads: { key: string; name: string }[]) => Promise<void>,
  onProgress: (index: number, percent: number) => void
): Promise<string[]> {
  const failed: string[] = [];
  const uploads: { key: string; name: string }[] = [];
  for (const [i, file] of files.entries()) {
    try {
      uploads.push({ key: await upload(file, (percent) => onProgress(i, percent)), name: file.name });
    } catch {
      failed.push(file.name);
    }
  }
  for (let i = 0; i < uploads.length; i += TASK_FILE_MAX_COUNT) {
    const batch = uploads.slice(i, i + TASK_FILE_MAX_COUNT);
    try {
      await save(batch);
    } catch {
      failed.push(...batch.map((f) => f.name));
    }
  }
  return failed;
}

function put(url: string, file: File | Blob, contentType: string, onProgress?: (p: number) => void) {
  return new Promise<number>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", contentType);
    if (onProgress) {
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) onProgress((e.loaded / e.total) * 100);
      };
    }
    xhr.onload = () => resolve(xhr.status);
    xhr.onerror = () => reject(new Error("network error"));
    xhr.send(file);
  });
}

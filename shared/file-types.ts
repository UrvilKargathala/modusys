export type FileKind = "image" | "video" | "document";

const MIME_BY_EXT: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  heic: "image/heic",
  heif: "image/heif",
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  dwg: "application/acad",
  dxf: "application/dxf",
};

const VIDEO_MIME_BY_EXT: Record<string, string> = {
  mp4: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
};

const VIEWABLE_IMAGES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export const CAD_MIMES = [MIME_BY_EXT.dwg, MIME_BY_EXT.dxf];
export const LEAD_FILE_MIMES = [...new Set(Object.values(MIME_BY_EXT))];
export const LEAD_FILE_ACCEPT = Object.keys(MIME_BY_EXT).map((e) => `.${e}`).join(",");
export const LEAD_FILE_MAX_BYTES = 100 * 1024 * 1024;

export const TASK_FILE_MIMES = [...LEAD_FILE_MIMES, ...Object.values(VIDEO_MIME_BY_EXT)];
export const TASK_FILE_ACCEPT = [LEAD_FILE_ACCEPT, ...Object.keys(VIDEO_MIME_BY_EXT).map((e) => `.${e}`)].join(",");
export const TASK_FILE_MAX_BYTES = LEAD_FILE_MAX_BYTES;
export const TASK_FILE_MAX_COUNT = 20;

export function fileExt(name: string): string {
  const m = name.trim().toLowerCase().match(/\.([a-z0-9]{1,8})$/);
  return m ? m[1] : "";
}

export const isCadFile = (name: string) => ["dwg", "dxf"].includes(fileExt(name));
export const isPdfFile = (name: string) => fileExt(name) === "pdf";

export function leadFileMime(name: string): string | null {
  return MIME_BY_EXT[fileExt(name)] ?? null;
}

export function taskFileMime(name: string): string | null {
  return leadFileMime(name) ?? VIDEO_MIME_BY_EXT[fileExt(name)] ?? null;
}

export function uploadContentType(name: string, browserType: string): string {
  if (isCadFile(name)) return MIME_BY_EXT[fileExt(name)];
  return browserType || taskFileMime(name) || "application/octet-stream";
}

export function fileKind(contentType: string): FileKind {
  const base = contentType.split(";")[0].trim().toLowerCase();
  if (VIEWABLE_IMAGES.includes(base)) return "image";
  return base.startsWith("video/") ? "video" : "document";
}

export const fileKindOf = (name: string): FileKind => fileKind(taskFileMime(name) ?? "");

export const fileTypeLabel = (name: string) => fileExt(name).toUpperCase() || "File";

export function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

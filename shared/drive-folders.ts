import { fileExt, type FileKind } from "./file-types";
import type { PipelineStageKey } from "./constants/pipelineStages";

export const DRIVE_PROJECTS_FOLDER = "01. Projects";

export const DRIVE_STATUS_BY_STAGE: Record<PipelineStageKey, string> = {
  "website-inquiry": "01. Inquiry",
  "upcoming-inquiry": "01. Inquiry",
  "inquiry-in-process": "01. Inquiry",
  design: "01. Inquiry",
  quotation: "01. Inquiry",
  "onsite-measurements": "02. Ongoing",
  "onsite-marking": "02. Ongoing",
  production: "03. Production",
  manufacturing: "03. Production",
  "material-requirement-slip": "03. Production",
  "ready-to-dispatch": "04. Installation",
  installation: "04. Installation",
  services: "04. Installation",
  "site-completed": "05. Completed",
  "cancel-order": "06. Cancelled",
};

export const driveStatusFolder = (stage: string): string | null =>
  Object.hasOwn(DRIVE_STATUS_BY_STAGE, stage) ? DRIVE_STATUS_BY_STAGE[stage as PipelineStageKey] : null;

const clean = (s: string) => s.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim();

export function driveProjectFolderName(c: { name: string; srNo: number; customerCode: string }, project: string): string {
  const id = `${String(c.srNo).padStart(4, "0")}${c.customerCode ? `-${c.customerCode}` : ""}`;
  return [clean(c.name) || "Customer", clean(project), clean(id)].filter(Boolean).join(" - ");
}

export type DriveFileType = "measurement" | "design";

export function driveFolderPath(type: DriveFileType, product: string): string[] {
  if (type === "measurement") return ["01. Received Data", "Measurements", `${product} Measurement`];
  return ["02. Generated Data", "Drawings", `${product} Design`];
}

const istDate = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(d);

export function driveFileName(file: { name: string; type: FileKind; addedAt: Date }, product: string, taken: string[]): string {
  const used = new Set(taken.map((n) => n.toLowerCase()));
  const ext = fileExt(file.name);
  if (file.type === "image" || file.type === "video") {
    const base = `${istDate(file.addedAt)} ${product} Site ${file.type === "image" ? "Photo" : "Video"}`;
    const numbers = [...used].filter((n) => n.startsWith(`${base.toLowerCase()} `)).map((n) => parseInt(n.slice(base.length + 1), 10) || 0);
    return `${base} ${String(Math.max(0, ...numbers) + 1).padStart(2, "0")}${ext ? `.${ext}` : ""}`;
  }
  const name = file.name.trim();
  if (!used.has(name.toLowerCase())) return name;
  const stem = ext ? name.slice(0, -(ext.length + 1)) : name;
  let n = 2;
  while (used.has(`${stem} (${n})${ext ? `.${ext}` : ""}`.toLowerCase())) n++;
  return `${stem} (${n})${ext ? `.${ext}` : ""}`;
}

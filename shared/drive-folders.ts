import { fileExt, type FileKind } from "./file-types";
import { fileChoiceProblem, productLabel, type TaskDocType } from "./task-docs";
import type { PipelineStageKey } from "./constants/pipelineStages";

export const DRIVE_PROJECTS_FOLDER = "01. Projects";
export const DRIVE_FIRST_STATUS = "01. Inquiry";
const DRIVE_CANCELLED_STATUS = "09. Cancelled";

export const DRIVE_STATUS_FOLDERS = [
  DRIVE_FIRST_STATUS,
  "02. Quotation",
  "03. Ongoing",
  "04. Production",
  "05. Manufacturing",
  "06. Ready To Dispatch",
  "07. Installation",
  "08. Completed",
  DRIVE_CANCELLED_STATUS,
];

export type FolderTree = { [name: string]: FolderTree };

export const DRIVE_CUSTOMER_FOLDERS: FolderTree = {
  "01. Received Data": { Measurements: {} },
  "02. Generated Data": { Drawings: {}, Selections: {}, "PDF Documents": {}, PI: {}, "Production Documents": {} },
};

export const DRIVE_SHARED_FOLDERS: FolderTree = {
  "02. Price List & Catalogue": { Materials: {}, Hardware: {}, Catalogues: {} },
  "03. Social Media": {
    "01. Product Type": { Kitchen: {}, Wardrobe: {}, "TV Unit": {} },
    "02. The Furn Brochure & Catalogue": { Brochures: {}, "Product Catalogues": {}, "Marketing Designs": {} },
  },
};

export const sameFolderName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

const withoutNumber = (name: string) => name.replace(/^\s*\d+\.\s*/, "");

export type StatusFolderPlan = { name: string; id: string | null; rename: boolean };

export function planStatusFolders(there: { id: string; name: string }[]): StatusFolderPlan[] {
  return DRIVE_STATUS_FOLDERS.map((name) => {
    const found =
      there.find((f) => f.name === name) ??
      there.find((f) => sameFolderName(withoutNumber(f.name), withoutNumber(name)));
    return { name, id: found?.id ?? null, rename: !!found && found.name !== name };
  });
}

export const DRIVE_STATUS_BY_STAGE: Record<PipelineStageKey, string> = {
  "website-inquiry": "01. Inquiry",
  "upcoming-inquiry": "01. Inquiry",
  "inquiry-in-process": "01. Inquiry",
  design: "01. Inquiry",
  quotation: "02. Quotation",
  "onsite-measurements": "03. Ongoing",
  "onsite-marking": "03. Ongoing",
  production: "04. Production",
  manufacturing: "05. Manufacturing",
  "material-requirement-slip": "04. Production",
  "ready-to-dispatch": "06. Ready To Dispatch",
  installation: "07. Installation",
  services: "07. Installation",
  "site-completed": "08. Completed",
  "cancel-order": DRIVE_CANCELLED_STATUS,
};

export const driveStatusFolder = (stage: string): string | null =>
  Object.hasOwn(DRIVE_STATUS_BY_STAGE, stage) ? DRIVE_STATUS_BY_STAGE[stage as PipelineStageKey] : null;

export const wantsSubfolders = (stage: string) => driveStatusFolder(stage) !== DRIVE_CANCELLED_STATUS;

const clean = (s: string) => s.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim();

export function driveProjectFolderName(c: { name: string; srNo: number; customerCode: string }, project: string): string {
  const id = `${String(c.srNo).padStart(4, "0")}${c.customerCode ? `-${c.customerCode}` : ""}`;
  return [clean(c.name) || "Customer", clean(project), clean(id)].filter(Boolean).join(" - ");
}

export function groupByStatusFolder(customers: { id: string; name: string; srNo: number; customerCode: string; stage: string; projectName: string }[]) {
  const groups = new Map<string, { id: string; folderName: string }[]>();
  for (const c of customers) {
    const folder = driveStatusFolder(c.stage) ?? DRIVE_FIRST_STATUS;
    groups.set(folder, [...(groups.get(folder) ?? []), { id: c.id, folderName: driveProjectFolderName(c, c.projectName) }]);
  }
  return [...groups]
    .map(([folder, list]) => ({ folder, customers: list.sort((a, b) => a.folderName.localeCompare(b.folderName)) }))
    .sort((a, b) => a.folder.localeCompare(b.folder));
}

const FOLDER_BY_DOC: Record<TaskDocType, (product: string) => string[]> = {
  measurement: (product) => ["01. Received Data", "Measurements", `${product} Measurement`],
  architect: () => ["01. Received Data", "Architect Files"],
  design: (product) => ["02. Generated Data", "Drawings", `${product} Design`],
  selection: () => ["02. Generated Data", "Selections", "Material Selection"],
  approval: () => ["02. Generated Data", "PDF Documents", "Customer Approval"],
  proforma: () => ["02. Generated Data", "PI", "Proforma Invoice"],
  production: (product) => ["02. Generated Data", "Production Documents", `${product} Production`],
};

export function driveFolderPath(docType: string | null, product: string | null): string[] | null {
  if (fileChoiceProblem({ docType, product })) return null;
  return FOLDER_BY_DOC[docType as TaskDocType](productLabel(product));
}

export function drivePhotoLabel(docType: string | null, product: string | null): string {
  if (docType === "measurement") return `${productLabel(product)} Site`;
  return docType === "architect" ? "Architect" : (driveFolderPath(docType, product)?.at(-1) ?? "Site");
}

const istDate = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(d);

export function driveFileName(file: { name: string; type: FileKind; addedAt: Date }, photoLabel: string, taken: string[]): string {
  const used = new Set(taken.map((n) => n.toLowerCase()));
  const ext = fileExt(file.name);
  if (file.type === "image" || file.type === "video") {
    const base = `${istDate(file.addedAt)} ${photoLabel} ${file.type === "image" ? "Photo" : "Video"}`;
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

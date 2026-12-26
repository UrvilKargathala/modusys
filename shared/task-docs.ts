import type { FileKind } from "./file-types";

export const TASK_DOC_TYPES = [
  { key: "measurement", label: "Measurement", asksProduct: true, received: true },
  { key: "architect", label: "Architect file", asksProduct: false, received: true },
  { key: "design", label: "Design or drawing", asksProduct: true, received: false },
  { key: "selection", label: "Material selection", asksProduct: false, received: false },
  { key: "approval", label: "Quotation or approval", asksProduct: false, received: false },
  { key: "proforma", label: "Proforma invoice", asksProduct: false, received: false },
  { key: "production", label: "Production document", asksProduct: true, received: false },
] as const;

export const RECEIVED_DOC_TYPES = TASK_DOC_TYPES.filter((d) => d.received);

export const TASK_PRODUCTS = [
  { key: "kitchen", label: "Kitchen" },
  { key: "wardrobe", label: "Wardrobe" },
  { key: "tv-unit", label: "TV Unit" },
  { key: "other", label: "Other" },
] as const;

export type TaskDocType = (typeof TASK_DOC_TYPES)[number]["key"];
export type TaskProduct = (typeof TASK_PRODUCTS)[number]["key"];
export type FileChoice = { docType: TaskDocType | null; product: TaskProduct | null };

export const PROJECT_NAME_MAX = 80;

const docTypeOf = (key: unknown) => TASK_DOC_TYPES.find((d) => d.key === key);
const productOf = (key: unknown) => TASK_PRODUCTS.find((p) => p.key === key);

export const productLabel = (key: unknown) => productOf(key)?.label ?? "";

export const asksProduct = (docType: string | null | undefined) => docTypeOf(docType)?.asksProduct ?? false;

export const suggestDocType = (kind: FileKind): TaskDocType | null => (kind === "image" || kind === "video" ? "measurement" : null);

export function fileChoiceProblem(choice: { docType?: unknown; product?: unknown }): string | null {
  const doc = docTypeOf(choice.docType);
  if (!doc) return "Pick a file type";
  if (doc.asksProduct && !productOf(choice.product)) return "Pick a product";
  return null;
}

export function driveChoiceProblem(choice: { docType?: unknown; product?: unknown }): string | null {
  return docTypeOf(choice.docType)?.received ? fileChoiceProblem(choice) : "Pick a file type";
}

export function cleanFileChoice(choice: { docType?: unknown; product?: unknown }): FileChoice {
  const doc = docTypeOf(choice.docType);
  return { docType: doc?.key ?? null, product: doc?.asksProduct ? (productOf(choice.product)?.key ?? null) : null };
}

export const cleanProjectName = (name: string) => name.replace(/\s+/g, " ").trim();

export const sameProjectName = (a: string, b: string) => cleanProjectName(a).toLowerCase() === cleanProjectName(b).toLowerCase();

export const canStartProject = (role: string, existing: number) => existing === 0 || role === "admin" || role === "super-admin";

export function fileChoiceLabel(file: { docType?: string | null; product?: string | null; projectName?: string | null }): string {
  return [docTypeOf(file.docType)?.label, productOf(file.product)?.label, file.projectName].filter(Boolean).join(" · ");
}

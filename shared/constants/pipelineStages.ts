export type PipelineStageColor =
  | "grey"
  | "info"
  | "purple"
  | "primary"
  | "cyan"
  | "teal"
  | "brown"
  | "orange"
  | "indigo"
  | "secondary"
  | "pink"
  | "warning"
  | "success"
  | "error";

export const stageColorTokens: Record<PipelineStageColor, { solid: string; light: string }> = {
  grey: { solid: "var(--color-grey-400)", light: "var(--color-grey-transparent)" },
  info: { solid: "var(--color-info)", light: "var(--color-info-transparent)" },
  purple: { solid: "var(--color-purple)", light: "var(--color-purple-transparent)" },
  primary: { solid: "var(--color-primary)", light: "var(--color-primary-transparent)" },
  cyan: { solid: "var(--color-cyan)", light: "var(--color-cyan-transparent)" },
  teal: { solid: "var(--color-teal)", light: "var(--color-teal-transparent)" },
  brown: { solid: "var(--color-brown)", light: "var(--color-brown-transparent)" },
  orange: { solid: "var(--color-orange)", light: "var(--color-orange-transparent)" },
  indigo: { solid: "var(--color-indigo)", light: "var(--color-indigo-transparent)" },
  secondary: { solid: "var(--color-secondary)", light: "var(--color-secondary-transparent)" },
  pink: { solid: "var(--color-pink)", light: "var(--color-pink-transparent)" },
  warning: { solid: "var(--color-warning)", light: "var(--color-warning-transparent)" },
  success: { solid: "var(--color-success)", light: "var(--color-success-transparent)" },
  error: { solid: "var(--color-error)", light: "var(--color-error-transparent)" },
};

export type PipelineStageKey =
  | "website-inquiry"
  | "upcoming-inquiry"
  | "inquiry-in-process"
  | "design"
  | "quotation"
  | "onsite-measurements"
  | "onsite-marking"
  | "production"
  | "manufacturing"
  | "material-requirement-slip"
  | "ready-to-dispatch"
  | "installation"
  | "services"
  | "site-completed"
  | "cancel-order";

export type PipelineStage = {
  key: PipelineStageKey;
  label: string;
  color: PipelineStageColor;
};

export const leadStages: PipelineStage[] = [
  { key: "website-inquiry", label: "Website Inquiry", color: "teal" },
  { key: "upcoming-inquiry", label: "Upcoming Inquiry", color: "grey" },
];

export const FIRST_TICKET_STAGE = "inquiry-in-process" satisfies PipelineStageKey;

export const ticketStages: PipelineStage[] = [
  { key: "inquiry-in-process", label: "Inquiry", color: "info" },
  { key: "quotation", label: "Quotation", color: "primary" },
  { key: "onsite-marking", label: "Ongoing", color: "brown" },
  { key: "production", label: "Production", color: "orange" },
  { key: "manufacturing", label: "Manufacturing", color: "purple" },
  { key: "ready-to-dispatch", label: "Ready To Dispatch", color: "secondary" },
  { key: "installation", label: "Installation", color: "pink" },
  { key: "site-completed", label: "Site Completed", color: "success" },
  { key: "cancel-order", label: "Cancel Order", color: "error" },
];

export const retiredStages: PipelineStage[] = [
  { key: "design", label: "Design", color: "purple" },
  { key: "onsite-measurements", label: "Onsite Measurements", color: "cyan" },
  { key: "material-requirement-slip", label: "Material Requirement Slip", color: "indigo" },
  { key: "services", label: "Services", color: "warning" },
];

export const pipelineStages: PipelineStage[] = [...leadStages, ...ticketStages];

export const isLeadStage = (key: string) => leadStages.some((s) => s.key === key);
export const isRetiredStage = (key: string) => retiredStages.some((s) => s.key === key);

export const findStage = (key: string): PipelineStage | undefined =>
  [...pipelineStages, ...retiredStages].find((s) => s.key === key);

export const retiredStagesInUse = (customers: { stage: string }[]): PipelineStage[] =>
  retiredStages.filter((s) => customers.some((c) => c.stage === s.key));

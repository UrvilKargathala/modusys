import type { PipelineStageColor } from "./pipelineStages";

export const SERVICE_STATUS_KEYS = ["open", "in-progress", "done"] as const;
export type ServiceStatus = (typeof SERVICE_STATUS_KEYS)[number];

export const serviceStatuses: { key: ServiceStatus; label: string; color: PipelineStageColor }[] = [
  { key: "open", label: "Open", color: "info" },
  { key: "in-progress", label: "In Progress", color: "orange" },
  { key: "done", label: "Done", color: "success" },
];
export const serviceStatus = (key: string) => serviceStatuses.find((s) => s.key === key) ?? serviceStatuses[0];

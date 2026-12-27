import { z } from "zod";
import type { PipelineStageColor } from "./constants/pipelineStages";

export const SERVICE_STATUS_KEYS = ["open", "in-progress", "done"] as const;
export type ServiceStatus = (typeof SERVICE_STATUS_KEYS)[number];

export const serviceStatuses: { key: ServiceStatus; label: string; color: PipelineStageColor }[] = [
  { key: "open", label: "Open", color: "info" },
  { key: "in-progress", label: "In Progress", color: "orange" },
  { key: "done", label: "Done", color: "success" },
];
export const serviceStatus = (key: string) => serviceStatuses.find((s) => s.key === key) ?? serviceStatuses[0];

export const serviceInput = z.object({
  customerId: z.string().max(60),
  work: z.string().trim().min(1, "Write what needs to be done").max(2000, "Keep it under 2,000 letters"),
  date: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, "Pick a date"),
  assigneeId: z.string().min(1, "Pick a person"),
  status: z.enum(SERVICE_STATUS_KEYS),
});

export const PICK_CUSTOMER = "Pick a customer";
export const newServiceInput = serviceInput.extend({ customerId: serviceInput.shape.customerId.min(1, PICK_CUSTOMER) });
export const serviceStatusInput = serviceInput.pick({ status: true }).strict();
export type ServiceInput = z.infer<typeof serviceInput>;

type Person = { id: string; role: string };

export const canDeleteService = (user: Person) => user.role === "super-admin";

export const canRemoveServiceFile = (user: Person, service: { createdById: string }, file: { uploadedById: string | null }) =>
  user.role === "super-admin" || service.createdById === user.id || file.uploadedById === user.id;

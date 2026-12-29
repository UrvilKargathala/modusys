import { z } from "zod";
import { SERVICE_STATUS_KEYS } from "./constants/service-status";

export * from "./constants/service-status";

export const serviceInput = z.object({
  customerName: z.string().trim().min(1, "Type the customer name").max(120, "Name is too long"),
  work: z.string().trim().min(1, "Write what needs to be done").max(2000, "Keep it under 2,000 letters"),
  date: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, "Pick a date"),
  assigneeId: z.string().min(1, "Pick a person"),
  status: z.enum(SERVICE_STATUS_KEYS),
});

export const serviceStatusInput = serviceInput.pick({ status: true }).strict();
export type ServiceInput = z.infer<typeof serviceInput>;

type Person = { id: string; role: string };

export const canDeleteService = (user: Person) => user.role === "super-admin";

export const canRemoveServiceFile = (user: Person, service: { createdById: string }, file: { uploadedById: string | null }) =>
  user.role === "super-admin" || service.createdById === user.id || file.uploadedById === user.id;

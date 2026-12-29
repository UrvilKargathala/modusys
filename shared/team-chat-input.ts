import { z } from "zod";

const id = z.string().min(1).max(60);

export const teamMessageInput = z
  .object({
    text: z.string().trim().max(4000, "Keep it under 4,000 letters").default(""),
    files: z.array(z.object({ key: z.string(), name: z.string() })).default([]),
    voice: z.object({ key: z.string().max(400), durationSec: z.number().int().min(0).max(3600) }).optional(),
    mentionedUserIds: z.array(id).max(30).default([]),
    customerId: id.nullish(),
    replyToId: id.nullish(),
    replyToTaskId: id.nullish(),
    replyToServiceId: id.nullish(),
    replyToTicketMessageId: id.nullish(),
  })
  .refine((b) => b.text || b.files.length > 0 || b.voice, "Write a message or add a file");

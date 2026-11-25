import { z } from "zod";

export const messageHistoryQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(50).default(30),

    before: z
      .string()
      .regex(/^[a-f\d]{24}$/i, "Invalid message cursor.")
      .optional(),
  })
  .strict();

export type MessageHistoryQuery = z.infer<typeof messageHistoryQuerySchema>;

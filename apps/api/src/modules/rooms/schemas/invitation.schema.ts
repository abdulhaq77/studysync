import { z } from "zod";

export const joinRoomSchema = z
  .object({
    inviteCode: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9_-]{43}$/, "Invalid invitation code."),
  })
  .strict();

export type JoinRoomInput = z.infer<typeof joinRoomSchema>;

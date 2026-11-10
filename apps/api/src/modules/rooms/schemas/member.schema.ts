import { z } from "zod";

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid ID.");

// Validate room and target member IDs.
export const roomMemberParamsSchema = z
  .object({
    roomId: objectIdSchema,
    userId: objectIdSchema,
  })
  .strict();

// Only Member and Moderator roles can be assigned.
// Owner cannot be assigned through this endpoint.
export const updateMemberRoleSchema = z
  .object({
    role: z.enum(["member", "moderator"]),
  })
  .strict();

export type UpdateMemberRoleInput = z.infer<typeof updateMemberRoleSchema>;

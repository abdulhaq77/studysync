import { z } from "zod";

// Shared room fields.
const roomFields = {
  name: z
    .string()
    .trim()
    .min(3, "Room name must contain at least 3 characters.")
    .max(80, "Room name cannot exceed 80 characters."),

  description: z
    .string()
    .trim()
    .max(500, "Description cannot exceed 500 characters.")
    .default(""),

  subject: z
    .string()
    .trim()
    .min(1, "Subject is required.")
    .max(100, "Subject cannot exceed 100 characters."),

  visibility: z.enum(["public", "private"]).default("private"),
};

// Create room validation.
export const createRoomSchema = z.object(roomFields).strict();

// Update room validation.

export const updateRoomSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(3, "Room name must contain at least 3 characters.")
      .max(80, "Room name cannot exceed 80 characters.")
      .optional(),

    description: z
      .string()
      .trim()
      .max(500, "Description cannot exceed 500 characters.")
      .optional(),

    subject: z
      .string()
      .trim()
      .min(1, "Subject is required.")
      .max(100, "Subject cannot exceed 100 characters.")
      .optional(),

    visibility: z.enum(["public", "private"]).optional(),
  })
  .strict()
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "At least one field must be provided.",
  });

// Room listing query validation.
export const listRoomsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),

    limit: z.coerce.number().int().min(1).max(50).default(12),

    visibility: z.enum(["public", "private"]).optional(),

    search: z.string().trim().max(80).optional(),
  })
  .strict();

// Validate room ID route parameters.
export const roomIdParamSchema = z
  .object({
    roomId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid room ID."),
  })
  .strict();

// Export inferred TypeScript types.
export type CreateRoomInput = z.infer<typeof createRoomSchema>;

export type UpdateRoomInput = z.infer<typeof updateRoomSchema>;

export type RoomIdParam = z.infer<typeof roomIdParamSchema>;

export type ListRoomsQuery = z.infer<typeof listRoomsQuerySchema>;

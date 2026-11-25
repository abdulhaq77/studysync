import { z } from "zod";

// --------------------------------------------------
// Shared validation
// --------------------------------------------------

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid ID.");

const taskStatusSchema = z.enum(["todo", "in_progress", "completed"]);

const taskPrioritySchema = z.enum(["low", "medium", "high"]);

const taskTitleSchema = z
  .string()
  .trim()
  .min(3, "Task title must contain at least 3 characters.")
  .max(120, "Task title cannot exceed 120 characters.");

const dueDateSchema = z.iso.datetime({ offset: true });

// --------------------------------------------------
// Create task
// --------------------------------------------------

export const createTaskSchema = z
  .object({
    scope: z.enum(["personal", "room"]),

    roomId: objectIdSchema.optional(),

    title: taskTitleSchema,

    description: z.string().trim().max(2000).default(""),

    assigneeId: objectIdSchema.nullable().optional(),

    priority: taskPrioritySchema.default("medium"),

    dueDate: dueDateSchema.nullable().optional(),
  })
  .strict()
  .superRefine((data, context) => {
    if (data.scope === "personal" && data.roomId) {
      context.addIssue({
        code: "custom",
        path: ["roomId"],
        message: "Personal tasks cannot belong to a room.",
      });
    }

    if (data.scope === "personal" && data.assigneeId) {
      context.addIssue({
        code: "custom",
        path: ["assigneeId"],
        message: "Personal tasks cannot be assigned to other users.",
      });
    }

    if (data.scope === "room" && !data.roomId) {
      context.addIssue({
        code: "custom",
        path: ["roomId"],
        message: "Room ID is required for shared tasks.",
      });
    }
  });

// --------------------------------------------------
// Update task
// --------------------------------------------------

export const updateTaskSchema = z
  .object({
    title: taskTitleSchema.optional(),

    description: z.string().trim().max(2000).optional(),

    status: taskStatusSchema.optional(),

    priority: taskPrioritySchema.optional(),

    dueDate: dueDateSchema.nullable().optional(),
  })
  .strict()
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "At least one field must be provided.",
  });

// --------------------------------------------------
// List tasks
// --------------------------------------------------

export const listTasksQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),

    limit: z.coerce.number().int().min(1).max(50).default(20),

    scope: z.enum(["personal", "room"]).optional(),

    roomId: objectIdSchema.optional(),

    status: taskStatusSchema.optional(),

    priority: taskPrioritySchema.optional(),
  })
  .strict();

// --------------------------------------------------
// Route parameters
// --------------------------------------------------

export const taskIdParamSchema = z
  .object({
    taskId: objectIdSchema,
  })
  .strict();

// --------------------------------------------------
// TypeScript types
// --------------------------------------------------

export type CreateTaskInput = z.infer<typeof createTaskSchema>;

export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;

export type ListTasksQuery = z.infer<typeof listTasksQuerySchema>;

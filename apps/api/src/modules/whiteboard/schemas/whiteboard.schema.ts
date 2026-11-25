import { z } from "zod";

// --------------------------------------------------
// Shared validation
// --------------------------------------------------

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid ID.");

const elementIdSchema = z.string().trim().min(1).max(80);

const coordinateSchema = z.number().finite().min(-100000).max(100000);

const dimensionSchema = z.number().finite().min(0).max(100000);

const pointsSchema = z
  .array(coordinateSchema)
  .min(4)
  .max(10000)
  .refine((points) => points.length % 2 === 0, {
    message: "Drawing points must contain coordinate pairs.",
  });

const elementTypeSchema = z.enum([
  "pen",
  "rectangle",
  "circle",
  "line",
  "arrow",
  "text",
  "sticky",
]);

// --------------------------------------------------
// Canvas element validation
// --------------------------------------------------

export const whiteboardElementSchema = z
  .object({
    id: elementIdSchema,

    type: elementTypeSchema,

    x: coordinateSchema,

    y: coordinateSchema,

    width: dimensionSchema.optional(),

    height: dimensionSchema.optional(),

    points: pointsSchema.optional(),

    text: z.string().max(2000).optional(),

    fill: z.string().max(32).optional(),

    stroke: z.string().max(32).optional(),

    strokeWidth: z.number().finite().min(1).max(50).optional(),

    fontSize: z.number().finite().min(8).max(96).optional(),

    rotation: z.number().finite().min(-360).max(360).optional(),
  })
  .strict()
  .superRefine((element, context) => {
    // Freehand drawing requires coordinate points.
    if (element.type === "pen" && !element.points) {
      context.addIssue({
        code: "custom",
        path: ["points"],
        message: "Pen drawing requires coordinate points.",
      });
    }

    // Lines and arrows require coordinate points.
    if (
      (element.type === "line" || element.type === "arrow") &&
      !element.points
    ) {
      context.addIssue({
        code: "custom",
        path: ["points"],
        message: "Line and arrow require coordinate points.",
      });
    }

    // Rectangles and circles require dimensions.
    if (element.type === "rectangle" || element.type === "circle") {
      if (element.width === undefined) {
        context.addIssue({
          code: "custom",
          path: ["width"],
          message: "Width is required.",
        });
      }

      if (element.height === undefined) {
        context.addIssue({
          code: "custom",
          path: ["height"],
          message: "Height is required.",
        });
      }
    }

    // Text and sticky notes require text content.
    if (
      (element.type === "text" || element.type === "sticky") &&
      element.text === undefined
    ) {
      context.addIssue({
        code: "custom",
        path: ["text"],
        message: "Text content is required.",
      });
    }
  });

// --------------------------------------------------
// Canvas element update validation
// --------------------------------------------------

export const updateWhiteboardElementSchema = z
  .object({
    x: coordinateSchema.optional(),

    y: coordinateSchema.optional(),

    width: dimensionSchema.optional(),

    height: dimensionSchema.optional(),

    points: pointsSchema.optional(),

    text: z.string().max(2000).optional(),

    fill: z.string().max(32).optional(),

    stroke: z.string().max(32).optional(),

    strokeWidth: z.number().finite().min(1).max(50).optional(),

    fontSize: z.number().finite().min(8).max(96).optional(),

    rotation: z.number().finite().min(-360).max(360).optional(),
  })
  .strict()
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "At least one update field must be provided.",
  });

// --------------------------------------------------
// Whiteboard operation validation
// --------------------------------------------------

const addElementOperationSchema = z
  .object({
    type: z.literal("add"),

    element: whiteboardElementSchema,
  })
  .strict();

const updateElementOperationSchema = z
  .object({
    type: z.literal("update"),

    elementId: elementIdSchema,

    changes: updateWhiteboardElementSchema,
  })
  .strict();

const deleteElementOperationSchema = z
  .object({
    type: z.literal("delete"),

    elementId: elementIdSchema,
  })
  .strict();

const clearWhiteboardOperationSchema = z
  .object({
    type: z.literal("clear"),
  })
  .strict();

export const whiteboardOperationSchema = z.discriminatedUnion("type", [
  addElementOperationSchema,
  updateElementOperationSchema,
  deleteElementOperationSchema,
  clearWhiteboardOperationSchema,
]);

// --------------------------------------------------
// Operation request
// --------------------------------------------------

export const whiteboardOperationRequestSchema = z
  .object({
    baseRevision: z.number().int().min(0),

    operation: whiteboardOperationSchema,
  })
  .strict();

// --------------------------------------------------
// Route parameters
// --------------------------------------------------

export const whiteboardRoomParamsSchema = z
  .object({
    roomId: objectIdSchema,
  })
  .strict();

// --------------------------------------------------
// TypeScript types
// --------------------------------------------------

export type WhiteboardElementInput = z.infer<typeof whiteboardElementSchema>;

export type UpdateWhiteboardElementInput = z.infer<
  typeof updateWhiteboardElementSchema
>;

export type WhiteboardOperation = z.infer<typeof whiteboardOperationSchema>;

export type WhiteboardOperationRequest = z.infer<
  typeof whiteboardOperationRequestSchema
>;

export type WhiteboardRoomParams = z.infer<typeof whiteboardRoomParamsSchema>;

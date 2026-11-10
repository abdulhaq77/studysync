import mongoose, {
  Schema,
  model,
  type InferSchemaType,
  type Model,
} from "mongoose";

export const BOARD_OBJECT_TYPES = [
  "sticky-note",
  "text",
  "freehand",
  "rectangle",
  "ellipse",
  "line",
  "arrow",
] as const;

const boardObjectSchema = new Schema(
  {
    objectId: {
      type: String,
      required: true,
      maxlength: 100,
    },

    type: {
      type: String,
      enum: BOARD_OBJECT_TYPES,
      required: true,
    },

    x: {
      type: Number,
      required: true,
    },

    y: {
      type: Number,
      required: true,
    },

    width: {
      type: Number,
      min: 0,
      default: 0,
    },

    height: {
      type: Number,
      min: 0,
      default: 0,
    },

    rotation: {
      type: Number,
      default: 0,
    },

    zIndex: {
      type: Number,
      default: 0,
    },

    data: {
      type: Schema.Types.Mixed,
      required: true,
    },
  },
  {
    _id: false,
    strict: true,
  },
);

const boardSchema = new Schema(
  {
    roomId: {
      type: Schema.Types.ObjectId,
      ref: "StudyRoom",
      required: true,
    },

    title: {
      type: String,
      trim: true,
      maxlength: 100,
      default: "Untitled board",
    },

    objects: {
      type: [boardObjectSchema],
      default: [],
    },

    version: {
      type: Number,
      min: 0,
      default: 0,
    },

    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

// One primary board per study room.
boardSchema.index({ roomId: 1 }, { unique: true });

export type Board = InferSchemaType<typeof boardSchema>;

export const BoardModel =
  (mongoose.models.Board as Model<Board> | undefined) ??
  model<Board>("Board", boardSchema);

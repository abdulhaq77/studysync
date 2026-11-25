import mongoose, {
  Schema,
  model,
  type InferSchemaType,
  type Model,
} from "mongoose";

// --------------------------------------------------
// Whiteboard canvas element
// --------------------------------------------------

const whiteboardElementSchema = new Schema(
  {
    id: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 80,
    },

    type: {
      type: String,
      enum: ["pen", "rectangle", "circle", "line", "arrow", "text", "sticky"],
      required: true,
    },

    x: {
      type: Number,
      required: true,
      min: -100000,
      max: 100000,
    },

    y: {
      type: Number,
      required: true,
      min: -100000,
      max: 100000,
    },

    width: {
      type: Number,
      min: 0,
      max: 100000,
    },

    height: {
      type: Number,
      min: 0,
      max: 100000,
    },

    points: {
      type: [Number],
      default: undefined,
      validate: {
        validator: (points: number[]) => points.length <= 10000,
        message: "Drawing contains too many points.",
      },
    },

    text: {
      type: String,
      maxlength: 2000,
    },

    fill: {
      type: String,
      maxlength: 32,
    },

    stroke: {
      type: String,
      maxlength: 32,
    },

    strokeWidth: {
      type: Number,
      min: 1,
      max: 50,
    },

    fontSize: {
      type: Number,
      min: 8,
      max: 96,
    },

    rotation: {
      type: Number,
      min: -360,
      max: 360,
    },
  },
  {
    _id: false,
    strict: true,
  },
);

// --------------------------------------------------
// Whiteboard document
// --------------------------------------------------

const whiteboardSchema = new Schema(
  {
    roomId: {
      type: Schema.Types.ObjectId,
      ref: "StudyRoom",
      required: true,
    },

    elements: {
      type: [whiteboardElementSchema],
      default: [],
      validate: {
        validator: (elements: unknown[]) => elements.length <= 1000,
        message: "Whiteboard element limit exceeded.",
      },
    },

    // Incremented after every accepted canvas operation.
    revision: {
      type: Number,
      default: 0,
      min: 0,
      required: true,
    },

    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    strict: true,
  },
);

// One whiteboard per study room.
whiteboardSchema.index({ roomId: 1 }, { unique: true });

// --------------------------------------------------
// TypeScript types
// --------------------------------------------------

export type WhiteboardElement = InferSchemaType<typeof whiteboardElementSchema>;

export type Whiteboard = InferSchemaType<typeof whiteboardSchema>;

// --------------------------------------------------
// Model registration
// --------------------------------------------------

export const WhiteboardModel =
  (mongoose.models.Whiteboard as Model<Whiteboard> | undefined) ??
  model<Whiteboard>("Whiteboard", whiteboardSchema);

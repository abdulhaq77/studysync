import mongoose, {
  Schema,
  model,
  type InferSchemaType,
  type Model,
} from "mongoose";

const taskSchema = new Schema(
  {
    scope: {
      type: String,
      enum: ["personal", "room"],
      required: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 120,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: "",
    },

    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    roomId: {
      type: Schema.Types.ObjectId,
      ref: "StudyRoom",
      default: null,
    },

    assigneeId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    status: {
      type: String,
      enum: ["todo", "in_progress", "completed"],
      default: "todo",
      required: true,
    },

    priority: {
      type: String,
      enum: ["low", "medium", "high"],
      default: "medium",
      required: true,
    },

    dueDate: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    strict: true,
  },
);

// Retrieve personal tasks.
taskSchema.index({
  createdBy: 1,
  scope: 1,
  createdAt: -1,
});

// Retrieve tasks belonging to a study room.
taskSchema.index({
  roomId: 1,
  createdAt: -1,
});

// Retrieve tasks assigned to a user.
taskSchema.index({
  assigneeId: 1,
  createdAt: -1,
});

export type Task = InferSchemaType<typeof taskSchema>;

export const TaskModel =
  (mongoose.models.Task as Model<Task> | undefined) ??
  model<Task>("Task", taskSchema);

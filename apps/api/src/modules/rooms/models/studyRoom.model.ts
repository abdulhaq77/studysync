import mongoose, {
  Schema,
  model,
  type InferSchemaType,
  type Model,
} from "mongoose";

const studyRoomSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 80,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },

    subject: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    visibility: {
      type: String,
      enum: ["public", "private"],
      default: "private",
      required: true,
    },

    ownerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    inviteCodeHash: {
      type: String,
      select: false,
    },

    archivedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

studyRoomSchema.index({
  ownerId: 1,
  updatedAt: -1,
});

studyRoomSchema.index({
  visibility: 1,
  updatedAt: -1,
});

studyRoomSchema.index({ inviteCodeHash: 1 }, { unique: true, sparse: true });

export type StudyRoom = InferSchemaType<typeof studyRoomSchema>;

export const StudyRoomModel =
  (mongoose.models.StudyRoom as Model<StudyRoom> | undefined) ??
  model<StudyRoom>("StudyRoom", studyRoomSchema);

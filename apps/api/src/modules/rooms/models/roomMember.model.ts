import mongoose, {
  Schema,
  model,
  type InferSchemaType,
  type Model,
} from "mongoose";

const roomMemberSchema = new Schema(
  {
    roomId: {
      type: Schema.Types.ObjectId,
      ref: "StudyRoom",
      required: true,
    },

    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    role: {
      type: String,
      enum: ["owner", "moderator", "member"],
      default: "member",
      required: true,
    },

    joinedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

// A user can only have one membership per room.
roomMemberSchema.index({ roomId: 1, userId: 1 }, { unique: true });

// Efficiently retrieve a user's rooms.
roomMemberSchema.index({
  userId: 1,
  joinedAt: -1,
});

export type RoomMember = InferSchemaType<typeof roomMemberSchema>;

export const RoomMemberModel =
  (mongoose.models.RoomMember as Model<RoomMember> | undefined) ??
  model<RoomMember>("RoomMember", roomMemberSchema);

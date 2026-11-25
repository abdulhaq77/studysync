import mongoose, {
  Schema,
  model,
  type InferSchemaType,
  type Model,
} from "mongoose";

const messageSchema = new Schema(
  {
    roomId: {
      type: Schema.Types.ObjectId,
      ref: "StudyRoom",
      required: true,
    },

    senderId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    content: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 2000,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

// Efficiently retrieve messages in chronological order.
messageSchema.index({
  roomId: 1,
  createdAt: -1,
});

// Efficiently retrieve messages sent by a user.
messageSchema.index({
  senderId: 1,
  createdAt: -1,
});

export type Message = InferSchemaType<typeof messageSchema>;

export const MessageModel =
  (mongoose.models.Message as Model<Message> | undefined) ??
  model<Message>("Message", messageSchema);

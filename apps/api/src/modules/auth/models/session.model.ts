import mongoose, {
  Schema,
  model,
  type InferSchemaType,
  type Model,
} from "mongoose";

const sessionSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    refreshTokenHash: {
      type: String,
      required: true,
      select: false,
    },

    expiresAt: {
      type: Date,
      required: true,
    },

    revokedAt: {
      type: Date,
      default: null,
    },

    replacedBySessionId: {
      type: Schema.Types.ObjectId,
      ref: "Session",
      default: null,
    },

    userAgent: {
      type: String,
      maxlength: 500,
      default: "",
    },

    ipAddress: {
      type: String,
      maxlength: 64,
      default: "",
    },

    lastUsedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

sessionSchema.index({
  userId: 1,
  revokedAt: 1,
});

sessionSchema.index({ refreshTokenHash: 1 }, { unique: true });

sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type Session = InferSchemaType<typeof sessionSchema>;

export const SessionModel =
  (mongoose.models.Session as Model<Session> | undefined) ??
  model<Session>("Session", sessionSchema);

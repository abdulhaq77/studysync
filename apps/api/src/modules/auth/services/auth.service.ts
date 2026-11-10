import bcrypt from "bcryptjs";

import { UserModel } from "../models/user.model.js";
import { SessionModel } from "../models/session.model.js";
import { Types } from "mongoose";

import {
  createAccessToken,
  generateRefreshToken,
  hashToken,
} from "../utils/token.utils.js";

import { AppError } from "../../../shared/errors/AppError.js";

import type { LoginInput, RegisterInput } from "../schemas/auth.schema.js";

const PASSWORD_HASH_ROUNDS = 12;

const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface SessionMetadata {
  userAgent?: string;
  ipAddress?: string;
}

export interface AuthResult {
  user: {
    id: string;
    name: string;
    email: string;
    avatarUrl: string | null;
    bio: string;
  };

  accessToken: string;
  refreshToken: string;
  refreshTokenExpiresAt: Date;
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}

async function createUserSession(
  userId: string,
  metadata: SessionMetadata,
): Promise<{
  accessToken: string;
  refreshToken: string;
  refreshTokenExpiresAt: Date;
}> {
  const sessionId = new Types.ObjectId();

  const refreshToken = generateRefreshToken(sessionId.toString());

  const refreshTokenExpiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);

  await SessionModel.create({
    _id: sessionId,
    userId,
    refreshTokenHash: hashToken(refreshToken),
    expiresAt: refreshTokenExpiresAt,
    userAgent: metadata.userAgent?.slice(0, 500) ?? "",
    ipAddress: metadata.ipAddress?.slice(0, 64) ?? "",
  });

  const accessToken = await createAccessToken({
    userId,
    sessionId: sessionId.toString(),
  });

  return {
    accessToken,
    refreshToken,
    refreshTokenExpiresAt,
  };
}

export async function registerUser(
  input: RegisterInput,
  metadata: SessionMetadata,
): Promise<AuthResult> {
  const passwordHash = await bcrypt.hash(input.password, PASSWORD_HASH_ROUNDS);

  let user;

  try {
    user = await UserModel.create({
      name: input.name,
      email: input.email,
      passwordHash,
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new AppError(
        409,
        "An account with this email already exists.",
        "EMAIL_ALREADY_EXISTS",
      );
    }

    throw error;
  }

  const tokens = await createUserSession(user._id.toString(), metadata);

  return {
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      avatarUrl: user.avatarUrl ?? null,
      bio: user.bio,
    },

    ...tokens,
  };
}

export async function loginUser(
  input: LoginInput,
  metadata: SessionMetadata,
): Promise<AuthResult> {
  const user = await UserModel.findOne({
    email: input.email,
  }).select("+passwordHash");

  if (!user) {
    throw new AppError(
      401,
      "Invalid email or password.",
      "INVALID_CREDENTIALS",
    );
  }

  const passwordMatches = await bcrypt.compare(
    input.password,
    user.passwordHash,
  );

  if (!passwordMatches) {
    throw new AppError(
      401,
      "Invalid email or password.",
      "INVALID_CREDENTIALS",
    );
  }

  const tokens = await createUserSession(user._id.toString(), metadata);

  return {
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      avatarUrl: user.avatarUrl ?? null,
      bio: user.bio,
    },

    ...tokens,
  };
}

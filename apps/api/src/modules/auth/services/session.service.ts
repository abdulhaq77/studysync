import { timingSafeEqual } from "node:crypto";

import { SessionModel } from "../models/session.model.js";

import {
  createAccessToken,
  extractSessionIdFromRefreshToken,
  generateRefreshToken,
  hashToken,
} from "../utils/token.utils.js";

import { AppError } from "../../../shared/errors/AppError.js";

const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function hashesMatch(first: string, second: string): boolean {
  const firstBuffer = Buffer.from(first, "hex");
  const secondBuffer = Buffer.from(second, "hex");

  return (
    firstBuffer.length === secondBuffer.length &&
    timingSafeEqual(firstBuffer, secondBuffer)
  );
}

export async function rotateRefreshToken(refreshToken: string): Promise<{
  accessToken: string;
  refreshToken: string;
}> {
  const sessionId = extractSessionIdFromRefreshToken(refreshToken);

  if (!sessionId) {
    throw new AppError(401, "Invalid refresh token.", "INVALID_REFRESH_TOKEN");
  }

  const session =
    await SessionModel.findById(sessionId).select("+refreshTokenHash");

  if (!session || session.revokedAt || session.expiresAt <= new Date()) {
    throw new AppError(
      401,
      "Your session has expired. Please log in again.",
      "SESSION_EXPIRED",
    );
  }

  const presentedHash = hashToken(refreshToken);

  if (!hashesMatch(session.refreshTokenHash, presentedHash)) {
    // A previously rotated token was reused.
    await SessionModel.updateOne(
      {
        _id: session._id,
        revokedAt: null,
      },
      {
        $set: {
          revokedAt: new Date(),
        },
      },
    );

    throw new AppError(
      401,
      "Refresh token reuse detected. Please log in again.",
      "REFRESH_TOKEN_REUSE",
    );
  }

  const newRefreshToken = generateRefreshToken(session._id.toString());

  const newRefreshTokenHash = hashToken(newRefreshToken);

  const now = new Date();

  const newExpiry = new Date(now.getTime() + REFRESH_TOKEN_TTL_MS);

  // Atomic rotation prevents two requests from using
  // the same refresh token successfully.
  const updatedSession = await SessionModel.findOneAndUpdate(
    {
      _id: session._id,
      refreshTokenHash: presentedHash,
      revokedAt: null,
      expiresAt: { $gt: now },
    },
    {
      $set: {
        refreshTokenHash: newRefreshTokenHash,
        expiresAt: newExpiry,
        lastUsedAt: now,
      },
    },
    {
      new: true,
    },
  );

  if (!updatedSession) {
    await SessionModel.updateOne(
      {
        _id: session._id,
        revokedAt: null,
      },
      {
        $set: {
          revokedAt: new Date(),
        },
      },
    );

    throw new AppError(
      401,
      "Session renewal failed. Please log in again.",
      "SESSION_ROTATION_FAILED",
    );
  }

  const accessToken = await createAccessToken({
    userId: session.userId.toString(),
    sessionId: session._id.toString(),
  });

  return {
    accessToken,
    refreshToken: newRefreshToken,
  };
}

export async function revokeSessionById(sessionId: string): Promise<void> {
  await SessionModel.updateOne(
    {
      _id: sessionId,
      revokedAt: null,
    },
    {
      $set: {
        revokedAt: new Date(),
      },
    },
  );
}

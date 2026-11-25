import { timingSafeEqual } from "node:crypto";

import { SessionModel } from "../models/session.model.js";

import { disconnectSessionSockets } from "../../chat/chat.socket.manager.js";

import {
  createAccessToken,
  extractSessionIdFromRefreshToken,
  generateRefreshToken,
  hashToken,
} from "../utils/token.utils.js";

import { AppError } from "../../../shared/errors/AppError.js";

const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

// Compare token hashes safely.
function hashesMatch(first: string, second: string): boolean {
  const firstBuffer = Buffer.from(first, "hex");
  const secondBuffer = Buffer.from(second, "hex");

  return (
    firstBuffer.length === secondBuffer.length &&
    timingSafeEqual(firstBuffer, secondBuffer)
  );
}

// Revoke a session and disconnect its active sockets.
async function revokeSessionAndDisconnect(sessionId: string): Promise<void> {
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

  await disconnectSessionSockets(sessionId);
}

// Rotate refresh tokens and issue a new access token.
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

  // Detect reuse of a previously rotated refresh token.
  if (!hashesMatch(session.refreshTokenHash, presentedHash)) {
    await revokeSessionAndDisconnect(session._id.toString());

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

  // Atomic rotation prevents concurrent reuse.
  const updatedSession = await SessionModel.findOneAndUpdate(
    {
      _id: session._id,
      refreshTokenHash: presentedHash,
      revokedAt: null,
      expiresAt: {
        $gt: now,
      },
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
    await revokeSessionAndDisconnect(session._id.toString());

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

// Revoke a session during logout.
export async function revokeSessionById(sessionId: string): Promise<void> {
  await revokeSessionAndDisconnect(sessionId);
}

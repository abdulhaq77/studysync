import { randomBytes, createHash } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";

import { env } from "../../../config/env.js";

const accessTokenSecret = new TextEncoder().encode(env.ACCESS_TOKEN_SECRET);

const JWT_ISSUER = "studysync-api";
const JWT_AUDIENCE = "studysync-web";

export interface AccessTokenPayload {
  userId: string;
  sessionId: string;
}

export async function createAccessToken(
  payload: AccessTokenPayload,
): Promise<string> {
  return new SignJWT({
    sid: payload.sessionId,
  })
    .setProtectedHeader({
      alg: "HS256",
      typ: "JWT",
    })
    .setSubject(payload.userId)
    .setIssuer(JWT_ISSUER)
    .setAudience(JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime("10m")
    .sign(accessTokenSecret);
}

export async function verifyAccessToken(
  token: string,
): Promise<AccessTokenPayload> {
  const { payload } = await jwtVerify(token, accessTokenSecret, {
    algorithms: ["HS256"],
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });

  if (typeof payload.sub !== "string" || typeof payload.sid !== "string") {
    throw new Error("Invalid access token payload.");
  }

  return {
    userId: payload.sub,
    sessionId: payload.sid,
  };
}

// Refresh tokens contain a session ID and a random secret.
export function generateRefreshToken(sessionId: string): string {
  if (!/^[a-f\d]{24}$/i.test(sessionId)) {
    throw new Error("Invalid session ID.");
  }

  const secret = randomBytes(32).toString("base64url");

  return `${sessionId}.${secret}`;
}

export function extractSessionIdFromRefreshToken(token: string): string | null {
  const parts = token.split(".");

  if (parts.length !== 2) return null;

  const [sessionId, secret] = parts;

  if (
    !sessionId ||
    !/^[a-f\d]{24}$/i.test(sessionId) ||
    !secret ||
    !/^[A-Za-z0-9_-]{43}$/.test(secret)
  ) {
    return null;
  }

  return sessionId;
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

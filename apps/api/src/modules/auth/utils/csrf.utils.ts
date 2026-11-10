import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

import { env } from "../../../config/env.js";

const CSRF_TOKEN_TTL = 12 * 60 * 60 * 1000;

function signPayload(payload: string): string {
  return createHmac("sha256", env.ACCESS_TOKEN_SECRET)
    .update(payload)
    .digest("base64url");
}

export function createCsrfToken(): string {
  const timestamp = Date.now().toString();
  const nonce = randomBytes(32).toString("base64url");

  const payload = `${timestamp}.${nonce}`;
  const signature = signPayload(payload);

  return `${payload}.${signature}`;
}

export function verifyCsrfToken(token: string): boolean {
  try {
    const parts = token.split(".");

    if (parts.length !== 3) return false;

    const [timestamp, nonce, signature] = parts;

    if (!timestamp || !nonce || !signature) return false;

    const issuedAt = Number(timestamp);

    if (!Number.isSafeInteger(issuedAt)) return false;

    const age = Date.now() - issuedAt;

    if (age < 0 || age > CSRF_TOKEN_TTL) {
      return false;
    }

    const payload = `${timestamp}.${nonce}`;
    const expectedSignature = signPayload(payload);

    const actualBuffer = Buffer.from(signature, "base64url");
    const expectedBuffer = Buffer.from(expectedSignature, "base64url");

    return (
      actualBuffer.length === expectedBuffer.length &&
      timingSafeEqual(actualBuffer, expectedBuffer)
    );
  } catch {
    return false;
  }
}

import { createHash, randomBytes } from "node:crypto";

// Generate a cryptographically secure invitation code.
export function generateInvitationCode(): string {
  return randomBytes(32).toString("base64url");
}

// Store only the SHA-256 hash in MongoDB.
export function hashInvitationCode(code: string): string {
  return createHash("sha256").update(code).digest("hex");
}

// Validate invitation code format.
export function isValidInvitationCode(code: string): boolean {
  return /^[A-Za-z0-9_-]{43}$/.test(code);
}

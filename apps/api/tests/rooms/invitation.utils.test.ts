import { describe, expect, it } from "vitest";

import {
  generateInvitationCode,
  hashInvitationCode,
  isValidInvitationCode,
} from "../../src/modules/rooms/utils/invitation.utils.js";

describe("Room Invitation Utilities", () => {
  describe("generateInvitationCode", () => {
    it("should generate a valid invitation code", () => {
      const code = generateInvitationCode();

      expect(code).toHaveLength(43);
      expect(isValidInvitationCode(code)).toBe(true);
    });

    it("should generate unique invitation codes", () => {
      const codes = new Set(
        Array.from({ length: 100 }, () => generateInvitationCode()),
      );

      expect(codes.size).toBe(100);
    });
  });

  describe("hashInvitationCode", () => {
    it("should generate a SHA-256 hash", () => {
      const code = generateInvitationCode();

      const hash = hashInvitationCode(code);

      expect(hash).toHaveLength(64);
      expect(hash).toMatch(/^[a-f0-9]{64}$/);
    });

    it("should generate consistent hashes", () => {
      const code = generateInvitationCode();

      expect(hashInvitationCode(code)).toBe(hashInvitationCode(code));
    });

    it("should not return the original invitation code", () => {
      const code = generateInvitationCode();

      expect(hashInvitationCode(code)).not.toBe(code);
    });
  });

  describe("isValidInvitationCode", () => {
    it("should accept valid codes", () => {
      expect(isValidInvitationCode(generateInvitationCode())).toBe(true);
    });

    it("should reject empty codes", () => {
      expect(isValidInvitationCode("")).toBe(false);
    });

    it("should reject incorrect lengths", () => {
      expect(isValidInvitationCode("short-code")).toBe(false);
    });

    it("should reject invalid characters", () => {
      expect(isValidInvitationCode("!".repeat(43))).toBe(false);
    });
  });
});

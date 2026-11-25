import { beforeEach, describe, expect, it, vi } from "vitest";

import request from "supertest";

import app from "../../src/app.js";

import { createAccessToken } from "../../src/modules/auth/utils/token.utils.js";

import { ACCESS_COOKIE } from "../../src/modules/auth/utils/cookie.utils.js";

const mocks = vi.hoisted(() => ({
  sessionExists: vi.fn(),
  getWhiteboard: vi.fn(),
}));

vi.mock("../../src/modules/auth/models/session.model.js", () => ({
  SessionModel: {
    exists: mocks.sessionExists,
  },
}));

vi.mock("../../src/modules/whiteboard/services/whiteboard.service.js", () => ({
  getWhiteboard: mocks.getWhiteboard,
}));

const userId = "64b000000000000000000001";
const sessionId = "64b000000000000000000002";
const roomId = "64b000000000000000000003";

async function createAuthCookie() {
  const accessToken = await createAccessToken({
    userId,
    sessionId,
  });

  return `${ACCESS_COOKIE}=${accessToken}`;
}

describe("Whiteboard API Integration", () => {
  beforeEach(() => {
    vi.resetAllMocks();

    mocks.sessionExists.mockResolvedValue({
      _id: sessionId,
    });

    mocks.getWhiteboard.mockResolvedValue({
      roomId,
      elements: [],
      revision: 0,
      createdBy: userId,
      updatedBy: null,
    });
  });

  describe("Authentication", () => {
    it("should reject unauthenticated requests", async () => {
      const response = await request(app).get(
        `/api/v1/whiteboard/rooms/${roomId}`,
      );

      expect(response.status).toBe(401);

      expect(mocks.getWhiteboard).not.toHaveBeenCalled();
    });

    it("should reject invalid access tokens", async () => {
      const response = await request(app)
        .get(`/api/v1/whiteboard/rooms/${roomId}`)
        .set("Cookie", `${ACCESS_COOKIE}=invalid-token`);

      expect(response.status).toBe(401);

      expect(mocks.getWhiteboard).not.toHaveBeenCalled();
    });

    it("should reject revoked sessions", async () => {
      mocks.sessionExists.mockResolvedValue(null);

      const cookie = await createAuthCookie();

      const response = await request(app)
        .get(`/api/v1/whiteboard/rooms/${roomId}`)
        .set("Cookie", cookie);

      expect(response.status).toBe(401);

      expect(mocks.getWhiteboard).not.toHaveBeenCalled();
    });
  });

  describe("Retrieve Whiteboard", () => {
    it("should retrieve an authenticated user's room whiteboard", async () => {
      const cookie = await createAuthCookie();

      const response = await request(app)
        .get(`/api/v1/whiteboard/rooms/${roomId}`)
        .set("Cookie", cookie);

      expect(response.status).toBe(200);

      expect(response.body.success).toBe(true);

      expect(response.body.data.whiteboard.revision).toBe(0);

      expect(mocks.getWhiteboard).toHaveBeenCalledWith(userId, roomId);
    });

    it("should reject invalid room IDs", async () => {
      const cookie = await createAuthCookie();

      const response = await request(app)
        .get("/api/v1/whiteboard/rooms/invalid-room-id")
        .set("Cookie", cookie);

      expect(response.status).toBe(400);

      expect(mocks.getWhiteboard).not.toHaveBeenCalled();
    });

    it("should return an error when room access is denied", async () => {
      const cookie = await createAuthCookie();

      const { AppError } = await import("../../src/shared/errors/AppError.js");

      mocks.getWhiteboard.mockRejectedValue(
        new AppError(403, "You are not a member of this room.", "FORBIDDEN"),
      );

      const response = await request(app)
        .get(`/api/v1/whiteboard/rooms/${roomId}`)
        .set("Cookie", cookie);

      expect(response.status).toBe(403);

      expect(response.body.success).toBe(false);
    });
  });
});

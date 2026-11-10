import { beforeEach, describe, expect, it, vi } from "vitest";

import request from "supertest";

import app from "../../src/app.js";

import { createAccessToken } from "../../src/modules/auth/utils/token.utils.js";

import { createCsrfToken } from "../../src/modules/auth/utils/csrf.utils.js";

import {
  ACCESS_COOKIE,
  CSRF_COOKIE,
} from "../../src/modules/auth/utils/cookie.utils.js";

const mocks = vi.hoisted(() => ({
  sessionExists: vi.fn(),
  createRoom: vi.fn(),
  getMyRooms: vi.fn(),
  getRoomDetails: vi.fn(),
}));

vi.mock("../../src/modules/auth/models/session.model.js", () => ({
  SessionModel: {
    exists: mocks.sessionExists,
  },
}));

vi.mock("../../src/modules/rooms/services/room.service.js", () => ({
  createRoom: mocks.createRoom,
  getMyRooms: mocks.getMyRooms,
  explorePublicRooms: vi.fn(),
  getRoomDetails: mocks.getRoomDetails,
  updateRoom: vi.fn(),
  archiveRoom: vi.fn(),
}));

const userId = "64b000000000000000000001";
const sessionId = "64b000000000000000000002";
const roomId = "64b000000000000000000003";
const targetUserId = "64b000000000000000000004";

async function createAuthCookie() {
  const accessToken = await createAccessToken({
    userId,
    sessionId,
  });

  return `${ACCESS_COOKIE}=${accessToken}`;
}

async function createAuthenticatedSession() {
  const accessToken = await createAccessToken({
    userId,
    sessionId,
  });

  const csrfToken = createCsrfToken();

  return {
    csrfToken,
    cookie: [
      `${ACCESS_COOKIE}=${accessToken}`,
      `${CSRF_COOKIE}=${csrfToken}`,
    ].join("; "),
  };
}

type MutationMethod = "POST" | "PATCH" | "DELETE";

async function sendMutation(
  method: MutationMethod,
  path: string,
  cookie: string,
) {
  const testRequest =
    method === "POST"
      ? request(app).post(path)
      : method === "PATCH"
        ? request(app).patch(path)
        : request(app).delete(path);

  return testRequest.set("Cookie", cookie).send({});
}

describe("Study Room API Security", () => {
  beforeEach(() => {
    vi.resetAllMocks();

    mocks.sessionExists.mockResolvedValue({
      _id: sessionId,
    });

    mocks.getMyRooms.mockResolvedValue({
      rooms: [],
      pagination: {
        page: 1,
        limit: 12,
        total: 0,
        totalPages: 0,
      },
    });

    mocks.createRoom.mockResolvedValue({
      _id: roomId,
      name: "Mathematics Group",
      subject: "Mathematics",
    });
  });

  describe("Authentication", () => {
    it("should reject unauthenticated room requests", async () => {
      const response = await request(app).get("/api/v1/rooms");

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);

      expect(mocks.sessionExists).not.toHaveBeenCalled();
    });

    it("should reject invalid access tokens", async () => {
      const response = await request(app)
        .get("/api/v1/rooms")
        .set("Cookie", `${ACCESS_COOKIE}=invalid-token`);

      expect(response.status).toBe(401);

      expect(mocks.sessionExists).not.toHaveBeenCalled();
    });

    it("should allow requests with a valid authenticated session", async () => {
      const cookie = await createAuthCookie();

      const response = await request(app)
        .get("/api/v1/rooms")
        .set("Cookie", cookie);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);

      expect(mocks.sessionExists).toHaveBeenCalledTimes(1);
      expect(mocks.getMyRooms).toHaveBeenCalledTimes(1);
    });

    it("should reject revoked or inactive sessions", async () => {
      mocks.sessionExists.mockResolvedValue(null);

      const cookie = await createAuthCookie();

      const response = await request(app)
        .get("/api/v1/rooms")
        .set("Cookie", cookie);

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);

      expect(mocks.getMyRooms).not.toHaveBeenCalled();
    });
  });

  describe("CSRF Protection", () => {
    const mutationRoutes: {
      method: MutationMethod;
      path: string;
    }[] = [
      {
        method: "POST",
        path: "/api/v1/rooms",
      },
      {
        method: "POST",
        path: "/api/v1/rooms/join",
      },
      {
        method: "POST",
        path: `/api/v1/rooms/${roomId}/invitations`,
      },
      {
        method: "PATCH",
        path: `/api/v1/rooms/${roomId}`,
      },
      {
        method: "DELETE",
        path: `/api/v1/rooms/${roomId}`,
      },
      {
        method: "DELETE",
        path: `/api/v1/rooms/${roomId}/membership`,
      },
      {
        method: "DELETE",
        path: `/api/v1/rooms/${roomId}/members/${targetUserId}`,
      },
      {
        method: "PATCH",
        path: `/api/v1/rooms/${roomId}/members/${targetUserId}/role`,
      },
    ];

    it.each(mutationRoutes)(
      "should reject $method $path without CSRF protection",
      async ({ method, path }) => {
        const cookie = await createAuthCookie();

        const response = await sendMutation(method, path, cookie);

        expect(response.status).toBe(403);
        expect(response.body.success).toBe(false);
      },
    );

    it("should reject mismatched CSRF tokens", async () => {
      const session = await createAuthenticatedSession();

      const response = await request(app)
        .post("/api/v1/rooms")
        .set("Cookie", session.cookie)
        .set("x-csrf-token", createCsrfToken())
        .send({
          name: "Mathematics Group",
          subject: "Mathematics",
        });

      expect(response.status).toBe(403);

      expect(mocks.createRoom).not.toHaveBeenCalled();
    });
  });

  describe("Room Creation", () => {
    it("should create a room with valid authentication and CSRF protection", async () => {
      const session = await createAuthenticatedSession();

      const payload = {
        name: "Mathematics Group",
        description: "Collaborative learning.",
        subject: "Mathematics",
        visibility: "private",
      };

      const response = await request(app)
        .post("/api/v1/rooms")
        .set("Cookie", session.cookie)
        .set("x-csrf-token", session.csrfToken)
        .send(payload);

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);

      expect(mocks.createRoom).toHaveBeenCalledWith(userId, payload);
    });

    it("should reject unexpected room creation fields", async () => {
      const session = await createAuthenticatedSession();

      const response = await request(app)
        .post("/api/v1/rooms")
        .set("Cookie", session.cookie)
        .set("x-csrf-token", session.csrfToken)
        .send({
          name: "Mathematics Group",
          subject: "Mathematics",
          ownerId: "unauthorized-owner",
        });

      expect(response.status).toBe(400);

      expect(mocks.createRoom).not.toHaveBeenCalled();
    });
  });

  describe("Room Details", () => {
    it("should reject invalid room IDs", async () => {
      const cookie = await createAuthCookie();

      const response = await request(app)
        .get("/api/v1/rooms/invalid-room-id")
        .set("Cookie", cookie);

      expect(response.status).toBe(400);

      expect(mocks.getRoomDetails).not.toHaveBeenCalled();
    });
  });
});

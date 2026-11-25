import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  io as createClient,
  type Socket as ClientSocket,
} from "socket.io-client";

import { ACCESS_COOKIE } from "../../src/modules/auth/utils/cookie.utils.js";

import { createChatSocketServer } from "../../src/modules/chat/chat.socket.js";

import { registerWhiteboardSocketHandlers } from "../../src/modules/whiteboard/whiteboard.socket.js";

import {
  registerWhiteboardSocketServer,
  removeUserFromWhiteboardRoom,
  removeAllUsersFromWhiteboardRoom,
} from "../../src/modules/whiteboard/whiteboard.socket.manager.js";

// --------------------------------------------------
// Mock dependencies
// --------------------------------------------------

const mocks = vi.hoisted(() => ({
  verifyAccessToken: vi.fn(),
  sessionExists: vi.fn(),

  roomExists: vi.fn(),
  membershipExists: vi.fn(),

  userFindById: vi.fn(),
  messageCreate: vi.fn(),

  getWhiteboard: vi.fn(),
  applyWhiteboardOperation: vi.fn(),
}));

vi.mock("../../src/modules/auth/utils/token.utils.js", () => ({
  verifyAccessToken: mocks.verifyAccessToken,
}));

vi.mock("../../src/modules/auth/models/session.model.js", () => ({
  SessionModel: {
    exists: mocks.sessionExists,
  },
}));

vi.mock("../../src/modules/auth/models/user.model.js", () => ({
  UserModel: {
    findById: mocks.userFindById,
  },
}));

vi.mock("../../src/modules/rooms/models/studyRoom.model.js", () => ({
  StudyRoomModel: {
    exists: mocks.roomExists,
  },
}));

vi.mock("../../src/modules/rooms/models/roomMember.model.js", () => ({
  RoomMemberModel: {
    exists: mocks.membershipExists,
  },
}));

vi.mock("../../src/modules/chat/models/message.model.js", () => ({
  MessageModel: {
    create: mocks.messageCreate,
  },
}));

vi.mock("../../src/modules/whiteboard/services/whiteboard.service.js", () => ({
  getWhiteboard: mocks.getWhiteboard,
  applyWhiteboardOperation: mocks.applyWhiteboardOperation,
}));

// --------------------------------------------------
// Test constants
// --------------------------------------------------

const USER_ID = "64b000000000000000000001";
const SESSION_ID = "64b000000000000000000002";
const ROOM_ID = "64b000000000000000000003";

const OTHER_USER_ID = "64b000000000000000000004";
const OTHER_SESSION_ID = "64b000000000000000000005";

const ACCESS_TOKEN = "valid-access-token";
const OTHER_ACCESS_TOKEN = "other-access-token";

// --------------------------------------------------
// Types
// --------------------------------------------------

interface WhiteboardAck {
  success: boolean;
  message: string;
  code?: string;
  data?: {
    whiteboard?: unknown;
    revision?: number;
    userIds?: string[];
  };
}

interface WhiteboardBoard {
  roomId: string;
  elements: unknown[];
  revision: number;
  createdBy: string;
  updatedBy: string | null;
  updatedAt: Date;
}

// --------------------------------------------------
// Test server
// --------------------------------------------------

let httpServer: ReturnType<typeof createServer>;

let socketServer: ReturnType<typeof createChatSocketServer>;

let serverUrl: string;

let clients: ClientSocket[] = [];

// --------------------------------------------------
// Helpers
// --------------------------------------------------

function createBoard(revision = 0): WhiteboardBoard {
  return {
    roomId: ROOM_ID,
    elements: [],
    revision,
    createdBy: USER_ID,
    updatedBy: null,
    updatedAt: new Date(),
  };
}

function connectSocket(
  accessToken: string | null = ACCESS_TOKEN,
): Promise<ClientSocket> {
  return new Promise((resolve, reject) => {
    const client = createClient(serverUrl, {
      autoConnect: false,
      reconnection: false,
      transports: ["websocket"],
      timeout: 2000,

      ...(accessToken
        ? {
            extraHeaders: {
              Cookie: `${ACCESS_COOKIE}=${accessToken}`,
            },
          }
        : {}),
    });

    clients.push(client);

    client.once("connect", () => resolve(client));

    client.once("connect_error", reject);

    client.connect();
  });
}

function emitAck(
  socket: ClientSocket,
  event: string,
  payload: unknown,
): Promise<WhiteboardAck> {
  return new Promise((resolve) => {
    socket.emit(event, payload, resolve);
  });
}

async function joinWhiteboard(socket: ClientSocket): Promise<WhiteboardAck> {
  return emitAck(socket, "whiteboard:join", {
    roomId: ROOM_ID,
  });
}

// --------------------------------------------------
// Integration tests
// --------------------------------------------------

describe("StudySync Whiteboard Socket Integration", () => {
  beforeEach(async () => {
    vi.resetAllMocks();

    clients = [];

    // Authenticate both test users.
    mocks.verifyAccessToken.mockImplementation(async (token: string) => {
      if (token === OTHER_ACCESS_TOKEN) {
        return {
          userId: OTHER_USER_ID,
          sessionId: OTHER_SESSION_ID,
        };
      }

      return {
        userId: USER_ID,
        sessionId: SESSION_ID,
      };
    });

    mocks.sessionExists.mockResolvedValue({
      _id: SESSION_ID,
    });

    mocks.roomExists.mockResolvedValue({
      _id: ROOM_ID,
    });

    mocks.membershipExists.mockResolvedValue({
      _id: "test-membership",
    });

    mocks.userFindById.mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue({
          _id: USER_ID,
          name: "Test Student",
          avatarUrl: null,
        }),
      }),
    });

    mocks.getWhiteboard.mockResolvedValue(createBoard());

    mocks.applyWhiteboardOperation.mockResolvedValue(createBoard(1));

    mocks.messageCreate.mockResolvedValue({});

    // Create the shared Chat Socket.IO server.
    httpServer = createServer();

    socketServer = createChatSocketServer(httpServer);

    // Register Whiteboard on the same Socket.IO server.
    registerWhiteboardSocketServer(socketServer);

    registerWhiteboardSocketHandlers(socketServer);

    await new Promise<void>((resolve) => {
      httpServer.listen(0, "127.0.0.1", resolve);
    });

    const address = httpServer.address() as AddressInfo;

    serverUrl = `http://127.0.0.1:${address.port}`;
  });

  afterEach(async () => {
    clients.forEach((client) => client.disconnect());

    await new Promise<void>((resolve) => {
      socketServer.close(() => resolve());
    });
  });

  // ------------------------------------------------
  // Authentication
  // ------------------------------------------------

  describe("Authentication", () => {
    it("should reject unauthenticated connections", async () => {
      await expect(connectSocket(null)).rejects.toMatchObject({
        message: "Authentication required.",
      });

      expect(mocks.verifyAccessToken).not.toHaveBeenCalled();
    });

    it("should reject invalid access tokens", async () => {
      mocks.verifyAccessToken.mockRejectedValue(new Error("Invalid token"));

      await expect(connectSocket()).rejects.toMatchObject({
        message: "Invalid or expired socket authentication.",
      });
    });

    it("should allow authenticated connections", async () => {
      const socket = await connectSocket();

      expect(socket.connected).toBe(true);

      expect(mocks.verifyAccessToken).toHaveBeenCalledWith(ACCESS_TOKEN);

      expect(mocks.sessionExists).toHaveBeenCalled();
    });
  });

  // ------------------------------------------------
  // Whiteboard room authorization
  // ------------------------------------------------

  describe("Room Authorization", () => {
    it("should reject invalid room IDs", async () => {
      const socket = await connectSocket();

      const result = await emitAck(socket, "whiteboard:join", {
        roomId: "invalid-room-id",
      });

      expect(result.success).toBe(false);

      expect(result.code).toBe("INVALID_ROOM_ID");

      expect(mocks.getWhiteboard).not.toHaveBeenCalled();
    });

    it("should reject users without room membership", async () => {
      mocks.getWhiteboard.mockRejectedValue(
        new Error("You are not a member of this room."),
      );

      const socket = await connectSocket();

      const result = await joinWhiteboard(socket);

      expect(result.success).toBe(false);

      expect(result.code).toBe("WHITEBOARD_JOIN_FAILED");

      expect(result.message).toBe(
        "Unable to join Whiteboard. Check room access.",
      );
    });

    it("should allow authorized members to join Whiteboard", async () => {
      const socket = await connectSocket();

      const result = await joinWhiteboard(socket);

      expect(result.success).toBe(true);

      expect(result.message).toBe("Joined Whiteboard successfully.");

      expect(result.data?.whiteboard).toBeDefined();

      expect(result.data?.userIds).toContain(USER_ID);

      expect(mocks.getWhiteboard).toHaveBeenCalledWith(USER_ID, ROOM_ID);
    });
  });

  // ------------------------------------------------
  // Whiteboard operations
  // ------------------------------------------------

  describe("Drawing Operations", () => {
    const rectangleElement = {
      id: "rectangle-1",
      type: "rectangle",
      x: 10,
      y: 20,
      width: 100,
      height: 50,
    };

    it("should reject operations before joining Whiteboard", async () => {
      const socket = await connectSocket();

      const result = await emitAck(socket, "whiteboard:operation", {
        roomId: ROOM_ID,
        baseRevision: 0,
        operation: {
          type: "add",
          element: rectangleElement,
        },
      });

      expect(result.success).toBe(false);

      expect(result.code).toBe("WHITEBOARD_NOT_JOINED");

      expect(mocks.applyWhiteboardOperation).not.toHaveBeenCalled();
    });

    it("should reject invalid drawing operations", async () => {
      const socket = await connectSocket();

      await joinWhiteboard(socket);

      const result = await emitAck(socket, "whiteboard:operation", {
        roomId: ROOM_ID,
        baseRevision: 0,
        operation: {
          type: "unknown",
        },
      });

      expect(result.success).toBe(false);

      expect(result.code).toBe("INVALID_OPERATION");

      expect(mocks.applyWhiteboardOperation).not.toHaveBeenCalled();
    });

    it("should persist and broadcast authorized drawing operations", async () => {
      const firstSocket = await connectSocket();

      const secondSocket = await connectSocket();

      await joinWhiteboard(firstSocket);

      await joinWhiteboard(secondSocket);

      const broadcastPromise = new Promise<{
        roomId: string;
        actorId: string;
        operation: unknown;
        revision: number;
      }>((resolve) => {
        secondSocket.once("whiteboard:operation", resolve);
      });

      const operation = {
        type: "add",
        element: rectangleElement,
      };

      const [result, broadcast] = await Promise.all([
        emitAck(firstSocket, "whiteboard:operation", {
          roomId: ROOM_ID,
          baseRevision: 0,
          operation,
        }),

        broadcastPromise,
      ]);

      expect(result.success).toBe(true);

      expect(result.data?.revision).toBe(1);

      expect(broadcast.roomId).toBe(ROOM_ID);

      expect(broadcast.actorId).toBe(USER_ID);

      expect(broadcast.operation).toEqual(operation);

      expect(broadcast.revision).toBe(1);

      expect(mocks.applyWhiteboardOperation).toHaveBeenCalledWith(
        USER_ID,
        ROOM_ID,
        {
          baseRevision: 0,
          operation,
        },
      );
    });

    it("should synchronize clients after revision conflicts", async () => {
      const socket = await connectSocket();

      await joinWhiteboard(socket);

      const latestBoard = createBoard(3);

      mocks.getWhiteboard.mockResolvedValueOnce(latestBoard);

      const conflictError = Object.assign(
        new Error("Whiteboard has changed. Please synchronize and retry."),
        {
          code: "WHITEBOARD_REVISION_CONFLICT",
        },
      );

      mocks.applyWhiteboardOperation.mockRejectedValue(conflictError);

      const syncPromise = new Promise<{
        roomId: string;
        whiteboard: WhiteboardBoard;
      }>((resolve) => {
        socket.once("whiteboard:sync", resolve);
      });

      const [result, sync] = await Promise.all([
        emitAck(socket, "whiteboard:operation", {
          roomId: ROOM_ID,
          baseRevision: 0,
          operation: {
            type: "add",
            element: rectangleElement,
          },
        }),

        syncPromise,
      ]);

      expect(result.success).toBe(false);

      expect(result.code).toBe("WHITEBOARD_REVISION_CONFLICT");

      expect(result.data?.whiteboard).toMatchObject({
        roomId: ROOM_ID,
        revision: 3,
        elements: [],
        createdBy: USER_ID,
        updatedBy: null,
      });

      expect(sync.roomId).toBe(ROOM_ID);

      expect(sync.whiteboard.revision).toBe(3);
    });
  });

  // ------------------------------------------------
  // Live cursor synchronization
  // ------------------------------------------------

  describe("Cursor Synchronization", () => {
    it("should broadcast cursor positions to other participants", async () => {
      const firstSocket = await connectSocket();

      const secondSocket = await connectSocket();

      await joinWhiteboard(firstSocket);

      await joinWhiteboard(secondSocket);

      const cursorPromise = new Promise<{
        roomId: string;
        userId: string;
        x: number;
        y: number;
      }>((resolve) => {
        secondSocket.once("whiteboard:cursor", resolve);
      });

      firstSocket.emit("whiteboard:cursor", {
        roomId: ROOM_ID,
        x: 150,
        y: 250,
      });

      const cursor = await cursorPromise;

      expect(cursor).toEqual({
        roomId: ROOM_ID,
        userId: USER_ID,
        x: 150,
        y: 250,
      });

      // Cursor positions must never be persisted.
      expect(mocks.applyWhiteboardOperation).not.toHaveBeenCalled();
    });

    it("should ignore cursor updates from users who have not joined", async () => {
      const firstSocket = await connectSocket();

      const secondSocket = await connectSocket();

      await joinWhiteboard(secondSocket);

      const cursorReceived = vi.fn();

      secondSocket.on("whiteboard:cursor", cursorReceived);

      firstSocket.emit("whiteboard:cursor", {
        roomId: ROOM_ID,
        x: 100,
        y: 200,
      });

      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(cursorReceived).not.toHaveBeenCalled();
    });
  });

  // ------------------------------------------------
  // Participant presence
  // ------------------------------------------------

  describe("Participant Presence", () => {
    it("should broadcast participant presence on join and leave", async () => {
      const firstSocket = await connectSocket();

      const secondSocket = await connectSocket(OTHER_ACCESS_TOKEN);

      await joinWhiteboard(firstSocket);

      const joinPresence = new Promise<{
        roomId: string;
        userIds: string[];
      }>((resolve) => {
        firstSocket.once("whiteboard:presence", resolve);
      });

      await joinWhiteboard(secondSocket);

      const joined = await joinPresence;

      expect(joined.userIds).toContain(USER_ID);

      expect(joined.userIds).toContain(OTHER_USER_ID);

      const leavePresence = new Promise<{
        roomId: string;
        userIds: string[];
      }>((resolve) => {
        firstSocket.once("whiteboard:presence", resolve);
      });

      const leaveResult = await emitAck(secondSocket, "whiteboard:leave", {
        roomId: ROOM_ID,
      });

      const left = await leavePresence;

      expect(leaveResult.success).toBe(true);

      expect(left.userIds).toEqual([USER_ID]);

      expect(left.userIds).not.toContain(OTHER_USER_ID);
    });
  });

  // ------------------------------------------------
  // Session security
  // ------------------------------------------------

  describe("Active Session Revalidation", () => {
    it("should disconnect users whose sessions are revoked before joining", async () => {
      const socket = await connectSocket();

      mocks.sessionExists.mockResolvedValue(null);

      const disconnected = new Promise<void>((resolve) => {
        socket.once("disconnect", () => resolve());
      });

      const result = await joinWhiteboard(socket);

      expect(result.success).toBe(false);

      expect(result.code).toBe("SESSION_EXPIRED");

      await disconnected;

      expect(socket.connected).toBe(false);

      expect(mocks.getWhiteboard).not.toHaveBeenCalled();
    });

    it("should disconnect users whose sessions are revoked before editing", async () => {
      const socket = await connectSocket();

      await joinWhiteboard(socket);

      mocks.sessionExists.mockResolvedValue(null);

      const disconnected = new Promise<void>((resolve) => {
        socket.once("disconnect", () => resolve());
      });

      const result = await emitAck(socket, "whiteboard:operation", {
        roomId: ROOM_ID,
        baseRevision: 0,
        operation: {
          type: "clear",
        },
      });

      expect(result.success).toBe(false);

      expect(result.code).toBe("SESSION_EXPIRED");

      await disconnected;

      expect(socket.connected).toBe(false);

      expect(mocks.applyWhiteboardOperation).not.toHaveBeenCalled();
    });
  });

  // ------------------------------------------------
  // Access revocation
  // ------------------------------------------------

  describe("Access Revocation", () => {
    it("should immediately revoke access for removed members", async () => {
      const socket = await connectSocket();

      const joinResult = await joinWhiteboard(socket);

      expect(joinResult.success).toBe(true);

      const revokedPromise = new Promise<{
        roomId: string;
        reason: string;
        message: string;
      }>((resolve) => {
        socket.once("whiteboard:access-revoked", resolve);
      });

      await removeUserFromWhiteboardRoom(ROOM_ID, USER_ID);

      const revoked = await revokedPromise;

      expect(revoked).toEqual({
        roomId: ROOM_ID,
        reason: "membership_removed",
        message: "Your access to this Whiteboard has been revoked.",
      });

      // Socket remains connected but cannot edit the board.
      expect(socket.connected).toBe(true);

      const result = await emitAck(socket, "whiteboard:operation", {
        roomId: ROOM_ID,
        baseRevision: 0,
        operation: {
          type: "clear",
        },
      });

      expect(result.success).toBe(false);

      expect(result.code).toBe("WHITEBOARD_NOT_JOINED");

      expect(mocks.applyWhiteboardOperation).not.toHaveBeenCalled();
    });

    it("should revoke access for everyone when a room is archived", async () => {
      const firstSocket = await connectSocket();

      const secondSocket = await connectSocket(OTHER_ACCESS_TOKEN);

      await joinWhiteboard(firstSocket);

      await joinWhiteboard(secondSocket);

      const firstRevoked = new Promise<{
        reason: string;
      }>((resolve) => {
        firstSocket.once("whiteboard:access-revoked", resolve);
      });

      const secondRevoked = new Promise<{
        reason: string;
      }>((resolve) => {
        secondSocket.once("whiteboard:access-revoked", resolve);
      });

      const emptyPresence = new Promise<{
        userIds: string[];
      }>((resolve) => {
        firstSocket.once("whiteboard:presence", resolve);
      });

      await removeAllUsersFromWhiteboardRoom(ROOM_ID);

      const [first, second, presence] = await Promise.all([
        firstRevoked,
        secondRevoked,
        emptyPresence,
      ]);

      expect(first.reason).toBe("room_archived");

      expect(second.reason).toBe("room_archived");

      expect(presence.userIds).toEqual([]);

      // Connections remain active, but room access is revoked.
      expect(firstSocket.connected).toBe(true);

      expect(secondSocket.connected).toBe(true);
    });
  });
});

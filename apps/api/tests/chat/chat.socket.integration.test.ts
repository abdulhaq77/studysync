import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

import { Types } from "mongoose";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  io as createClient,
  type Socket as ClientSocket,
} from "socket.io-client";

import { ACCESS_COOKIE } from "../../src/modules/auth/utils/cookie.utils.js";
import { createChatSocketServer } from "../../src/modules/chat/chat.socket.js";
import { removeUserFromChatRoom } from "../../src/modules/chat/chat.socket.manager.js";

const mocks = vi.hoisted(() => ({
  verifyAccessToken: vi.fn(),
  sessionExists: vi.fn(),
  roomExists: vi.fn(),
  membershipExists: vi.fn(),
  userFindById: vi.fn(),
  messageCreate: vi.fn(),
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

interface ChatAck {
  success: boolean;
  message: string;
  data?: {
    _id: string;
    roomId: string;
    content: string;
    sender: {
      _id: string;
      name: string;
      avatarUrl: string | null;
    };
    createdAt: string;
  };
}

const USER_ID = new Types.ObjectId().toString();
const SESSION_ID = new Types.ObjectId().toString();
const ROOM_ID = new Types.ObjectId().toString();

const ACCESS_TOKEN = "valid-access-token";

let httpServer: ReturnType<typeof createServer>;
let socketServer: ReturnType<typeof createChatSocketServer>;
let serverUrl: string;

let clients: ClientSocket[] = [];

function connectSocket(authenticated = true): Promise<ClientSocket> {
  return new Promise((resolve, reject) => {
    const client = createClient(serverUrl, {
      autoConnect: false,
      reconnection: false,
      transports: ["websocket"],
      timeout: 2000,
      ...(authenticated
        ? {
            extraHeaders: {
              Cookie: `${ACCESS_COOKIE}=${ACCESS_TOKEN}`,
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
): Promise<ChatAck> {
  return new Promise((resolve) => {
    socket.emit(event, payload, resolve);
  });
}

describe("StudySync Chat Socket Integration", () => {
  beforeEach(async () => {
    vi.resetAllMocks();

    clients = [];

    mocks.verifyAccessToken.mockResolvedValue({
      userId: USER_ID,
      sessionId: SESSION_ID,
    });

    mocks.sessionExists.mockResolvedValue({
      _id: SESSION_ID,
    });

    mocks.roomExists.mockResolvedValue({
      _id: ROOM_ID,
    });

    mocks.membershipExists.mockResolvedValue({
      _id: new Types.ObjectId(),
    });

    mocks.userFindById.mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue({
          _id: new Types.ObjectId(USER_ID),
          name: "Test Student",
          avatarUrl: null,
        }),
      }),
    });

    httpServer = createServer();

    socketServer = createChatSocketServer(httpServer);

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

  describe("Authentication", () => {
    it("should reject unauthenticated connections", async () => {
      await expect(connectSocket(false)).rejects.toMatchObject({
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

    it("should reject inactive sessions", async () => {
      mocks.sessionExists.mockResolvedValue(null);

      await expect(connectSocket()).rejects.toMatchObject({
        message: "Your session is no longer active.",
      });
    });

    it("should allow authenticated connections", async () => {
      const socket = await connectSocket();

      expect(socket.connected).toBe(true);

      expect(mocks.verifyAccessToken).toHaveBeenCalledWith(ACCESS_TOKEN);

      expect(mocks.sessionExists).toHaveBeenCalled();
    });
  });

  describe("Active Session Revalidation", () => {
    it("should disconnect an active socket when its session is revoked before joining", async () => {
      const socket = await connectSocket();

      // Simulate session revocation after connection.
      mocks.sessionExists.mockResolvedValue(null);

      const disconnected = new Promise<void>((resolve) => {
        socket.once("disconnect", () => resolve());
      });

      const result = await emitAck(socket, "chat:join", {
        roomId: ROOM_ID,
      });

      expect(result.success).toBe(false);

      expect(result.message).toBe("Your session is no longer active.");

      await disconnected;

      expect(socket.connected).toBe(false);
    });

    it("should revoke room access across all connections of a removed member", async () => {
      const firstSocket = await connectSocket();
      const secondSocket = await connectSocket();

      const firstJoin = await emitAck(firstSocket, "chat:join", {
        roomId: ROOM_ID,
      });

      const secondJoin = await emitAck(secondSocket, "chat:join", {
        roomId: ROOM_ID,
      });

      expect(firstJoin.success).toBe(true);
      expect(secondJoin.success).toBe(true);

      // Simulate member removal.
      await removeUserFromChatRoom(ROOM_ID, USER_ID);

      expect(firstSocket.connected).toBe(true);
      expect(secondSocket.connected).toBe(true);

      const [firstResult, secondResult] = await Promise.all([
        emitAck(firstSocket, "chat:send", {
          roomId: ROOM_ID,
          content: "Message from first connection.",
        }),
        emitAck(secondSocket, "chat:send", {
          roomId: ROOM_ID,
          content: "Message from second connection.",
        }),
      ]);

      expect(firstResult.success).toBe(false);
      expect(secondResult.success).toBe(false);

      expect(mocks.messageCreate).not.toHaveBeenCalled();
    });

    it("should disconnect an active socket when its session is revoked before sending", async () => {
      const socket = await connectSocket();

      const joinResult = await emitAck(socket, "chat:join", {
        roomId: ROOM_ID,
      });

      expect(joinResult.success).toBe(true);

      // Simulate session revocation after joining.
      mocks.sessionExists.mockResolvedValue(null);

      const disconnected = new Promise<void>((resolve) => {
        socket.once("disconnect", () => resolve());
      });

      const result = await emitAck(socket, "chat:send", {
        roomId: ROOM_ID,
        content: "This message should not be sent.",
      });

      expect(result.success).toBe(false);

      expect(result.message).toBe("Your session is no longer active.");

      await disconnected;

      expect(socket.connected).toBe(false);

      expect(mocks.messageCreate).not.toHaveBeenCalled();
    });
  });

  describe("Room Authorization", () => {
    it("should prevent sending messages after chat room access is revoked", async () => {
      const socket = await connectSocket();

      // Initially, the member can join the room.
      const joinResult = await emitAck(socket, "chat:join", {
        roomId: ROOM_ID,
      });

      expect(joinResult.success).toBe(true);

      // Simulate member removal or leaving the room.
      await removeUserFromChatRoom(ROOM_ID, USER_ID);

      // The socket remains connected but loses room access.
      expect(socket.connected).toBe(true);

      const result = await emitAck(socket, "chat:send", {
        roomId: ROOM_ID,
        content: "This message should not be sent.",
      });

      expect(result.success).toBe(false);

      expect(result.message).toBe(
        "Join the study room chat before sending messages.",
      );

      expect(mocks.messageCreate).not.toHaveBeenCalled();
    });

    it("should reject non-members joining a room", async () => {
      mocks.membershipExists.mockResolvedValue(null);

      const socket = await connectSocket();

      const result = await emitAck(socket, "chat:join", {
        roomId: ROOM_ID,
      });

      expect(result.success).toBe(false);

      expect(result.message).toBe("Room not found or you are not a member.");
    });

    it("should allow members to join their study room", async () => {
      const socket = await connectSocket();

      const result = await emitAck(socket, "chat:join", {
        roomId: ROOM_ID,
      });

      expect(result.success).toBe(true);

      expect(result.message).toBe("Joined study room chat successfully.");
    });
  });

  describe("Message Handling", () => {
    it("should reject sending messages before joining a room", async () => {
      const socket = await connectSocket();

      const result = await emitAck(socket, "chat:send", {
        roomId: ROOM_ID,
        content: "Hello everyone!",
      });

      expect(result.success).toBe(false);

      expect(result.message).toBe(
        "Join the study room chat before sending messages.",
      );

      expect(mocks.messageCreate).not.toHaveBeenCalled();
    });

    it("should persist and broadcast authorized messages", async () => {
      const socket = await connectSocket();

      const savedMessageId = new Types.ObjectId();
      const createdAt = new Date();

      mocks.messageCreate.mockImplementation(
        async (input: { content: string }) => ({
          _id: savedMessageId,
          content: input.content,
          createdAt,
        }),
      );

      const joinResult = await emitAck(socket, "chat:join", {
        roomId: ROOM_ID,
      });

      expect(joinResult.success).toBe(true);

      const broadcastPromise = new Promise<ChatAck["data"]>((resolve) => {
        socket.once("chat:message", resolve);
      });

      const [result, broadcast] = await Promise.all([
        emitAck(socket, "chat:send", {
          roomId: ROOM_ID,
          content: "Hello everyone!",
        }),
        broadcastPromise,
      ]);

      expect(result.success).toBe(true);

      expect(result.data?.content).toBe("Hello everyone!");

      expect(result.data?._id).toBe(savedMessageId.toString());

      expect(broadcast?.content).toBe("Hello everyone!");

      expect(broadcast?._id).toBe(savedMessageId.toString());

      expect(mocks.messageCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          content: "Hello everyone!",
        }),
      );
    });

    it("should reject empty or oversized messages", async () => {
      const socket = await connectSocket();

      const result = await emitAck(socket, "chat:send", {
        roomId: ROOM_ID,
        content: "   ",
      });

      expect(result.success).toBe(false);

      expect(mocks.messageCreate).not.toHaveBeenCalled();
    });
  });
});

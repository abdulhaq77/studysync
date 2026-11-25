import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";

import { getRoomMessages } from "../../src/modules/chat/services/message.service.js";

const mocks = vi.hoisted(() => ({
  studyRoomExists: vi.fn(),
  roomMemberExists: vi.fn(),
  messageFind: vi.fn(),
  messageFindOne: vi.fn(),
  userFind: vi.fn(),
}));

vi.mock("../../src/modules/rooms/models/studyRoom.model.js", () => ({
  StudyRoomModel: {
    exists: mocks.studyRoomExists,
  },
}));

vi.mock("../../src/modules/rooms/models/roomMember.model.js", () => ({
  RoomMemberModel: {
    exists: mocks.roomMemberExists,
  },
}));

vi.mock("../../src/modules/chat/models/message.model.js", () => ({
  MessageModel: {
    find: mocks.messageFind,
    findOne: mocks.messageFindOne,
  },
}));

vi.mock("../../src/modules/auth/models/user.model.js", () => ({
  UserModel: {
    find: mocks.userFind,
  },
}));

function mockCursorQuery(value: unknown) {
  const lean = vi.fn().mockResolvedValue(value);

  const select = vi.fn().mockReturnValue({
    lean,
  });

  return { select, lean };
}

function mockMessageQuery(value: unknown) {
  const lean = vi.fn().mockResolvedValue(value);

  const limit = vi.fn().mockReturnValue({
    lean,
  });

  const sort = vi.fn().mockReturnValue({
    limit,
  });

  return { sort, limit, lean };
}

function mockUserQuery(value: unknown) {
  const lean = vi.fn().mockResolvedValue(value);

  const select = vi.fn().mockReturnValue({
    lean,
  });

  return { select, lean };
}

describe("Chat Message Service", () => {
  const userId = new Types.ObjectId().toString();
  const roomId = new Types.ObjectId().toString();

  beforeEach(() => {
    vi.resetAllMocks();

    mocks.studyRoomExists.mockResolvedValue({
      _id: roomId,
    });

    mocks.roomMemberExists.mockResolvedValue({
      _id: new Types.ObjectId(),
    });
  });

  describe("getRoomMessages", () => {
    it("should reject users who are not room members", async () => {
      mocks.roomMemberExists.mockResolvedValue(null);

      await expect(
        getRoomMessages(userId, roomId, { limit: 30 }),
      ).rejects.toThrow("Study room not found.");

      expect(mocks.messageFind).not.toHaveBeenCalled();
    });

    it("should reject requests for non-existent rooms", async () => {
      mocks.studyRoomExists.mockResolvedValue(null);

      await expect(
        getRoomMessages(userId, roomId, { limit: 30 }),
      ).rejects.toThrow("Study room not found.");

      expect(mocks.messageFind).not.toHaveBeenCalled();
    });

    it("should return messages in chronological order", async () => {
      const senderId = new Types.ObjectId();
      const olderMessageId = new Types.ObjectId();
      const newerMessageId = new Types.ObjectId();

      const olderDate = new Date("2026-11-10T10:00:00Z");
      const newerDate = new Date("2026-11-10T10:05:00Z");

      const messages = [
        {
          _id: newerMessageId,
          roomId: new Types.ObjectId(roomId),
          senderId,
          content: "Newer message",
          createdAt: newerDate,
        },
        {
          _id: olderMessageId,
          roomId: new Types.ObjectId(roomId),
          senderId,
          content: "Older message",
          createdAt: olderDate,
        },
      ];

      mocks.messageFind.mockReturnValue(mockMessageQuery(messages));

      mocks.userFind.mockReturnValue(
        mockUserQuery([
          {
            _id: senderId,
            name: "Test Student",
            avatarUrl: null,
          },
        ]),
      );

      const result = await getRoomMessages(userId, roomId, { limit: 30 });

      expect(result.messages).toHaveLength(2);

      expect(result.messages.map((message) => message.content)).toEqual([
        "Older message",
        "Newer message",
      ]);

      expect(result.messages[0]?.sender.name).toBe("Test Student");

      expect(result.pagination.hasMore).toBe(false);
      expect(result.pagination.nextCursor).toBeNull();
    });

    it("should support cursor-based pagination", async () => {
      const cursorId = new Types.ObjectId();
      const cursorDate = new Date("2026-11-10T10:00:00Z");

      mocks.messageFindOne.mockReturnValue(
        mockCursorQuery({
          _id: cursorId,
          createdAt: cursorDate,
        }),
      );

      mocks.messageFind.mockReturnValue(mockMessageQuery([]));

      mocks.userFind.mockReturnValue(mockUserQuery([]));

      await getRoomMessages(userId, roomId, {
        limit: 20,
        before: cursorId.toString(),
      });

      expect(mocks.messageFindOne).toHaveBeenCalledWith({
        _id: cursorId,
        roomId: new Types.ObjectId(roomId),
      });

      expect(mocks.messageFind).toHaveBeenCalledWith(
        expect.objectContaining({
          roomId: new Types.ObjectId(roomId),
          $or: [
            {
              createdAt: {
                $lt: cursorDate,
              },
            },
            {
              createdAt: cursorDate,
              _id: {
                $lt: cursorId,
              },
            },
          ],
        }),
      );
    });

    it("should reject invalid pagination cursors", async () => {
      mocks.messageFindOne.mockReturnValue(mockCursorQuery(null));

      await expect(
        getRoomMessages(userId, roomId, {
          limit: 20,
          before: new Types.ObjectId().toString(),
        }),
      ).rejects.toThrow("Invalid message pagination cursor.");

      expect(mocks.messageFind).not.toHaveBeenCalled();
    });

    it("should return the next cursor when more messages exist", async () => {
      const senderId = new Types.ObjectId();

      const newestId = new Types.ObjectId();
      const middleId = new Types.ObjectId();
      const oldestId = new Types.ObjectId();

      const messages = [
        {
          _id: newestId,
          roomId: new Types.ObjectId(roomId),
          senderId,
          content: "Newest",
          createdAt: new Date("2026-11-10T10:10:00Z"),
        },
        {
          _id: middleId,
          roomId: new Types.ObjectId(roomId),
          senderId,
          content: "Middle",
          createdAt: new Date("2026-11-10T10:05:00Z"),
        },
        {
          _id: oldestId,
          roomId: new Types.ObjectId(roomId),
          senderId,
          content: "Oldest",
          createdAt: new Date("2026-11-10T10:00:00Z"),
        },
      ];

      mocks.messageFind.mockReturnValue(mockMessageQuery(messages));

      mocks.userFind.mockReturnValue(
        mockUserQuery([
          {
            _id: senderId,
            name: "Test Student",
            avatarUrl: null,
          },
        ]),
      );

      const result = await getRoomMessages(userId, roomId, { limit: 2 });

      expect(result.messages).toHaveLength(2);

      expect(result.messages.map((message) => message.content)).toEqual([
        "Middle",
        "Newest",
      ]);

      expect(result.pagination.hasMore).toBe(true);

      expect(result.pagination.nextCursor).toBe(middleId.toString());

      const queryChain = mocks.messageFind.mock.results[0]?.value;

      expect(queryChain.limit).toHaveBeenCalledWith(3);
    });
  });
});

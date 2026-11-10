import { beforeEach, describe, expect, it, vi } from "vitest";

import { Types } from "mongoose";

import {
  createRoom,
  getRoomDetails,
} from "../../src/modules/rooms/services/room.service.js";

import type { CreateRoomInput } from "../../src/modules/rooms/schemas/room.schema.js";

// Mock database operations.
const mocks = vi.hoisted(() => ({
  studyRoomCreate: vi.fn(),
  studyRoomDeleteOne: vi.fn(),
  studyRoomFindOne: vi.fn(),

  roomMemberCreate: vi.fn(),
  roomMemberFindOne: vi.fn(),
  roomMemberCountDocuments: vi.fn(),
}));

vi.mock("../../src/modules/rooms/models/studyRoom.model.js", () => ({
  StudyRoomModel: {
    create: mocks.studyRoomCreate,
    deleteOne: mocks.studyRoomDeleteOne,
    findOne: mocks.studyRoomFindOne,
  },
}));

vi.mock("../../src/modules/rooms/models/roomMember.model.js", () => ({
  RoomMemberModel: {
    create: mocks.roomMemberCreate,
    findOne: mocks.roomMemberFindOne,
    countDocuments: mocks.roomMemberCountDocuments,
  },
}));

// Create reusable mocked query chains.
function mockRoomQuery(value: unknown) {
  return {
    lean: vi.fn().mockResolvedValue(value),
  };
}

function mockMembershipQuery(value: unknown) {
  const lean = vi.fn().mockResolvedValue(value);

  const select = vi.fn().mockReturnValue({
    lean,
  });

  return {
    select,
    lean,
  };
}

describe("Study Room Service", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  describe("createRoom", () => {
    const ownerId = new Types.ObjectId().toString();

    const input: CreateRoomInput = {
      name: "Mathematics Group",
      description: "Collaborative mathematics learning.",
      subject: "Mathematics",
      visibility: "private",
    };

    it("should create a room and assign its owner", async () => {
      const roomId = new Types.ObjectId();

      const roomDocument = {
        _id: roomId,
        name: input.name,
        toObject: () => ({
          _id: roomId,
          name: input.name,
        }),
      };

      mocks.studyRoomCreate.mockResolvedValue(roomDocument);
      mocks.roomMemberCreate.mockResolvedValue({});

      const result = await createRoom(ownerId, input);

      expect(mocks.studyRoomCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          name: input.name,
          subject: input.subject,
          visibility: "private",
        }),
      );

      expect(mocks.roomMemberCreate).toHaveBeenCalledTimes(1);

      const membershipPayload = mocks.roomMemberCreate.mock.calls[0]?.[0] as {
        roomId: Types.ObjectId;
        userId: Types.ObjectId;
        role: string;
      };

      expect(membershipPayload.roomId).toBe(roomId);
      expect(membershipPayload.userId.toString()).toBe(ownerId);
      expect(membershipPayload.role).toBe("owner");

      expect(result.role).toBe("owner");
    });

    it("should remove the room if owner membership creation fails", async () => {
      const roomId = new Types.ObjectId();

      const roomDocument = {
        _id: roomId,
        toObject: () => ({ _id: roomId }),
      };

      mocks.studyRoomCreate.mockResolvedValue(roomDocument);

      mocks.roomMemberCreate.mockRejectedValue(
        new Error("Membership creation failed"),
      );

      mocks.studyRoomDeleteOne.mockResolvedValue({
        deletedCount: 1,
      });

      await expect(createRoom(ownerId, input)).rejects.toThrow(
        "Membership creation failed",
      );

      expect(mocks.studyRoomDeleteOne).toHaveBeenCalledWith({
        _id: roomId,
      });
    });
  });

  describe("getRoomDetails", () => {
    const userId = new Types.ObjectId().toString();

    it("should reject non-members accessing private rooms", async () => {
      const roomId = new Types.ObjectId().toString();

      const room = {
        _id: new Types.ObjectId(roomId),
        ownerId: new Types.ObjectId(),
        visibility: "private",
      };

      mocks.studyRoomFindOne.mockReturnValue(mockRoomQuery(room));

      mocks.roomMemberFindOne.mockReturnValue(mockMembershipQuery(null));

      await expect(getRoomDetails(userId, roomId)).rejects.toThrow(
        "Study room not found.",
      );

      expect(mocks.roomMemberCountDocuments).not.toHaveBeenCalled();
    });

    it("should allow non-members to view public rooms", async () => {
      const roomId = new Types.ObjectId().toString();

      const room = {
        _id: new Types.ObjectId(roomId),
        ownerId: new Types.ObjectId(),
        visibility: "public",
      };

      mocks.studyRoomFindOne.mockReturnValue(mockRoomQuery(room));

      mocks.roomMemberFindOne.mockReturnValue(mockMembershipQuery(null));

      mocks.roomMemberCountDocuments.mockResolvedValue(4);

      const result = await getRoomDetails(userId, roomId);

      expect(result.isMember).toBe(false);
      expect(result.role).toBeNull();
      expect(result.memberCount).toBe(4);
    });

    it("should return the role and membership details for members", async () => {
      const roomId = new Types.ObjectId().toString();

      const room = {
        _id: new Types.ObjectId(roomId),
        ownerId: new Types.ObjectId(userId),
        visibility: "private",
      };

      const membership = {
        role: "owner",
        joinedAt: new Date(),
      };

      mocks.studyRoomFindOne.mockReturnValue(mockRoomQuery(room));

      mocks.roomMemberFindOne.mockReturnValue(mockMembershipQuery(membership));

      mocks.roomMemberCountDocuments.mockResolvedValue(2);

      const result = await getRoomDetails(userId, roomId);

      expect(result.isMember).toBe(true);
      expect(result.role).toBe("owner");
      expect(result.memberCount).toBe(2);
    });
  });
});

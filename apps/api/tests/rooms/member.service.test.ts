import { beforeEach, describe, expect, it, vi } from "vitest";

import { Types } from "mongoose";

import {
  getRoomMembers,
  removeRoomMember,
  updateRoomMemberRole,
  leaveRoom,
} from "../../src/modules/rooms/services/member.service.js";

const mocks = vi.hoisted(() => ({
  studyRoomFindOne: vi.fn(),

  roomMemberFindOne: vi.fn(),
  roomMemberFind: vi.fn(),
  roomMemberDeleteOne: vi.fn(),
  roomMemberFindOneAndUpdate: vi.fn(),

  userFind: vi.fn(),
}));

vi.mock("../../src/modules/rooms/models/studyRoom.model.js", () => ({
  StudyRoomModel: {
    findOne: mocks.studyRoomFindOne,
  },
}));

vi.mock("../../src/modules/rooms/models/roomMember.model.js", () => ({
  RoomMemberModel: {
    findOne: mocks.roomMemberFindOne,
    find: mocks.roomMemberFind,
    deleteOne: mocks.roomMemberDeleteOne,
    findOneAndUpdate: mocks.roomMemberFindOneAndUpdate,
  },
}));

vi.mock("../../src/modules/auth/models/user.model.js", () => ({
  UserModel: {
    find: mocks.userFind,
  },
}));

function mockSelectLean(value: unknown) {
  const lean = vi.fn().mockResolvedValue(value);

  const select = vi.fn().mockReturnValue({
    lean,
  });

  return {
    select,
    lean,
  };
}

function mockRoom(roomId: Types.ObjectId, ownerId: string) {
  mocks.studyRoomFindOne.mockReturnValue(
    mockSelectLean({
      _id: roomId,
      ownerId: new Types.ObjectId(ownerId),
    }),
  );
}

describe("Room Member Service", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  describe("getRoomMembers", () => {
    it("should return member profiles and roles", async () => {
      const roomId = new Types.ObjectId();
      const ownerId = new Types.ObjectId().toString();
      const memberId = new Types.ObjectId();

      mockRoom(roomId, ownerId);

      mocks.roomMemberFindOne.mockReturnValue(
        mockSelectLean({ role: "owner" }),
      );

      const joinedAt = new Date();

      const memberships = [
        {
          userId: new Types.ObjectId(ownerId),
          role: "owner",
          joinedAt,
        },
        {
          userId: memberId,
          role: "member",
          joinedAt,
        },
      ];

      const sort = vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue(memberships),
      });

      mocks.roomMemberFind.mockReturnValue({ sort });

      const users = [
        {
          _id: new Types.ObjectId(ownerId),
          name: "Room Owner",
          avatarUrl: null,
          bio: "Group leader",
        },
        {
          _id: memberId,
          name: "Student",
          avatarUrl: null,
          bio: "Learning mathematics",
          email: "student@example.com",
        },
      ];

      const userLean = vi.fn().mockResolvedValue(users);

      mocks.userFind.mockReturnValue({
        select: vi.fn().mockReturnValue({
          lean: userLean,
        }),
      });

      const result = await getRoomMembers(ownerId, roomId.toString());

      expect(result.total).toBe(2);

      expect(result.members[0]?.role).toBe("owner");

      expect(result.members[1]?.role).toBe("member");

      expect(result.members[1]?.user).toEqual({
        id: memberId.toString(),
        name: "Student",
        avatarUrl: null,
        bio: "Learning mathematics",
      });

      // Email must never be exposed.
      expect(result.members[1]?.user).not.toHaveProperty("email");
    });

    it("should reject users who are not room members", async () => {
      const roomId = new Types.ObjectId();
      const ownerId = new Types.ObjectId().toString();

      mockRoom(roomId, ownerId);

      mocks.roomMemberFindOne.mockReturnValue(mockSelectLean(null));

      await expect(
        getRoomMembers(new Types.ObjectId().toString(), roomId.toString()),
      ).rejects.toThrow("You are not a member of this room.");

      expect(mocks.roomMemberFind).not.toHaveBeenCalled();
    });
  });

  describe("removeRoomMember", () => {
    it("should allow the owner to remove an ordinary member", async () => {
      const roomId = new Types.ObjectId();
      const ownerId = new Types.ObjectId().toString();
      const targetId = new Types.ObjectId().toString();

      mockRoom(roomId, ownerId);

      mocks.roomMemberFindOne
        .mockReturnValueOnce(mockSelectLean({ role: "owner" }))
        .mockReturnValueOnce(mockSelectLean({ role: "member" }));

      mocks.roomMemberDeleteOne.mockResolvedValue({
        deletedCount: 1,
      });

      const result = await removeRoomMember(
        ownerId,
        roomId.toString(),
        targetId,
      );

      expect(result.removed).toBe(true);
      expect(result.userId).toBe(targetId);

      expect(mocks.roomMemberDeleteOne).toHaveBeenCalledWith({
        roomId,
        userId: new Types.ObjectId(targetId),
        role: {
          $in: ["member", "moderator"],
        },
      });
    });

    it("should prevent moderators from removing other moderators", async () => {
      const roomId = new Types.ObjectId();
      const ownerId = new Types.ObjectId().toString();
      const moderatorId = new Types.ObjectId().toString();
      const targetId = new Types.ObjectId().toString();

      mockRoom(roomId, ownerId);

      mocks.roomMemberFindOne
        .mockReturnValueOnce(mockSelectLean({ role: "moderator" }))
        .mockReturnValueOnce(mockSelectLean({ role: "moderator" }));

      await expect(
        removeRoomMember(moderatorId, roomId.toString(), targetId),
      ).rejects.toThrow("Moderators can only remove ordinary members.");

      expect(mocks.roomMemberDeleteOne).not.toHaveBeenCalled();
    });

    it("should prevent ordinary members from removing others", async () => {
      const roomId = new Types.ObjectId();
      const ownerId = new Types.ObjectId().toString();
      const memberId = new Types.ObjectId().toString();

      mockRoom(roomId, ownerId);

      mocks.roomMemberFindOne.mockReturnValue(
        mockSelectLean({ role: "member" }),
      );

      await expect(
        removeRoomMember(
          memberId,
          roomId.toString(),
          new Types.ObjectId().toString(),
        ),
      ).rejects.toThrow("You cannot remove room members.");

      expect(mocks.roomMemberDeleteOne).not.toHaveBeenCalled();
    });
  });

  describe("updateRoomMemberRole", () => {
    it("should allow the owner to promote a member", async () => {
      const roomId = new Types.ObjectId();
      const ownerId = new Types.ObjectId().toString();
      const targetId = new Types.ObjectId().toString();

      mockRoom(roomId, ownerId);

      mocks.roomMemberFindOne.mockReturnValue(
        mockSelectLean({ role: "owner" }),
      );

      mocks.roomMemberFindOneAndUpdate.mockReturnValue({
        lean: vi.fn().mockResolvedValue({
          role: "moderator",
        }),
      });

      const result = await updateRoomMemberRole(
        ownerId,
        roomId.toString(),
        targetId,
        { role: "moderator" },
      );

      expect(result.role).toBe("moderator");

      expect(mocks.roomMemberFindOneAndUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          roomId,
          userId: new Types.ObjectId(targetId),
          role: {
            $in: ["member", "moderator"],
          },
        }),
        {
          $set: {
            role: "moderator",
          },
        },
        expect.objectContaining({
          new: true,
          runValidators: true,
        }),
      );
    });

    it("should prevent moderators from changing member roles", async () => {
      const roomId = new Types.ObjectId();
      const ownerId = new Types.ObjectId().toString();
      const moderatorId = new Types.ObjectId().toString();

      mockRoom(roomId, ownerId);

      mocks.roomMemberFindOne.mockReturnValue(
        mockSelectLean({ role: "moderator" }),
      );

      await expect(
        updateRoomMemberRole(
          moderatorId,
          roomId.toString(),
          new Types.ObjectId().toString(),
          { role: "member" },
        ),
      ).rejects.toThrow("Only the room owner can manage member roles.");

      expect(mocks.roomMemberFindOneAndUpdate).not.toHaveBeenCalled();
    });

    it("should protect the owner's role from modification", async () => {
      const roomId = new Types.ObjectId();
      const ownerId = new Types.ObjectId().toString();

      mockRoom(roomId, ownerId);

      mocks.roomMemberFindOne.mockReturnValue(
        mockSelectLean({ role: "owner" }),
      );

      await expect(
        updateRoomMemberRole(ownerId, roomId.toString(), ownerId, {
          role: "member",
        }),
      ).rejects.toThrow("The room owner's role cannot be changed.");

      expect(mocks.roomMemberFindOneAndUpdate).not.toHaveBeenCalled();
    });
  });

  describe("leaveRoom", () => {
    it("should prevent the owner from leaving their room", async () => {
      const roomId = new Types.ObjectId();
      const ownerId = new Types.ObjectId().toString();

      mockRoom(roomId, ownerId);

      await expect(leaveRoom(ownerId, roomId.toString())).rejects.toThrow(
        "Room owners cannot leave their own rooms.",
      );

      expect(mocks.roomMemberDeleteOne).not.toHaveBeenCalled();
    });

    it("should allow ordinary members to leave a room", async () => {
      const roomId = new Types.ObjectId();
      const ownerId = new Types.ObjectId().toString();
      const memberId = new Types.ObjectId().toString();

      mockRoom(roomId, ownerId);

      mocks.roomMemberFindOne.mockReturnValue(
        mockSelectLean({ role: "member" }),
      );

      mocks.roomMemberDeleteOne.mockResolvedValue({
        deletedCount: 1,
      });

      const result = await leaveRoom(memberId, roomId.toString());

      expect(result.left).toBe(true);

      expect(result.roomId).toBe(roomId.toString());

      expect(mocks.roomMemberDeleteOne).toHaveBeenCalledWith({
        roomId,
        userId: new Types.ObjectId(memberId),
        role: {
          $in: ["member", "moderator"],
        },
      });
    });
  });
});

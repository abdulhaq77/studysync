import { beforeEach, describe, expect, it, vi } from "vitest";

import { Types } from "mongoose";

import {
  createRoomInvitation,
  joinRoomByInvitation,
} from "../../src/modules/rooms/services/invitation.service.js";

import {
  hashInvitationCode,
  generateInvitationCode,
} from "../../src/modules/rooms/utils/invitation.utils.js";

const mocks = vi.hoisted(() => ({
  studyRoomFindOne: vi.fn(),
  studyRoomUpdateOne: vi.fn(),
  roomMemberFindOne: vi.fn(),
  roomMemberCreate: vi.fn(),
}));

vi.mock("../../src/modules/rooms/models/studyRoom.model.js", () => ({
  StudyRoomModel: {
    findOne: mocks.studyRoomFindOne,
    updateOne: mocks.studyRoomUpdateOne,
  },
}));

vi.mock("../../src/modules/rooms/models/roomMember.model.js", () => ({
  RoomMemberModel: {
    findOne: mocks.roomMemberFindOne,
    create: mocks.roomMemberCreate,
  },
}));

function mockQuery(value: unknown) {
  const lean = vi.fn().mockResolvedValue(value);

  const select = vi.fn().mockReturnValue({
    lean,
  });

  return {
    select,
    lean,
  };
}

describe("Room Invitation Service", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  describe("createRoomInvitation", () => {
    const ownerId = new Types.ObjectId().toString();
    const roomId = new Types.ObjectId();

    it("should generate an invitation for the room owner", async () => {
      mocks.studyRoomFindOne.mockReturnValue(
        mockQuery({
          _id: roomId,
          ownerId: new Types.ObjectId(ownerId),
        }),
      );

      mocks.roomMemberFindOne.mockReturnValue(mockQuery({ role: "owner" }));

      mocks.studyRoomUpdateOne.mockResolvedValue({
        matchedCount: 1,
      });

      const result = await createRoomInvitation(ownerId, roomId.toString());

      expect(result.roomId).toBe(roomId.toString());

      expect(result.inviteCode).toHaveLength(43);

      expect(mocks.studyRoomUpdateOne).toHaveBeenCalledWith(
        {
          _id: roomId,
          archivedAt: null,
        },
        {
          $set: {
            inviteCodeHash: hashInvitationCode(result.inviteCode),
          },
        },
      );

      expect(mocks.studyRoomUpdateOne.mock.calls[0]?.[1]).not.toHaveProperty(
        "inviteCode",
      );
    });

    it("should allow moderators to generate invitations", async () => {
      mocks.studyRoomFindOne.mockReturnValue(
        mockQuery({
          _id: roomId,
          ownerId: new Types.ObjectId(ownerId),
        }),
      );

      mocks.roomMemberFindOne.mockReturnValue(mockQuery({ role: "moderator" }));

      mocks.studyRoomUpdateOne.mockResolvedValue({
        matchedCount: 1,
      });

      const result = await createRoomInvitation(ownerId, roomId.toString());

      expect(result.inviteCode).toHaveLength(43);

      expect(mocks.studyRoomUpdateOne).toHaveBeenCalledTimes(1);
    });

    it("should reject ordinary members generating invitations", async () => {
      mocks.studyRoomFindOne.mockReturnValue(
        mockQuery({
          _id: roomId,
          ownerId: new Types.ObjectId(ownerId),
        }),
      );

      mocks.roomMemberFindOne.mockReturnValue(mockQuery({ role: "member" }));

      await expect(
        createRoomInvitation(ownerId, roomId.toString()),
      ).rejects.toThrow("You cannot manage invitations for this room.");

      expect(mocks.studyRoomUpdateOne).not.toHaveBeenCalled();
    });
  });

  describe("joinRoomByInvitation", () => {
    const userId = new Types.ObjectId().toString();
    const roomId = new Types.ObjectId();

    const room = {
      _id: roomId,
      name: "Mathematics Group",
      description: "Study together",
      subject: "Mathematics",
      visibility: "private",
      ownerId: new Types.ObjectId(),
    };

    it("should reject invalid invitation code formats", async () => {
      await expect(
        joinRoomByInvitation(userId, "invalid-code"),
      ).rejects.toThrow("Invalid invitation code.");

      expect(mocks.studyRoomFindOne).not.toHaveBeenCalled();
    });

    it("should add a new member using a valid invitation", async () => {
      const inviteCode = generateInvitationCode();

      mocks.studyRoomFindOne.mockReturnValue(mockQuery(room));

      mocks.roomMemberFindOne.mockReturnValue(mockQuery(null));

      mocks.roomMemberCreate.mockResolvedValue({
        role: "member",
      });

      const result = await joinRoomByInvitation(userId, inviteCode);

      expect(mocks.studyRoomFindOne).toHaveBeenCalledWith({
        inviteCodeHash: hashInvitationCode(inviteCode),
        archivedAt: null,
      });

      expect(mocks.roomMemberCreate).toHaveBeenCalledWith({
        roomId,
        userId: expect.any(Types.ObjectId),
        role: "member",
      });

      expect(result.role).toBe("member");
      expect(result.alreadyMember).toBe(false);
    });

    it("should not create duplicate membership for existing members", async () => {
      const inviteCode = generateInvitationCode();

      mocks.studyRoomFindOne.mockReturnValue(mockQuery(room));

      mocks.roomMemberFindOne.mockReturnValue(mockQuery({ role: "member" }));

      const result = await joinRoomByInvitation(userId, inviteCode);

      expect(result.alreadyMember).toBe(true);
      expect(result.role).toBe("member");

      expect(mocks.roomMemberCreate).not.toHaveBeenCalled();
    });

    it("should handle concurrent duplicate join requests", async () => {
      const inviteCode = generateInvitationCode();

      mocks.studyRoomFindOne.mockReturnValue(mockQuery(room));

      mocks.roomMemberFindOne
        .mockReturnValueOnce(mockQuery(null))
        .mockReturnValueOnce(mockQuery({ role: "member" }));

      mocks.roomMemberCreate.mockRejectedValue({
        code: 11000,
      });

      const result = await joinRoomByInvitation(userId, inviteCode);

      expect(result.alreadyMember).toBe(true);
      expect(result.role).toBe("member");

      expect(mocks.roomMemberCreate).toHaveBeenCalledTimes(1);
    });
  });
});

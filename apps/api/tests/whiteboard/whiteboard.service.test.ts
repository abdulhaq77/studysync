import { beforeEach, describe, expect, it, vi } from "vitest";

import { Types } from "mongoose";

import {
  getWhiteboard,
  applyWhiteboardOperation,
} from "../../src/modules/whiteboard/services/whiteboard.service.js";

// Mock database operations.
const mocks = vi.hoisted(() => ({
  studyRoomFindOne: vi.fn(),
  roomMemberFindOne: vi.fn(),
  whiteboardFindOne: vi.fn(),
  whiteboardFindOneAndUpdate: vi.fn(),
}));

vi.mock("../../src/modules/rooms/models/studyRoom.model.js", () => ({
  StudyRoomModel: {
    findOne: mocks.studyRoomFindOne,
  },
}));

vi.mock("../../src/modules/rooms/models/roomMember.model.js", () => ({
  RoomMemberModel: {
    findOne: mocks.roomMemberFindOne,
  },
}));

vi.mock("../../src/modules/whiteboard/models/whiteboard.model.js", () => ({
  WhiteboardModel: {
    findOne: mocks.whiteboardFindOne,
    findOneAndUpdate: mocks.whiteboardFindOneAndUpdate,
  },
}));

// Reusable Mongoose query mock.
function mockQuery(value: unknown) {
  const query = {
    select: vi.fn(),
    lean: vi.fn().mockResolvedValue(value),
  };

  query.select.mockReturnValue(query);

  return query;
}

describe("Whiteboard Service", () => {
  const userId = new Types.ObjectId().toString();
  const roomId = new Types.ObjectId().toString();

  const roomObjectId = new Types.ObjectId(roomId);

  const room = {
    _id: roomObjectId,
  };

  const membership = {
    _id: new Types.ObjectId(),
  };

  beforeEach(() => {
    vi.resetAllMocks();
  });

  // --------------------------------------------------
  // Shared membership setup
  // --------------------------------------------------

  function setupMembership() {
    mocks.studyRoomFindOne.mockReturnValue(mockQuery(room));

    mocks.roomMemberFindOne.mockReturnValue(mockQuery(membership));
  }

  // --------------------------------------------------
  // Get Whiteboard
  // --------------------------------------------------

  describe("getWhiteboard", () => {
    it("should reject access when the study room does not exist", async () => {
      mocks.studyRoomFindOne.mockReturnValue(mockQuery(null));

      await expect(getWhiteboard(userId, roomId)).rejects.toThrow(
        "Study room not found.",
      );

      expect(mocks.roomMemberFindOne).not.toHaveBeenCalled();
    });

    it("should reject users who are not room members", async () => {
      mocks.studyRoomFindOne.mockReturnValue(mockQuery(room));

      mocks.roomMemberFindOne.mockReturnValue(mockQuery(null));

      await expect(getWhiteboard(userId, roomId)).rejects.toThrow(
        "You are not a member of this room.",
      );

      expect(mocks.whiteboardFindOneAndUpdate).not.toHaveBeenCalled();
    });

    it("should retrieve or initialize a room whiteboard", async () => {
      setupMembership();

      const whiteboard = {
        roomId: roomObjectId,
        elements: [],
        revision: 0,
        createdBy: new Types.ObjectId(userId),
      };

      mocks.whiteboardFindOneAndUpdate.mockReturnValue(mockQuery(whiteboard));

      const result = await getWhiteboard(userId, roomId);

      expect(result).toEqual(whiteboard);

      expect(mocks.whiteboardFindOneAndUpdate).toHaveBeenCalledTimes(1);

      expect(mocks.whiteboardFindOneAndUpdate).toHaveBeenCalledWith(
        { roomId: roomObjectId },
        expect.objectContaining({
          $setOnInsert: expect.objectContaining({
            elements: [],
            revision: 0,
          }),
        }),
        expect.objectContaining({
          upsert: true,
          new: true,
        }),
      );
    });

    it("should retrieve an existing whiteboard after a duplicate-key error", async () => {
      setupMembership();

      const existingWhiteboard = {
        roomId: roomObjectId,
        elements: [],
        revision: 3,
      };

      const duplicateError = Object.assign(new Error("Duplicate key"), {
        code: 11000,
      });

      mocks.whiteboardFindOneAndUpdate.mockReturnValue({
        lean: vi.fn().mockRejectedValue(duplicateError),
      });

      mocks.whiteboardFindOne.mockReturnValue(mockQuery(existingWhiteboard));

      const result = await getWhiteboard(userId, roomId);

      expect(result).toEqual(existingWhiteboard);

      expect(mocks.whiteboardFindOne).toHaveBeenCalledWith({
        roomId: roomObjectId,
      });
    });
  });

  // --------------------------------------------------
  // Apply Whiteboard operations
  // --------------------------------------------------

  describe("applyWhiteboardOperation", () => {
    it("should add an element and increment the revision", async () => {
      setupMembership();

      const initialBoard = {
        roomId: roomObjectId,
        elements: [],
        revision: 0,
      };

      const updatedBoard = {
        roomId: roomObjectId,
        elements: [
          {
            id: "rectangle-1",
            type: "rectangle",
            x: 10,
            y: 20,
            width: 100,
            height: 50,
          },
        ],
        revision: 1,
      };

      mocks.whiteboardFindOneAndUpdate
        .mockReturnValueOnce(mockQuery(initialBoard))
        .mockReturnValueOnce(mockQuery(updatedBoard));

      const operation = {
        type: "add" as const,
        element: {
          id: "rectangle-1",
          type: "rectangle" as const,
          x: 10,
          y: 20,
          width: 100,
          height: 50,
        },
      };

      const result = await applyWhiteboardOperation(userId, roomId, {
        baseRevision: 0,
        operation,
      });

      expect(result.revision).toBe(1);

      expect(mocks.whiteboardFindOneAndUpdate).toHaveBeenCalledTimes(2);

      expect(mocks.whiteboardFindOneAndUpdate).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          roomId: roomObjectId,
          revision: 0,
        }),
        expect.objectContaining({
          $push: {
            elements: operation.element,
          },
          $inc: {
            revision: 1,
          },
        }),
        expect.objectContaining({
          new: true,
          runValidators: true,
        }),
      );
    });

    it("should update an existing element using array filters", async () => {
      setupMembership();

      const initialBoard = {
        roomId: roomObjectId,
        elements: [{ id: "rectangle-1" }],
        revision: 1,
      };

      const updatedBoard = {
        roomId: roomObjectId,
        elements: [{ id: "rectangle-1", x: 50 }],
        revision: 2,
      };

      mocks.whiteboardFindOneAndUpdate
        .mockReturnValueOnce(mockQuery(initialBoard))
        .mockReturnValueOnce(mockQuery(updatedBoard));

      const result = await applyWhiteboardOperation(userId, roomId, {
        baseRevision: 1,
        operation: {
          type: "update",
          elementId: "rectangle-1",
          changes: {
            x: 50,
          },
        },
      });

      expect(result.revision).toBe(2);

      expect(mocks.whiteboardFindOneAndUpdate).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          revision: 1,
          "elements.id": "rectangle-1",
        }),
        expect.objectContaining({
          $set: expect.objectContaining({
            "elements.$[target].x": 50,
          }),
        }),
        expect.objectContaining({
          arrayFilters: [
            {
              "target.id": "rectangle-1",
            },
          ],
        }),
      );
    });

    it("should delete an existing element", async () => {
      setupMembership();

      const initialBoard = {
        roomId: roomObjectId,
        elements: [{ id: "rectangle-1" }],
        revision: 1,
      };

      const updatedBoard = {
        roomId: roomObjectId,
        elements: [],
        revision: 2,
      };

      mocks.whiteboardFindOneAndUpdate
        .mockReturnValueOnce(mockQuery(initialBoard))
        .mockReturnValueOnce(mockQuery(updatedBoard));

      const result = await applyWhiteboardOperation(userId, roomId, {
        baseRevision: 1,
        operation: {
          type: "delete",
          elementId: "rectangle-1",
        },
      });

      expect(result.elements).toHaveLength(0);

      expect(mocks.whiteboardFindOneAndUpdate).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          revision: 1,
          "elements.id": "rectangle-1",
        }),
        expect.objectContaining({
          $pull: {
            elements: {
              id: "rectangle-1",
            },
          },
        }),
        expect.objectContaining({
          new: true,
        }),
      );
    });

    it("should clear all whiteboard elements", async () => {
      setupMembership();

      const initialBoard = {
        roomId: roomObjectId,
        elements: [{ id: "rectangle-1" }],
        revision: 1,
      };

      const updatedBoard = {
        roomId: roomObjectId,
        elements: [],
        revision: 2,
      };

      mocks.whiteboardFindOneAndUpdate
        .mockReturnValueOnce(mockQuery(initialBoard))
        .mockReturnValueOnce(mockQuery(updatedBoard));

      const result = await applyWhiteboardOperation(userId, roomId, {
        baseRevision: 1,
        operation: {
          type: "clear",
        },
      });

      expect(result.elements).toHaveLength(0);
      expect(result.revision).toBe(2);

      expect(mocks.whiteboardFindOneAndUpdate).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          revision: 1,
        }),
        expect.objectContaining({
          $set: {
            updatedBy: new Types.ObjectId(userId),
            elements: [],
          },
        }),
        expect.objectContaining({
          new: true,
        }),
      );
    });

    it("should reject stale revisions", async () => {
      setupMembership();

      const currentBoard = {
        roomId: roomObjectId,
        elements: [],
        revision: 5,
      };

      mocks.whiteboardFindOneAndUpdate
        .mockReturnValueOnce(mockQuery(currentBoard))
        .mockReturnValueOnce(mockQuery(null));

      mocks.whiteboardFindOne.mockReturnValue(mockQuery(currentBoard));

      await expect(
        applyWhiteboardOperation(userId, roomId, {
          baseRevision: 4,
          operation: {
            type: "clear",
          },
        }),
      ).rejects.toThrow(
        "Whiteboard has changed. Please synchronize and retry.",
      );
    });
  });
});

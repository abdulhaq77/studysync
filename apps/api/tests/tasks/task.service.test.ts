import { beforeEach, describe, expect, it, vi } from "vitest";

import { Types } from "mongoose";

import {
  createTask,
  updateTask,
  deleteTask,
} from "../../src/modules/tasks/services/task.service.js";

// Mock database operations.
const mocks = vi.hoisted(() => ({
  taskCreate: vi.fn(),
  taskFindById: vi.fn(),

  studyRoomFindOne: vi.fn(),
  roomMemberFindOne: vi.fn(),
}));

vi.mock("../../src/modules/tasks/models/task.model.js", () => ({
  TaskModel: {
    create: mocks.taskCreate,
    findById: mocks.taskFindById,
  },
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

// Create reusable mocked query chains.
function mockSelectLeanQuery(value: unknown) {
  const lean = vi.fn().mockResolvedValue(value);

  const select = vi.fn().mockReturnValue({
    lean,
  });

  return {
    select,
    lean,
  };
}

describe("Task Service", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  describe("createTask", () => {
    const userId = new Types.ObjectId().toString();

    it("should create a personal task", async () => {
      const input = {
        scope: "personal" as const,
        title: "Complete mathematics assignment",
        description: "",
        priority: "medium" as const,
      };

      const taskDocument = {
        _id: new Types.ObjectId(),
        ...input,
      };

      mocks.taskCreate.mockResolvedValue(taskDocument);

      const result = await createTask(userId, input);

      expect(mocks.taskCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          scope: "personal",
          title: input.title,
          createdBy: expect.any(Types.ObjectId),
          roomId: null,
          assigneeId: null,
          priority: "medium",
          dueDate: null,
        }),
      );

      expect(result).toBe(taskDocument);
    });

    it("should create a shared room task for a room member", async () => {
      const roomId = new Types.ObjectId();

      const input = {
        scope: "room" as const,
        roomId: roomId.toString(),
        title: "Prepare group presentation",
        description: "",
        priority: "high" as const,
      };

      mocks.studyRoomFindOne.mockReturnValue(
        mockSelectLeanQuery({
          _id: roomId,
        }),
      );

      mocks.roomMemberFindOne.mockReturnValue(
        mockSelectLeanQuery({
          role: "member",
        }),
      );

      const taskDocument = {
        _id: new Types.ObjectId(),
        title: input.title,
      };

      mocks.taskCreate.mockResolvedValue(taskDocument);

      const result = await createTask(userId, input);

      expect(mocks.studyRoomFindOne).toHaveBeenCalled();

      expect(mocks.roomMemberFindOne).toHaveBeenCalled();

      expect(mocks.taskCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          scope: "room",
          roomId,
          title: input.title,
          priority: "high",
        }),
      );

      expect(result).toBe(taskDocument);
    });

    it("should reject users who are not room members", async () => {
      const roomId = new Types.ObjectId();

      mocks.studyRoomFindOne.mockReturnValue(
        mockSelectLeanQuery({
          _id: roomId,
        }),
      );

      mocks.roomMemberFindOne.mockReturnValue(mockSelectLeanQuery(null));

      await expect(
        createTask(userId, {
          scope: "room",
          roomId: roomId.toString(),
          title: "Prepare presentation",
          description: "",
          priority: "medium",
        }),
      ).rejects.toThrow("You are not a member of this room.");

      expect(mocks.taskCreate).not.toHaveBeenCalled();
    });
  });

  describe("updateTask", () => {
    it("should allow the owner to update a personal task", async () => {
      const taskId = new Types.ObjectId().toString();

      const task = {
        scope: "personal",
        createdBy: new Types.ObjectId(userIdPlaceholder()),
        assigneeId: null,
        title: "Original title",
        description: "",
        status: "todo",
        priority: "medium",
        dueDate: null,
        save: vi.fn().mockResolvedValue(undefined),
      };

      mocks.taskFindById.mockResolvedValue(task);

      const result = await updateTask(task.createdBy.toString(), taskId, {
        status: "completed",
        title: "Updated assignment",
      });

      expect(task.title).toBe("Updated assignment");
      expect(task.status).toBe("completed");
      expect(task.save).toHaveBeenCalledTimes(1);
      expect(result).toBe(task);
    });
  });

  describe("deleteTask", () => {
    it("should allow the owner to delete a personal task", async () => {
      const taskId = new Types.ObjectId().toString();
      const userId = new Types.ObjectId().toString();

      const task = {
        scope: "personal",
        createdBy: new Types.ObjectId(userId),
        roomId: null,
        deleteOne: vi.fn().mockResolvedValue(undefined),
      };

      mocks.taskFindById.mockResolvedValue(task);

      const result = await deleteTask(userId, taskId);

      expect(task.deleteOne).toHaveBeenCalledTimes(1);

      expect(result).toEqual({
        taskId,
        deleted: true,
      });
    });

    it("should reject users accessing another user's personal task", async () => {
      const taskId = new Types.ObjectId().toString();

      const task = {
        scope: "personal",
        createdBy: new Types.ObjectId(),
      };

      mocks.taskFindById.mockResolvedValue(task);

      await expect(
        deleteTask(new Types.ObjectId().toString(), taskId),
      ).rejects.toThrow("Task not found.");
    });
  });
});

function userIdPlaceholder() {
  return new Types.ObjectId().toString();
}

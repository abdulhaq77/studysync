import { Types } from "mongoose";

import { TaskModel, type Task } from "../models/task.model.js";

import { StudyRoomModel } from "../../rooms/models/studyRoom.model.js";
import { RoomMemberModel } from "../../rooms/models/roomMember.model.js";

import type {
  CreateTaskInput,
  UpdateTaskInput,
  ListTasksQuery,
} from "../schemas/task.schema.js";

import { AppError } from "../../../shared/errors/AppError.js";

type TaskListFilter = {
  scope?: Task["scope"];
  roomId?: Types.ObjectId | { $in: Types.ObjectId[] };
  createdBy?: Types.ObjectId;
  status?: Task["status"];
  priority?: Task["priority"];
  $or?: Array<{
    scope?: Task["scope"];
    createdBy?: Types.ObjectId;
    roomId?: { $in: Types.ObjectId[] };
  }>;
};

// --------------------------------------------------
// Room membership
// --------------------------------------------------

async function checkRoomMembership(roomId: string, userId: string) {
  const room = await StudyRoomModel.findOne({
    _id: roomId,
    archivedAt: null,
  })
    .select("_id")
    .lean();

  if (!room) {
    throw new AppError(404, "Study room not found.", "ROOM_NOT_FOUND");
  }

  const membership = await RoomMemberModel.findOne({
    roomId: room._id,
    userId: new Types.ObjectId(userId),
  })
    .select("role")
    .lean();

  if (!membership) {
    throw new AppError(
      403,
      "You are not a member of this room.",
      "ROOM_MEMBERSHIP_REQUIRED",
    );
  }

  return membership;
}

// --------------------------------------------------
// Task access
// --------------------------------------------------

async function getAccessibleTask(taskId: string, userId: string) {
  const task = await TaskModel.findById(taskId);

  if (!task) {
    throw new AppError(404, "Task not found.", "TASK_NOT_FOUND");
  }

  if (task.scope === "personal") {
    if (task.createdBy.toString() !== userId) {
      throw new AppError(404, "Task not found.", "TASK_NOT_FOUND");
    }

    return { task, membership: null };
  }

  if (!task.roomId) {
    throw new AppError(
      500,
      "Shared task has no room reference.",
      "INVALID_TASK_ROOM",
    );
  }

  const membership = await checkRoomMembership(task.roomId.toString(), userId);

  return { task, membership };
}

// --------------------------------------------------
// Task management permission
// --------------------------------------------------

function canManageTask(task: Task, userId: string, role?: string): boolean {
  return (
    task.createdBy.toString() === userId ||
    role === "owner" ||
    role === "moderator"
  );
}

// --------------------------------------------------
// 1. Create task
// --------------------------------------------------

export async function createTask(userId: string, input: CreateTaskInput) {
  const userObjectId = new Types.ObjectId(userId);

  let roomId: Types.ObjectId | null = null;
  let assigneeId: Types.ObjectId | null = null;

  if (input.scope === "room") {
    if (!input.roomId) {
      throw new AppError(400, "Room ID is required.", "ROOM_ID_REQUIRED");
    }

    await checkRoomMembership(input.roomId, userId);

    roomId = new Types.ObjectId(input.roomId);

    if (input.assigneeId) {
      const isMember = await RoomMemberModel.exists({
        roomId,
        userId: new Types.ObjectId(input.assigneeId),
      });

      if (!isMember) {
        throw new AppError(
          400,
          "Assignee must be a member of this room.",
          "INVALID_TASK_ASSIGNEE",
        );
      }

      assigneeId = new Types.ObjectId(input.assigneeId);
    }
  }

  const task = await TaskModel.create({
    scope: input.scope,
    title: input.title,
    description: input.description,
    createdBy: userObjectId,
    roomId,
    assigneeId,
    priority: input.priority,
    dueDate: input.dueDate ? new Date(input.dueDate) : null,
  });

  return task;
}

// --------------------------------------------------
// 2. List tasks
// --------------------------------------------------

export async function getTasks(userId: string, query: ListTasksQuery) {
  const userObjectId = new Types.ObjectId(userId);

  const page = query.page;
  const limit = query.limit;
  const skip = (page - 1) * limit;

  const filter: TaskListFilter = {};

  if (query.roomId && query.scope === "personal") {
    throw new AppError(
      400,
      "Personal tasks cannot have a room ID.",
      "INVALID_TASK_FILTER",
    );
  }

  if (query.roomId) {
    await checkRoomMembership(query.roomId, userId);

    filter.scope = "room";
    filter.roomId = new Types.ObjectId(query.roomId);
  } else if (query.scope === "personal") {
    filter.scope = "personal";
    filter.createdBy = userObjectId;
  } else {
    const memberships = await RoomMemberModel.find({
      userId: userObjectId,
    })
      .select("roomId")
      .lean();

    const roomIds = memberships.map((item) => item.roomId);

    const activeRooms = await StudyRoomModel.find({
      _id: { $in: roomIds },
      archivedAt: null,
    })
      .select("_id")
      .lean();

    const activeRoomIds = activeRooms.map((room) => room._id);

    if (query.scope === "room") {
      filter.scope = "room";
      filter.roomId = { $in: activeRoomIds };
    } else {
      filter.$or = [
        {
          scope: "personal",
          createdBy: userObjectId,
        },
        {
          scope: "room",
          roomId: { $in: activeRoomIds },
        },
      ];
    }
  }

  if (query.status) {
    filter.status = query.status;
  }

  if (query.priority) {
    filter.priority = query.priority;
  }

  const [tasks, total] = await Promise.all([
    TaskModel.find(filter)
      .populate("createdBy", "name avatarUrl")
      .populate("assigneeId", "name avatarUrl")
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),

    TaskModel.countDocuments(filter),
  ]);

  return {
    tasks,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

// --------------------------------------------------
// 3. Get single task
// --------------------------------------------------

export async function getTask(userId: string, taskId: string) {
  const { task } = await getAccessibleTask(taskId, userId);

  return task.populate([
    { path: "createdBy", select: "name avatarUrl" },
    { path: "assigneeId", select: "name avatarUrl" },
  ]);
}

// --------------------------------------------------
// 4. Update task
// --------------------------------------------------

export async function updateTask(
  userId: string,
  taskId: string,
  input: UpdateTaskInput,
) {
  const { task, membership } = await getAccessibleTask(taskId, userId);

  const isManager = canManageTask(task, userId, membership?.role);

  const keys = Object.keys(input);

  const isStatusOnly = keys.length === 1 && keys[0] === "status";

  const isAssignee = task.assigneeId?.toString() === userId;

  if (!isManager && !(isAssignee && isStatusOnly)) {
    throw new AppError(
      403,
      "You cannot update this task.",
      "TASK_UPDATE_FORBIDDEN",
    );
  }

  if (input.title !== undefined) {
    task.title = input.title;
  }

  if (input.description !== undefined) {
    task.description = input.description;
  }

  if (input.status !== undefined) {
    task.status = input.status;
  }

  if (input.priority !== undefined) {
    task.priority = input.priority;
  }

  if (input.dueDate !== undefined) {
    task.dueDate = input.dueDate ? new Date(input.dueDate) : null;
  }

  await task.save();

  return task;
}

// --------------------------------------------------
// 5. Delete task
// --------------------------------------------------

export async function deleteTask(userId: string, taskId: string) {
  const { task, membership } = await getAccessibleTask(taskId, userId);

  if (!canManageTask(task, userId, membership?.role)) {
    throw new AppError(
      403,
      "You cannot delete this task.",
      "TASK_DELETE_FORBIDDEN",
    );
  }

  await task.deleteOne();

  return {
    taskId,
    deleted: true,
  };
}

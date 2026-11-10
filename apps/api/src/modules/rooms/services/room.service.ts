import { Types } from "mongoose";

import { StudyRoomModel } from "../models/studyRoom.model.js";
import { RoomMemberModel } from "../models/roomMember.model.js";

import { AppError } from "../../../shared/errors/AppError.js";

import type {
  CreateRoomInput,
  ListRoomsQuery,
  UpdateRoomInput,
} from "../schemas/room.schema.js";

// Escape special regex characters in search input.
function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Create a new study room and assign its owner.
export async function createRoom(userId: string, input: CreateRoomInput) {
  const room = await StudyRoomModel.create({
    name: input.name,
    description: input.description,
    subject: input.subject,
    visibility: input.visibility,
    ownerId: new Types.ObjectId(userId),
  });

  try {
    await RoomMemberModel.create({
      roomId: room._id,
      userId: new Types.ObjectId(userId),
      role: "owner",
    });
  } catch (error) {
    // Compensating cleanup if owner membership creation fails.
    await StudyRoomModel.deleteOne({
      _id: room._id,
    }).catch(() => undefined);

    throw error;
  }

  return {
    ...room.toObject(),
    role: "owner" as const,
  };
}

// Retrieve rooms belonging to the authenticated user.
export async function getMyRooms(userId: string, query: ListRoomsQuery) {
  const { page, limit, visibility, search } = query;

  const memberships = await RoomMemberModel.find({
    userId: new Types.ObjectId(userId),
  })
    .select("roomId role joinedAt")
    .lean();

  const roomIds = memberships.map((membership) => membership.roomId);

  if (roomIds.length === 0) {
    return {
      rooms: [],
      pagination: {
        page,
        limit,
        total: 0,
        totalPages: 0,
      },
    };
  }

  const filters: Record<string, unknown> = {
    _id: { $in: roomIds },
    archivedAt: null,
  };

  if (visibility) {
    filters.visibility = visibility;
  }

  if (search) {
    const regex = new RegExp(escapeRegex(search), "i");

    filters.$or = [{ name: regex }, { description: regex }, { subject: regex }];
  }

  const [rooms, total] = await Promise.all([
    StudyRoomModel.find(filters)
      .sort({ updatedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),

    StudyRoomModel.countDocuments(filters),
  ]);

  const roleMap = new Map(
    memberships.map((membership) => [
      membership.roomId.toString(),
      membership.role,
    ]),
  );

  return {
    rooms: rooms.map((room) => ({
      ...room,
      role: roleMap.get(room._id.toString()),
    })),

    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

// Discover publicly visible rooms.
export async function explorePublicRooms(
  userId: string,
  query: ListRoomsQuery,
) {
  const { page, limit, search } = query;

  const memberships = await RoomMemberModel.find({
    userId: new Types.ObjectId(userId),
  }).select("roomId");

  const joinedRoomIds = memberships.map((membership) => membership.roomId);

  const filters: Record<string, unknown> = {
    visibility: "public",
    archivedAt: null,
    _id: {
      $nin: joinedRoomIds,
    },
  };

  if (search) {
    const regex = new RegExp(escapeRegex(search), "i");

    filters.$or = [{ name: regex }, { description: regex }, { subject: regex }];
  }

  const [rooms, total] = await Promise.all([
    StudyRoomModel.find(filters)
      .select("name description subject visibility ownerId createdAt updatedAt")
      .populate({
        path: "ownerId",
        select: "name avatarUrl",
      })
      .sort({ updatedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),

    StudyRoomModel.countDocuments(filters),
  ]);

  return {
    rooms,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

// Retrieve individual room details.
export async function getRoomDetails(userId: string, roomId: string) {
  const room = await StudyRoomModel.findOne({
    _id: new Types.ObjectId(roomId),
    archivedAt: null,
  }).lean();

  if (!room) {
    throw new AppError(404, "Study room not found.", "ROOM_NOT_FOUND");
  }

  const membership = await RoomMemberModel.findOne({
    roomId: room._id,
    userId: new Types.ObjectId(userId),
  })
    .select("role joinedAt")
    .lean();

  if (room.visibility === "private" && !membership) {
    throw new AppError(404, "Study room not found.", "ROOM_NOT_FOUND");
  }

  const memberCount = await RoomMemberModel.countDocuments({
    roomId: room._id,
  });

  return {
    room,
    role: membership?.role ?? null,
    isMember: Boolean(membership),
    memberCount,
  };
}

// Update room details.
export async function updateRoom(
  userId: string,
  roomId: string,
  input: UpdateRoomInput,
) {
  const room = await StudyRoomModel.findOne({
    _id: new Types.ObjectId(roomId),
    archivedAt: null,
  });

  if (!room) {
    throw new AppError(404, "Study room not found.", "ROOM_NOT_FOUND");
  }

  const membership = await RoomMemberModel.findOne({
    roomId: room._id,
    userId: new Types.ObjectId(userId),
  }).select("role");

  if (!membership) {
    throw new AppError(
      403,
      "You do not have permission to edit this room.",
      "ROOM_EDIT_FORBIDDEN",
    );
  }

  const isOwner =
    room.ownerId.toString() === userId && membership.role === "owner";

  const isModerator = membership.role === "moderator";

  if (!isOwner && !isModerator) {
    throw new AppError(
      403,
      "You do not have permission to edit this room.",
      "ROOM_EDIT_FORBIDDEN",
    );
  }

  // Only the actual room owner can change visibility.
  if (input.visibility !== undefined && !isOwner) {
    throw new AppError(
      403,
      "Only the room owner can change visibility.",
      "ROOM_VISIBILITY_FORBIDDEN",
    );
  }

  const updatedRoom = await StudyRoomModel.findOneAndUpdate(
    {
      _id: room._id,
      archivedAt: null,
    },
    {
      $set: input,
    },
    {
      new: true,
      runValidators: true,
    },
  ).lean();

  if (!updatedRoom) {
    throw new AppError(404, "Study room not found.", "ROOM_NOT_FOUND");
  }

  return updatedRoom;
}

// Archive a study room (soft delete).
export async function archiveRoom(userId: string, roomId: string) {
  const room = await StudyRoomModel.findOne({
    _id: new Types.ObjectId(roomId),
    archivedAt: null,
  });

  if (!room) {
    throw new AppError(404, "Study room not found.", "ROOM_NOT_FOUND");
  }

  const membership = await RoomMemberModel.findOne({
    roomId: room._id,
    userId: new Types.ObjectId(userId),
  }).select("role");

  const isOwner =
    membership?.role === "owner" && room.ownerId.toString() === userId;

  if (!isOwner) {
    throw new AppError(
      403,
      "Only the room owner can archive this room.",
      "ROOM_ARCHIVE_FORBIDDEN",
    );
  }

  const archivedRoom = await StudyRoomModel.findOneAndUpdate(
    {
      _id: room._id,
      ownerId: new Types.ObjectId(userId),
      archivedAt: null,
    },
    {
      $set: {
        archivedAt: new Date(),
      },
    },
    {
      new: true,
    },
  );

  if (!archivedRoom) {
    throw new AppError(404, "Study room not found.", "ROOM_NOT_FOUND");
  }

  return archivedRoom;
}

import { Types } from "mongoose";

import { StudyRoomModel } from "../models/studyRoom.model.js";
import { RoomMemberModel } from "../models/roomMember.model.js";

import { UserModel } from "../../auth/models/user.model.js";

import { AppError } from "../../../shared/errors/AppError.js";

import type { UpdateMemberRoleInput } from "../schemas/member.schema.js";

// Verify that the room exists and is active.
async function getActiveRoom(roomId: string) {
  const room = await StudyRoomModel.findOne({
    _id: new Types.ObjectId(roomId),
    archivedAt: null,
  })
    .select("_id ownerId")
    .lean();

  if (!room) {
    throw new AppError(404, "Study room not found.", "ROOM_NOT_FOUND");
  }

  return room;
}

// Verify that the requesting user belongs to the room.
async function getActorMembership(roomId: Types.ObjectId, userId: string) {
  const membership = await RoomMemberModel.findOne({
    roomId,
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

// Verify actual room ownership.
function isRoomOwner(
  room: { ownerId: Types.ObjectId },
  userId: string,
  role: string,
): boolean {
  return room.ownerId.toString() === userId && role === "owner";
}

// List all members of a room.
export async function getRoomMembers(userId: string, roomId: string) {
  const room = await getActiveRoom(roomId);

  await getActorMembership(room._id, userId);

  const memberships = await RoomMemberModel.find({
    roomId: room._id,
  })
    .sort({ joinedAt: 1 })
    .lean();

  const userIds = memberships.map((membership) => membership.userId);

  const users = await UserModel.find({
    _id: { $in: userIds },
  })
    .select("name avatarUrl bio")
    .lean();

  const userMap = new Map(users.map((user) => [user._id.toString(), user]));

  return {
    members: memberships.map((membership) => {
      const user = userMap.get(membership.userId.toString());

      return {
        user: user
          ? {
              id: user._id.toString(),
              name: user.name,
              avatarUrl: user.avatarUrl,
              bio: user.bio,
            }
          : null,

        role: membership.role,
        joinedAt: membership.joinedAt,
      };
    }),

    total: memberships.length,
  };
}

// Remove a member from a room.
export async function removeRoomMember(
  actorId: string,
  roomId: string,
  targetUserId: string,
) {
  const room = await getActiveRoom(roomId);

  const actorMembership = await getActorMembership(room._id, actorId);

  const targetId = new Types.ObjectId(targetUserId);

  // Nobody can remove the actual room owner.
  if (room.ownerId.toString() === targetUserId) {
    throw new AppError(
      403,
      "The room owner cannot be removed.",
      "OWNER_REMOVAL_FORBIDDEN",
    );
  }

  // Use the dedicated leave-room functionality for self-removal.
  if (actorId === targetUserId) {
    throw new AppError(
      400,
      "Use the leave room action to remove yourself.",
      "SELF_REMOVAL_NOT_ALLOWED",
    );
  }

  const isOwner = isRoomOwner(room, actorId, actorMembership.role);

  const isModerator = actorMembership.role === "moderator";

  if (!isOwner && !isModerator) {
    throw new AppError(
      403,
      "You cannot remove room members.",
      "MEMBER_REMOVAL_FORBIDDEN",
    );
  }

  const targetMembership = await RoomMemberModel.findOne({
    roomId: room._id,
    userId: targetId,
  })
    .select("role")
    .lean();

  if (!targetMembership) {
    throw new AppError(404, "Room member not found.", "MEMBER_NOT_FOUND");
  }

  // Moderators can only remove ordinary members.
  if (isModerator && targetMembership.role !== "member") {
    throw new AppError(
      403,
      "Moderators can only remove ordinary members.",
      "MODERATOR_PERMISSION_DENIED",
    );
  }

  // Never delete an owner or an invalid role record.
  const deleteFilter: Record<string, unknown> = {
    roomId: room._id,
    userId: targetId,
    role: isOwner ? { $in: ["member", "moderator"] } : "member",
  };

  const result = await RoomMemberModel.deleteOne(deleteFilter);

  if (result.deletedCount !== 1) {
    throw new AppError(
      409,
      "Membership changed. Please try again.",
      "MEMBERSHIP_CONFLICT",
    );
  }

  return {
    userId: targetUserId,
    removed: true,
  };
}

// Promote a member or demote a moderator.
// Only the actual room owner can change roles.
export async function updateRoomMemberRole(
  actorId: string,
  roomId: string,
  targetUserId: string,
  input: UpdateMemberRoleInput,
) {
  const room = await getActiveRoom(roomId);

  const actorMembership = await getActorMembership(room._id, actorId);

  if (!isRoomOwner(room, actorId, actorMembership.role)) {
    throw new AppError(
      403,
      "Only the room owner can manage member roles.",
      "ROLE_MANAGEMENT_FORBIDDEN",
    );
  }

  if (room.ownerId.toString() === targetUserId) {
    throw new AppError(
      403,
      "The room owner's role cannot be changed.",
      "OWNER_ROLE_PROTECTED",
    );
  }

  const updatedMembership = await RoomMemberModel.findOneAndUpdate(
    {
      roomId: room._id,
      userId: new Types.ObjectId(targetUserId),
      role: {
        $in: ["member", "moderator"],
      },
    },
    {
      $set: {
        role: input.role,
      },
    },
    {
      new: true,
      runValidators: true,
    },
  ).lean();

  if (!updatedMembership) {
    throw new AppError(404, "Room member not found.", "MEMBER_NOT_FOUND");
  }

  return {
    userId: targetUserId,
    role: updatedMembership.role,
  };
}

// Leave a study room.
export async function leaveRoom(userId: string, roomId: string) {
  const room = await getActiveRoom(roomId);

  // The owner cannot leave and abandon ownership.
  if (room.ownerId.toString() === userId) {
    throw new AppError(
      409,
      "Room owners cannot leave their own rooms. Transfer ownership or archive the room first.",
      "OWNER_CANNOT_LEAVE",
    );
  }

  const membership = await RoomMemberModel.findOne({
    roomId: room._id,
    userId: new Types.ObjectId(userId),
  })
    .select("role")
    .lean();

  if (!membership) {
    throw new AppError(
      404,
      "You are not a member of this room.",
      "MEMBERSHIP_NOT_FOUND",
    );
  }

  // Protect against inconsistent owner membership records.
  if (membership.role === "owner") {
    throw new AppError(
      409,
      "Owner membership cannot be removed through the leave action.",
      "OWNER_CANNOT_LEAVE",
    );
  }

  const result = await RoomMemberModel.deleteOne({
    roomId: room._id,
    userId: new Types.ObjectId(userId),
    role: {
      $in: ["member", "moderator"],
    },
  });

  if (result.deletedCount !== 1) {
    throw new AppError(
      409,
      "Membership changed. Please try again.",
      "MEMBERSHIP_CONFLICT",
    );
  }

  return {
    roomId: room._id.toString(),
    left: true,
  };
}

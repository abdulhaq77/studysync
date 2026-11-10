import { Types } from "mongoose";

import { StudyRoomModel } from "../models/studyRoom.model.js";
import { RoomMemberModel } from "../models/roomMember.model.js";

import { AppError } from "../../../shared/errors/AppError.js";

import {
  generateInvitationCode,
  hashInvitationCode,
  isValidInvitationCode,
} from "../utils/invitation.utils.js";

// Check MongoDB duplicate-key errors.
function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}

// Generate or regenerate a room invitation.
export async function createRoomInvitation(userId: string, roomId: string) {
  const room = await StudyRoomModel.findOne({
    _id: new Types.ObjectId(roomId),
    archivedAt: null,
  })
    .select("_id ownerId")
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

  const isOwner =
    room.ownerId.toString() === userId && membership?.role === "owner";

  const isModerator = membership?.role === "moderator";

  if (!isOwner && !isModerator) {
    throw new AppError(
      403,
      "You cannot manage invitations for this room.",
      "INVITATION_FORBIDDEN",
    );
  }

  // Generate a new secure invitation code.
  const inviteCode = generateInvitationCode();

  // Store only its hash.
  const inviteCodeHash = hashInvitationCode(inviteCode);

  const result = await StudyRoomModel.updateOne(
    {
      _id: room._id,
      archivedAt: null,
    },
    {
      $set: {
        inviteCodeHash,
      },
    },
  );

  if (result.matchedCount !== 1) {
    throw new AppError(404, "Study room not found.", "ROOM_NOT_FOUND");
  }

  // Return the original code only once.
  return {
    roomId: room._id.toString(),
    inviteCode,
  };
}

// Join a room using its invitation code.
export async function joinRoomByInvitation(userId: string, inviteCode: string) {
  if (!isValidInvitationCode(inviteCode)) {
    throw new AppError(400, "Invalid invitation code.", "INVALID_INVITATION");
  }

  const inviteCodeHash = hashInvitationCode(inviteCode);

  const room = await StudyRoomModel.findOne({
    inviteCodeHash,
    archivedAt: null,
  })
    .select("_id name description subject visibility ownerId")
    .lean();

  if (!room) {
    throw new AppError(
      404,
      "Invalid or expired room invitation.",
      "INVITATION_NOT_FOUND",
    );
  }

  const memberId = new Types.ObjectId(userId);

  // Check whether the user already belongs to the room.
  const existingMembership = await RoomMemberModel.findOne({
    roomId: room._id,
    userId: memberId,
  })
    .select("role")
    .lean();

  if (existingMembership) {
    return {
      room: {
        ...room,
        id: room._id.toString(),
      },
      role: existingMembership.role,
      alreadyMember: true,
    };
  }

  try {
    // The server always assigns the Member role.
    const membership = await RoomMemberModel.create({
      roomId: room._id,
      userId: memberId,
      role: "member",
    });

    return {
      room: {
        ...room,
        id: room._id.toString(),
      },
      role: membership.role,
      alreadyMember: false,
    };
  } catch (error) {
    // Handle concurrent join requests using the unique index.
    if (!isDuplicateKeyError(error)) {
      throw error;
    }

    const membership = await RoomMemberModel.findOne({
      roomId: room._id,
      userId: memberId,
    })
      .select("role")
      .lean();

    if (!membership) {
      throw error;
    }

    return {
      room: {
        ...room,
        id: room._id.toString(),
      },
      role: membership.role,
      alreadyMember: true,
    };
  }
}

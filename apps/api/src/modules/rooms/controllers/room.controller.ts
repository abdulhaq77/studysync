import type { RequestHandler } from "express";

import {
  getRoomMembers,
  removeRoomMember,
  updateRoomMemberRole,
  leaveRoom,
} from "../services/member.service.js";

import {
  roomMemberParamsSchema,
  updateMemberRoleSchema,
} from "../schemas/member.schema.js";

import {
  createRoomInvitation,
  joinRoomByInvitation,
} from "../services/invitation.service.js";

import { joinRoomSchema } from "../schemas/invitation.schema.js";

import {
  getRoomDetails,
  updateRoom as updateRoomService,
  archiveRoom as archiveRoomService,
} from "../services/room.service.js";

import { updateRoomSchema, roomIdParamSchema } from "../schemas/room.schema.js";

import {
  createRoom as createRoomService,
  getMyRooms,
  explorePublicRooms,
} from "../services/room.service.js";

import {
  createRoomSchema,
  listRoomsQuerySchema,
} from "../schemas/room.schema.js";

import { removeUserFromChatRoom } from "../../chat/chat.socket.manager.js";

import { removeAllUsersFromChatRoom } from "../../chat/chat.socket.manager.js";

import {
  removeUserFromWhiteboardRoom,
  removeAllUsersFromWhiteboardRoom,
} from "../../whiteboard/whiteboard.socket.manager.js";

import { AppError } from "../../../shared/errors/AppError.js";

// Create a new study room.
export const createRoomController: RequestHandler = async (req, res) => {
  if (!req.auth) {
    throw new AppError(401, "Authentication required.", "UNAUTHORIZED");
  }

  const input = createRoomSchema.parse(req.body);

  const room = await createRoomService(req.auth.userId, input);

  res.status(201).json({
    success: true,
    message: "Study room created successfully.",
    data: {
      room,
    },
  });
};

// Retrieve rooms belonging to the authenticated user.
export const getMyRoomsController: RequestHandler = async (req, res) => {
  if (!req.auth) {
    throw new AppError(401, "Authentication required.", "UNAUTHORIZED");
  }

  const query = listRoomsQuerySchema.parse(req.query);

  const result = await getMyRooms(req.auth.userId, query);

  res.status(200).json({
    success: true,
    message: "Study rooms retrieved successfully.",
    data: result,
  });
};

// Discover public study rooms.
export const exploreRoomsController: RequestHandler = async (req, res) => {
  if (!req.auth) {
    throw new AppError(401, "Authentication required.", "UNAUTHORIZED");
  }

  const query = listRoomsQuerySchema.parse(req.query);

  const result = await explorePublicRooms(req.auth.userId, query);

  res.status(200).json({
    success: true,
    message: "Public study rooms retrieved successfully.",
    data: result,
  });
};

export const getRoomDetailsController: RequestHandler = async (req, res) => {
  if (!req.auth) {
    throw new AppError(401, "Authentication required.");
  }

  const { roomId } = roomIdParamSchema.parse(req.params);

  const result = await getRoomDetails(req.auth.userId, roomId);

  res.status(200).json({
    success: true,
    message: "Study room retrieved successfully.",
    data: result,
  });
};

export const updateRoomController: RequestHandler = async (req, res) => {
  if (!req.auth) {
    throw new AppError(401, "Authentication required.");
  }

  const { roomId } = roomIdParamSchema.parse(req.params);

  const input = updateRoomSchema.parse(req.body);

  const room = await updateRoomService(req.auth.userId, roomId, input);

  res.status(200).json({
    success: true,
    message: "Study room updated successfully.",
    data: { room },
  });
};

export const archiveRoomController: RequestHandler = async (req, res) => {
  if (!req.auth) {
    throw new AppError(401, "Authentication required.");
  }

  const { roomId } = roomIdParamSchema.parse(req.params);

  const room = await archiveRoomService(req.auth.userId, roomId);

  // Revoke chat access for every connected member.
  await removeAllUsersFromChatRoom(roomId);

  // Revoke whiteboard access for every connected member.
  await removeAllUsersFromWhiteboardRoom(roomId);

  res.status(200).json({
    success: true,
    message: "Study room archived successfully.",
    data: { room },
  });
};

export const createInvitationController: RequestHandler = async (req, res) => {
  if (!req.auth) {
    throw new AppError(401, "Authentication required.", "UNAUTHORIZED");
  }

  const { roomId } = roomIdParamSchema.parse(req.params);

  const invitation = await createRoomInvitation(req.auth.userId, roomId);

  res.status(201).json({
    success: true,
    message: "Room invitation generated successfully.",
    data: {
      invitation,
    },
  });
};

export const joinRoomController: RequestHandler = async (req, res) => {
  if (!req.auth) {
    throw new AppError(401, "Authentication required.", "UNAUTHORIZED");
  }

  const input = joinRoomSchema.parse(req.body);

  const result = await joinRoomByInvitation(req.auth.userId, input.inviteCode);

  res.status(200).json({
    success: true,
    message: result.alreadyMember
      ? "You are already a member of this room."
      : "You joined the study room successfully.",
    data: result,
  });
};

export const getRoomMembersController: RequestHandler = async (req, res) => {
  if (!req.auth) {
    throw new AppError(401, "Authentication required.");
  }

  const { roomId } = roomIdParamSchema.parse(req.params);

  const result = await getRoomMembers(req.auth.userId, roomId);

  res.status(200).json({
    success: true,
    message: "Room members retrieved successfully.",
    data: result,
  });
};

export const removeRoomMemberController: RequestHandler = async (req, res) => {
  if (!req.auth) {
    throw new AppError(401, "Authentication required.");
  }

  const { roomId, userId } = roomMemberParamsSchema.parse(req.params);

  const result = await removeRoomMember(req.auth.userId, roomId, userId);

  // Immediately revoke the removed member's chat access.
  await removeUserFromChatRoom(roomId, userId);

  // Immediately revoke the removed member's whiteboard access.
  await removeUserFromWhiteboardRoom(roomId, userId);

  res.status(200).json({
    success: true,
    message: "Member removed successfully.",
    data: result,
  });
};

export const updateRoomMemberRoleController: RequestHandler = async (
  req,
  res,
) => {
  if (!req.auth) {
    throw new AppError(401, "Authentication required.");
  }

  const { roomId, userId } = roomMemberParamsSchema.parse(req.params);

  const input = updateMemberRoleSchema.parse(req.body);

  const result = await updateRoomMemberRole(
    req.auth.userId,
    roomId,
    userId,
    input,
  );

  res.status(200).json({
    success: true,
    message: "Member role updated successfully.",
    data: result,
  });
};

export const leaveRoomController: RequestHandler = async (req, res) => {
  if (!req.auth) {
    throw new AppError(401, "Authentication required.", "UNAUTHORIZED");
  }

  const { roomId } = roomIdParamSchema.parse(req.params);

  const result = await leaveRoom(req.auth.userId, roomId);

  // Immediately revoke the leaving member's chat access.
  await removeUserFromChatRoom(roomId, req.auth.userId);

  // Immediately revoke the leaving member's whiteboard access.
  await removeUserFromWhiteboardRoom(roomId, req.auth.userId);

  res.status(200).json({
    success: true,
    message: "You left the study room successfully.",
    data: result,
  });
};

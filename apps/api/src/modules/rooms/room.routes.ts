import { Router } from "express";

import {
  createRoomController,
  getMyRoomsController,
  exploreRoomsController,
  getRoomDetailsController,
  updateRoomController,
  archiveRoomController,
  createInvitationController,
  joinRoomController,
  getRoomMembersController,
  removeRoomMemberController,
  updateRoomMemberRoleController,
  leaveRoomController,
} from "./controllers/room.controller.js";

import { requireAuth } from "../../middleware/requireAuth.js";
import { requireCsrf } from "../../middleware/requireCsrf.js";

export const roomsRouter = Router();

// All room endpoints require authentication.
roomsRouter.use(requireAuth);

// Explore public rooms.
roomsRouter.get("/explore", exploreRoomsController);

// Join using an invitation code.
roomsRouter.post("/join", requireCsrf, joinRoomController);

// Retrieve current user's rooms.
roomsRouter.get("/", getMyRoomsController);

// Create a new study room.
roomsRouter.post("/", requireCsrf, createRoomController);

// Generate or regenerate room invitation.
roomsRouter.post(
  "/:roomId/invitations",
  requireCsrf,
  createInvitationController,
);

// Retrieve room members.
roomsRouter.get("/:roomId/members", getRoomMembersController);

// Remove a room member.
roomsRouter.delete(
  "/:roomId/members/:userId",
  requireCsrf,
  removeRoomMemberController,
);

// Leave the current study room.
roomsRouter.delete("/:roomId/membership", requireCsrf, leaveRoomController);

// Promote or demote a member.
roomsRouter.patch(
  "/:roomId/members/:userId/role",
  requireCsrf,
  updateRoomMemberRoleController,
);

// Retrieve room details.
roomsRouter.get("/:roomId", getRoomDetailsController);

// Update room details.
roomsRouter.patch("/:roomId", requireCsrf, updateRoomController);

// Archive room.
roomsRouter.delete("/:roomId", requireCsrf, archiveRoomController);

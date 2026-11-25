import type { RequestHandler } from "express";

import { AppError } from "../../../shared/errors/AppError.js";

import { roomIdParamSchema } from "../../rooms/schemas/room.schema.js";

import { messageHistoryQuerySchema } from "../schemas/message.schema.js";

import { getRoomMessages } from "../services/message.service.js";

export const getRoomMessagesController: RequestHandler = async (req, res) => {
  if (!req.auth) {
    throw new AppError(401, "Authentication required.", "UNAUTHORIZED");
  }

  const { roomId } = roomIdParamSchema.parse(req.params);

  const query = messageHistoryQuerySchema.parse(req.query);

  const result = await getRoomMessages(req.auth.userId, roomId, query);

  res.status(200).json({
    success: true,
    message: "Chat messages retrieved successfully.",
    data: result,
  });
};

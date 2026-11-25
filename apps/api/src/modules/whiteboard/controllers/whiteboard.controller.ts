import type { RequestHandler } from "express";

import { getWhiteboard } from "../services/whiteboard.service.js";

import { whiteboardRoomParamsSchema } from "../schemas/whiteboard.schema.js";

import { AppError } from "../../../shared/errors/AppError.js";

// --------------------------------------------------
// Retrieve room whiteboard
// --------------------------------------------------

export const getWhiteboardController: RequestHandler = async (req, res) => {
  if (!req.auth) {
    throw new AppError(401, "Authentication required.", "UNAUTHORIZED");
  }

  // Validate room ID.
  const { roomId } = whiteboardRoomParamsSchema.parse(req.params);

  // Retrieve or initialize the room whiteboard.
  const whiteboard = await getWhiteboard(req.auth.userId, roomId);

  res.status(200).json({
    success: true,
    message: "Whiteboard retrieved successfully.",
    data: {
      whiteboard,
    },
  });
};

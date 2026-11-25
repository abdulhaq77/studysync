import { Router } from "express";

import { requireAuth } from "../../middleware/requireAuth.js";

import { getWhiteboardController } from "./controllers/whiteboard.controller.js";

export const whiteboardRouter = Router();

// All Whiteboard endpoints require authentication.
whiteboardRouter.use(requireAuth);

// Retrieve or initialize a Study Room whiteboard.
whiteboardRouter.get("/rooms/:roomId", getWhiteboardController);

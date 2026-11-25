import { Router } from "express";

import { requireAuth } from "../../middleware/requireAuth.js";

import { getRoomMessagesController } from "./controllers/chat.controller.js";

export const chatRouter = Router();

// Every chat history request requires authentication.
chatRouter.use(requireAuth);

// Retrieve paginated messages for a study room.
chatRouter.get("/rooms/:roomId/messages", getRoomMessagesController);

import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { rateLimit } from "express-rate-limit";

import { env } from "./config/env.js";
import { healthRouter } from "./modules/health/health.routes.js";
import { notFoundHandler } from "./middleware/notFound.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { roomsRouter } from "./modules/rooms/room.routes.js";
import { chatRouter } from "./modules/chat/chat.routes.js";
import { tasksRouter } from "./modules/tasks/task.routes.js";
import { whiteboardRouter } from "./modules/whiteboard/whiteboard.routes.js";

const app = express();

// Hide Express fingerprint.
app.disable("x-powered-by");

// Security headers.
app.use(helmet());

// Cross-origin configuration.
app.use(
  cors({
    origin: env.CORS_ORIGIN,
    credentials: true,
  }),
);

// Request parsing.
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

// Cookie parsing.
app.use(cookieParser());

// General API rate limiting.
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
});

app.use("/api/v1", apiLimiter);

// API routes.
app.use("/api/v1/health", healthRouter);
app.use("/api/v1/auth", authRouter);
app.use("/api/v1/rooms", roomsRouter);
app.use("/api/v1/chat", chatRouter);
app.use("/api/v1/tasks", tasksRouter);
app.use("/api/v1/whiteboard", whiteboardRouter);

// Error handling.
app.use(notFoundHandler);
app.use(errorHandler);

export default app;

import { Router } from "express";

import {
  createTaskController,
  getTasksController,
  getTaskController,
  updateTaskController,
  deleteTaskController,
} from "./controllers/task.controller.js";

import { requireAuth } from "../../middleware/requireAuth.js";
import { requireCsrf } from "../../middleware/requireCsrf.js";

export const tasksRouter = Router();

// All task endpoints require authentication.
tasksRouter.use(requireAuth);

// Retrieve tasks.
tasksRouter.get("/", getTasksController);

// Create a task.
tasksRouter.post("/", requireCsrf, createTaskController);

// Retrieve a single task.
tasksRouter.get("/:taskId", getTaskController);

// Update a task.
tasksRouter.patch("/:taskId", requireCsrf, updateTaskController);

// Delete a task.
tasksRouter.delete("/:taskId", requireCsrf, deleteTaskController);

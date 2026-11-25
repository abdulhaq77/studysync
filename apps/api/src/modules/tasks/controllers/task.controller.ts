import type { RequestHandler } from "express";

import {
  createTask,
  getTasks,
  getTask,
  updateTask,
  deleteTask,
} from "../services/task.service.js";

import {
  createTaskSchema,
  updateTaskSchema,
  listTasksQuerySchema,
  taskIdParamSchema,
} from "../schemas/task.schema.js";

import { AppError } from "../../../shared/errors/AppError.js";

// Create a new task.
export const createTaskController: RequestHandler = async (req, res) => {
  if (!req.auth) {
    throw new AppError(401, "Authentication required.", "UNAUTHORIZED");
  }

  const input = createTaskSchema.parse(req.body);

  const task = await createTask(req.auth.userId, input);

  res.status(201).json({
    success: true,
    message: "Task created successfully.",
    data: { task },
  });
};

// Retrieve tasks.
export const getTasksController: RequestHandler = async (req, res) => {
  if (!req.auth) {
    throw new AppError(401, "Authentication required.", "UNAUTHORIZED");
  }

  const query = listTasksQuerySchema.parse(req.query);

  const result = await getTasks(req.auth.userId, query);

  res.status(200).json({
    success: true,
    message: "Tasks retrieved successfully.",
    data: result,
  });
};

// Retrieve a single task.
export const getTaskController: RequestHandler = async (req, res) => {
  if (!req.auth) {
    throw new AppError(401, "Authentication required.", "UNAUTHORIZED");
  }

  const { taskId } = taskIdParamSchema.parse(req.params);

  const task = await getTask(req.auth.userId, taskId);

  res.status(200).json({
    success: true,
    message: "Task retrieved successfully.",
    data: { task },
  });
};

// Update a task.
export const updateTaskController: RequestHandler = async (req, res) => {
  if (!req.auth) {
    throw new AppError(401, "Authentication required.", "UNAUTHORIZED");
  }

  const { taskId } = taskIdParamSchema.parse(req.params);

  const input = updateTaskSchema.parse(req.body);

  const task = await updateTask(req.auth.userId, taskId, input);

  res.status(200).json({
    success: true,
    message: "Task updated successfully.",
    data: { task },
  });
};

// Delete a task.
export const deleteTaskController: RequestHandler = async (req, res) => {
  if (!req.auth) {
    throw new AppError(401, "Authentication required.", "UNAUTHORIZED");
  }

  const { taskId } = taskIdParamSchema.parse(req.params);

  const result = await deleteTask(req.auth.userId, taskId);

  res.status(200).json({
    success: true,
    message: "Task deleted successfully.",
    data: result,
  });
};

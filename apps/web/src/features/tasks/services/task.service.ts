import { api } from "../../../lib/api";

import type {
  ApiResponse,
  CreateTaskInput,
  DeleteTaskResponse,
  ListTasksQuery,
  Task,
  TaskListResult,
  UpdateTaskInput,
} from "../types/task";

export const taskService = {
  // Retrieve tasks with optional filters and pagination.
  async getTasks(query: ListTasksQuery = {}): Promise<TaskListResult> {
    const response = await api.get<ApiResponse<TaskListResult>>("/tasks", {
      params: query,
    });

    return response.data.data;
  },

  // Create a new task.
  async createTask(input: CreateTaskInput): Promise<Task> {
    const response = await api.post<ApiResponse<{ task: Task }>>(
      "/tasks",
      input,
    );

    return response.data.data.task;
  },

  // Retrieve an individual task.
  async getTask(taskId: string): Promise<Task> {
    const response = await api.get<ApiResponse<{ task: Task }>>(
      `/tasks/${taskId}`,
    );

    return response.data.data.task;
  },

  // Update an existing task.
  async updateTask(taskId: string, input: UpdateTaskInput): Promise<Task> {
    const response = await api.patch<ApiResponse<{ task: Task }>>(
      `/tasks/${taskId}`,
      input,
    );

    return response.data.data.task;
  },

  // Delete a task.
  async deleteTask(taskId: string): Promise<DeleteTaskResponse> {
    const response = await api.delete<ApiResponse<DeleteTaskResponse>>(
      `/tasks/${taskId}`,
    );

    return response.data.data;
  },
};

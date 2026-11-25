export type TaskScope = "personal" | "room";

export type TaskStatus = "todo" | "in_progress" | "completed";

export type TaskPriority = "low" | "medium" | "high";

/**
 * User information returned when task references are populated.
 */
export interface TaskUser {
  _id: string;
  name: string;
  avatarUrl?: string | null;
}

/**
 * User references can be IDs or populated user objects.
 */
export type TaskUserReference = string | TaskUser;

/**
 * Task document returned by the API.
 */
export interface Task {
  _id: string;
  scope: TaskScope;
  title: string;
  description: string;
  createdBy: TaskUserReference;
  roomId: string | null;
  assigneeId: TaskUserReference | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Payload for creating a task.
 */
export interface CreateTaskInput {
  scope: TaskScope;
  title: string;
  description?: string;
  roomId?: string;
  assigneeId?: string | null;
  priority?: TaskPriority;
  dueDate?: string | null;
}

/**
 * Payload for updating a task.
 */
export interface UpdateTaskInput {
  title?: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  dueDate?: string | null;
}

/**
 * Task listing filters.
 */
export interface ListTasksQuery {
  page?: number;
  limit?: number;
  scope?: TaskScope;
  roomId?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
}

/**
 * Pagination metadata.
 */
export interface TaskPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/**
 * Paginated task listing.
 */
export interface TaskListResult {
  tasks: Task[];
  pagination: TaskPagination;
}

/**
 * Standard API response envelope.
 */
export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

/**
 * Task creation and retrieval responses.
 */
export interface TaskResponse {
  task: Task;
}

/**
 * Task deletion response.
 */
export interface DeleteTaskResponse {
  taskId: string;
  deleted: boolean;
}

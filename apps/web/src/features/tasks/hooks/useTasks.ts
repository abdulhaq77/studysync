import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { taskService } from "../services/task.service";

import type {
  CreateTaskInput,
  ListTasksQuery,
  UpdateTaskInput,
} from "../types/task";

const TASK_QUERY_KEYS = {
  all: ["tasks"] as const,
  lists: () => ["tasks", "list"] as const,
  list: (query: ListTasksQuery) => ["tasks", "list", query] as const,
  details: () => ["tasks", "detail"] as const,
  detail: (taskId: string) => ["tasks", "detail", taskId] as const,
};

const DEFAULT_QUERY: ListTasksQuery = {
  page: 1,
  limit: 20,
};

export function useTasks(query: ListTasksQuery = DEFAULT_QUERY) {
  const queryClient = useQueryClient();

  // Retrieve tasks.
  const tasksQuery = useQuery({
    queryKey: TASK_QUERY_KEYS.list(query),
    queryFn: () => taskService.getTasks(query),
  });

  // Create a task.
  const createTaskMutation = useMutation({
    mutationFn: (input: CreateTaskInput) => taskService.createTask(input),

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: TASK_QUERY_KEYS.lists(),
      });
    },
  });

  // Update a task.
  const updateTaskMutation = useMutation({
    mutationFn: ({
      taskId,
      input,
    }: {
      taskId: string;
      input: UpdateTaskInput;
    }) => taskService.updateTask(taskId, input),

    onSuccess: async (_task, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: TASK_QUERY_KEYS.lists(),
        }),
        queryClient.invalidateQueries({
          queryKey: TASK_QUERY_KEYS.detail(variables.taskId),
        }),
      ]);
    },
  });

  // Delete a task.
  const deleteTaskMutation = useMutation({
    mutationFn: (taskId: string) => taskService.deleteTask(taskId),

    onSuccess: async (_result, taskId) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: TASK_QUERY_KEYS.lists(),
        }),
        queryClient.removeQueries({
          queryKey: TASK_QUERY_KEYS.detail(taskId),
        }),
      ]);
    },
  });

  return {
    // Task data.
    tasks: tasksQuery.data?.tasks ?? [],
    pagination: tasksQuery.data?.pagination,

    // Query states.
    isLoading: tasksQuery.isLoading,
    isFetching: tasksQuery.isFetching,
    isError: tasksQuery.isError,
    error: tasksQuery.error,

    // Create task.
    createTask: createTaskMutation.mutate,
    createTaskAsync: createTaskMutation.mutateAsync,
    isCreating: createTaskMutation.isPending,
    createTaskError: createTaskMutation.error,

    // Update task.
    updateTask: updateTaskMutation.mutate,
    updateTaskAsync: updateTaskMutation.mutateAsync,
    isUpdating: updateTaskMutation.isPending,

    // Delete task.
    deleteTask: deleteTaskMutation.mutate,
    deleteTaskAsync: deleteTaskMutation.mutateAsync,
    isDeleting: deleteTaskMutation.isPending,

    // Refresh tasks.
    refetch: tasksQuery.refetch,
  };
}

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Loader2,
  Plus,
  RefreshCw,
} from "lucide-react";

import { useTasks } from "../hooks/useTasks";

import { CreateTaskModal } from "../components/CreateTaskModal";
import { EditTaskModal } from "../components/EditTaskModal";
import { TaskList } from "../components/TaskList";

import type {
  CreateTaskInput,
  Task,
  TaskPriority,
  TaskScope,
  TaskStatus,
  UpdateTaskInput,
} from "../types/task";

export function TasksPage() {
  const [page, setPage] = useState(1);
  const [scope, setScope] = useState<TaskScope | "all">("all");
  const [status, setStatus] = useState<TaskStatus | "all">("all");
  const [priority, setPriority] = useState<TaskPriority | "all">("all");

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  const [actionError, setActionError] = useState<string | null>(null);

  const {
    tasks,
    pagination,
    isLoading,
    isFetching,
    isError,
    error,
    createTaskAsync,
    updateTaskAsync,
    deleteTaskAsync,
    isCreating,
    isUpdating,
    isDeleting,
    refetch,
  } = useTasks({
    page,
    limit: 10,
    ...(scope !== "all" ? { scope } : {}),
    ...(status !== "all" ? { status } : {}),
    ...(priority !== "all" ? { priority } : {}),
  });

  async function handleCreateTask(input: CreateTaskInput) {
    setActionError(null);
    await createTaskAsync(input);
  }

  async function handleUpdateTask(input: UpdateTaskInput) {
    if (!editingTask) return;

    setActionError(null);

    await updateTaskAsync({
      taskId: editingTask._id,
      input,
    });
  }

  async function handleStatusChange(taskId: string, newStatus: TaskStatus) {
    try {
      setActionError(null);

      await updateTaskAsync({
        taskId,
        input: { status: newStatus },
      });
    } catch {
      setActionError("Unable to update task status. Please try again.");
    }
  }

  async function handleDeleteTask(taskId: string) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this task?",
    );

    if (!confirmed) return;

    try {
      setActionError(null);
      await deleteTaskAsync(taskId);
    } catch {
      setActionError("Unable to delete this task. Please try again.");
    }
  }

  function handleFilterChange(update: () => void) {
    update();
    setPage(1);
  }

  const completedCount = tasks.filter(
    (task) => task.status === "completed",
  ).length;

  const activeCount = tasks.filter(
    (task) => task.status === "in_progress",
  ).length;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-7 pb-10">
      {/* Page heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            My Tasks
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Organize your work and keep track of your study progress.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsCreateOpen(true)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
        >
          <Plus size={18} />
          Create task
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
              <ClipboardList size={21} />
            </div>

            <div>
              <p className="text-sm text-slate-500">Tasks shown</p>
              <p className="text-2xl font-bold text-slate-900">
                {pagination?.total ?? 0}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-amber-50 p-3 text-amber-600">
              <RefreshCw size={21} />
            </div>

            <div>
              <p className="text-sm text-slate-500">
                In progress (current page)
              </p>
              <p className="text-2xl font-bold text-slate-900">{activeCount}</p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-emerald-50 p-3 text-emerald-600">
              <CheckCircle2 size={21} />
            </div>

            <div>
              <p className="text-sm text-slate-500">Completed (current page)</p>
              <p className="text-2xl font-bold text-slate-900">
                {completedCount}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:flex-wrap sm:items-center">
        <select
          aria-label="Filter by task scope"
          value={scope}
          onChange={(event) =>
            handleFilterChange(() =>
              setScope(event.target.value as TaskScope | "all"),
            )
          }
          className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-500"
        >
          <option value="all">All tasks</option>
          <option value="personal">Personal tasks</option>
          <option value="room">Study room tasks</option>
        </select>

        <select
          aria-label="Filter by status"
          value={status}
          onChange={(event) =>
            handleFilterChange(() =>
              setStatus(event.target.value as TaskStatus | "all"),
            )
          }
          className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-500"
        >
          <option value="all">All statuses</option>
          <option value="todo">To do</option>
          <option value="in_progress">In progress</option>
          <option value="completed">Completed</option>
        </select>

        <select
          aria-label="Filter by priority"
          value={priority}
          onChange={(event) =>
            handleFilterChange(() =>
              setPriority(event.target.value as TaskPriority | "all"),
            )
          }
          className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-500"
        >
          <option value="all">All priorities</option>
          <option value="low">Low priority</option>
          <option value="medium">Medium priority</option>
          <option value="high">High priority</option>
        </select>

        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50 sm:ml-auto"
        >
          <RefreshCw size={15} className={isFetching ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {/* Action error */}
      {actionError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700"
        >
          <AlertCircle size={18} />
          {actionError}
        </div>
      )}

      {/* Task loading */}
      {isLoading ? (
        <div className="flex min-h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white">
          <Loader2 size={30} className="animate-spin text-blue-600" />
        </div>
      ) : isError ? (
        <div className="rounded-2xl border border-red-100 bg-white p-10 text-center">
          <AlertCircle size={30} className="mx-auto text-red-500" />

          <h2 className="mt-4 font-bold text-slate-900">
            Unable to load tasks
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            {error instanceof Error
              ? error.message
              : "Something went wrong. Please try again."}
          </p>

          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-5 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Try again
          </button>
        </div>
      ) : (
        <>
          {/* Task list */}
          <TaskList
            tasks={tasks}
            onStatusChange={(taskId, newStatus) =>
              void handleStatusChange(taskId, newStatus)
            }
            onEdit={setEditingTask}
            onDelete={(taskId) => void handleDeleteTask(taskId)}
            isUpdating={isUpdating}
            isDeleting={isDeleting}
          />

          {/* Pagination */}
          {pagination && pagination.totalPages > 1 && (
            <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row">
              <p className="text-sm text-slate-500">
                Page {pagination.page} of {pagination.totalPages}
              </p>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1 || isFetching}
                  onClick={() => setPage((current) => current - 1)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Previous
                </button>

                <button
                  type="button"
                  disabled={page >= pagination.totalPages || isFetching}
                  onClick={() => setPage((current) => current + 1)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Create task modal */}
      <CreateTaskModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSubmit={handleCreateTask}
        isSubmitting={isCreating}
        submitError={null}
      />

      {/* Edit task modal */}
      <EditTaskModal
        task={editingTask}
        isOpen={!!editingTask}
        onClose={() => setEditingTask(null)}
        onSubmit={handleUpdateTask}
        isSubmitting={isUpdating}
        submitError={actionError}
      />
    </div>
  );
}

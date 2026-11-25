import { CalendarDays, Pencil, Trash2, Users, User } from "lucide-react";

import type { Task, TaskStatus } from "../types/task";

interface TaskListProps {
  tasks: Task[];
  onStatusChange: (taskId: string, status: TaskStatus) => void;
  onEdit: (task: Task) => void;
  onDelete: (taskId: string) => void;
  isUpdating?: boolean;
  isDeleting?: boolean;
}

const priorityStyles = {
  low: "bg-slate-100 text-slate-600",
  medium: "bg-amber-50 text-amber-700",
  high: "bg-red-50 text-red-700",
};

const statusStyles = {
  todo: "bg-slate-100 text-slate-600",
  in_progress: "bg-blue-50 text-blue-700",
  completed: "bg-emerald-50 text-emerald-700",
};

function getUserName(user: Task["assigneeId"]): string | null {
  if (!user) return null;

  return typeof user === "string" ? null : user.name;
}

export function TaskList({
  tasks,
  onStatusChange,
  onEdit,
  onDelete,
  isUpdating = false,
  isDeleting = false,
}: TaskListProps) {
  if (tasks.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
          <CalendarDays size={26} />
        </div>

        <h2 className="mt-5 text-lg font-bold text-slate-900">
          No tasks found
        </h2>

        <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
          Your tasks will appear here once you create them.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {tasks.map((task) => {
        const assigneeName = getUserName(task.assigneeId);

        const isOverdue =
          task.dueDate &&
          new Date(task.dueDate).getTime() < Date.now() &&
          task.status !== "completed";

        return (
          <article
            key={task._id}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-200 sm:p-6"
          >
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                      priorityStyles[task.priority]
                    }`}
                  >
                    {task.priority} priority
                  </span>

                  <span className="flex items-center gap-1 rounded-full bg-slate-50 px-3 py-1 text-xs font-medium text-slate-500">
                    {task.scope === "room" ? (
                      <Users size={12} />
                    ) : (
                      <User size={12} />
                    )}

                    {task.scope === "room" ? "Study room" : "Personal"}
                  </span>
                </div>

                <h3 className="mt-3 text-base font-bold text-slate-900">
                  {task.title}
                </h3>

                {task.description && (
                  <p className="mt-2 whitespace-pre-wrap text-sm text-slate-500">
                    {task.description}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">
                  {task.dueDate && (
                    <span
                      className={`flex items-center gap-1.5 ${
                        isOverdue ? "font-semibold text-red-600" : ""
                      }`}
                    >
                      <CalendarDays size={14} />
                      {isOverdue ? "Overdue:" : "Due:"}{" "}
                      {new Date(task.dueDate).toLocaleDateString()}
                    </span>
                  )}

                  {task.scope === "room" && (
                    <span className="flex items-center gap-1.5">
                      <Users size={14} />

                      {assigneeName
                        ? `Assigned to ${assigneeName}`
                        : "Unassigned"}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                <select
                  aria-label={`Change status of ${task.title}`}
                  value={task.status}
                  disabled={isUpdating}
                  onChange={(event) =>
                    onStatusChange(task._id, event.target.value as TaskStatus)
                  }
                  className={`rounded-lg border-0 px-3 py-2 text-xs font-semibold outline-none ${
                    statusStyles[task.status]
                  } disabled:cursor-not-allowed disabled:opacity-50`}
                >
                  <option value="todo">To do</option>
                  <option value="in_progress">In progress</option>
                  <option value="completed">Completed</option>
                </select>

                <button
                  type="button"
                  onClick={() => onEdit(task)}
                  disabled={isUpdating || isDeleting}
                  aria-label={`Edit ${task.title}`}
                  className="rounded-lg border border-slate-200 p-2.5 text-slate-500 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600 disabled:opacity-40"
                >
                  <Pencil size={16} />
                </button>

                <button
                  type="button"
                  onClick={() => onDelete(task._id)}
                  disabled={isDeleting || isUpdating}
                  aria-label={`Delete ${task.title}`}
                  className="rounded-lg border border-slate-200 p-2.5 text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}

import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, Loader2, X } from "lucide-react";

import { useStudyRooms } from "../../rooms/hooks/useStudyRooms";
import { roomService } from "../../rooms/services/room.service";

import type { CreateTaskInput } from "../types/task";

interface CreateTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (input: CreateTaskInput) => Promise<void>;
  isSubmitting?: boolean;
  submitError?: string | null;
  fixedRoomId?: string;
}

export function CreateTaskModal({
  isOpen,
  onClose,
  onSubmit,
  isSubmitting = false,
  submitError = null,
  fixedRoomId,
}: CreateTaskModalProps) {
  const [scope, setScope] = useState<"personal" | "room">("personal");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [roomId, setRoomId] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [priority, setPriority] = useState<"low" | "medium" | "high">("medium");
  const [dueDate, setDueDate] = useState("");

  // A fixed room ID forces this modal to create a room task.
  const effectiveScope = fixedRoomId ? "room" : scope;
  const effectiveRoomId = fixedRoomId ?? roomId;

  const { rooms, isLoading: isLoadingRooms } = useStudyRooms({
    page: 1,
    limit: 50,
  });

  // Load members for the selected room.
  const membersQuery = useQuery({
    queryKey: ["room-members", effectiveRoomId],
    queryFn: () => roomService.getRoomMembers(effectiveRoomId),
    enabled: isOpen && effectiveScope === "room" && !!effectiveRoomId,
  });

  if (!isOpen) return null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSubmitting || !title.trim()) return;

    if (effectiveScope === "room" && !effectiveRoomId) return;

    const input: CreateTaskInput = {
      scope: effectiveScope,
      title: title.trim(),
      description: description.trim(),
      priority,
      dueDate: dueDate ? new Date(`${dueDate}T23:59:00`).toISOString() : null,

      ...(effectiveScope === "room"
        ? {
            roomId: effectiveRoomId!,
            assigneeId: assigneeId || null,
          }
        : {}),
    };

    try {
      await onSubmit(input);
      onClose();
    } catch {
      // Keep the modal open so the user can retry.
    }
  }

  function handleClose() {
    if (isSubmitting) return;

    setScope("personal");
    setTitle("");
    setDescription("");
    setRoomId("");
    setAssigneeId("");
    setPriority("medium");
    setDueDate("");

    onClose();
  }

  const selectedRoom = rooms.find((room) => room._id === effectiveRoomId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          handleClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-task-title"
        className="my-auto w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl sm:p-7"
      >
        <div className="flex items-center justify-between">
          <div>
            <h2
              id="create-task-title"
              className="text-xl font-bold text-slate-900"
            >
              Create task
            </h2>

            <p className="mt-1 text-sm text-slate-400">
              Add a task to organize your study work.
            </p>
          </div>

          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            aria-label="Close dialog"
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 disabled:opacity-40"
          >
            <X size={19} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-7 space-y-5">
          {/* Task title */}
          <div>
            <label
              htmlFor="task-title"
              className="mb-2 block text-sm font-semibold text-slate-700"
            >
              Task title
            </label>

            <input
              id="task-title"
              required
              minLength={3}
              maxLength={120}
              autoFocus
              disabled={isSubmitting}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Complete mathematics assignment"
              className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 disabled:bg-slate-50"
            />
          </div>

          {/* Description */}
          <div>
            <label
              htmlFor="task-description"
              className="mb-2 block text-sm font-semibold text-slate-700"
            >
              Description
              <span className="ml-1 font-normal text-slate-400">
                (Optional)
              </span>
            </label>

            <textarea
              id="task-description"
              rows={3}
              maxLength={2000}
              disabled={isSubmitting}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Add some details about this task..."
              className="w-full resize-none rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 disabled:bg-slate-50"
            />
          </div>

          {/* Task type */}
          {!fixedRoomId && (
            <div>
              <label
                htmlFor="task-scope"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Task type
              </label>

              <select
                id="task-scope"
                value={scope}
                disabled={isSubmitting}
                onChange={(event) => {
                  const value = event.target.value as "personal" | "room";

                  setScope(value);
                  setRoomId("");
                  setAssigneeId("");
                }}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
              >
                <option value="personal">Personal task</option>
                <option value="room">Study room task</option>
              </select>
            </div>
          )}

          {/* Room selection */}
          {effectiveScope === "room" && (
            <>
              <div>
                <label
                  htmlFor="task-room"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Study room
                </label>

                {fixedRoomId ? (
                  <div className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm font-medium text-blue-700">
                    {selectedRoom?.name ?? "Current study room"}
                  </div>
                ) : (
                  <select
                    id="task-room"
                    required
                    value={roomId}
                    disabled={isSubmitting || isLoadingRooms}
                    onChange={(event) => {
                      setRoomId(event.target.value);
                      setAssigneeId("");
                    }}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 disabled:bg-slate-50"
                  >
                    <option value="">
                      {isLoadingRooms
                        ? "Loading rooms..."
                        : "Select a study room"}
                    </option>

                    {rooms.map((room) => (
                      <option key={room._id} value={room._id}>
                        {room.name}
                      </option>
                    ))}
                  </select>
                )}

                {!fixedRoomId && !isLoadingRooms && rooms.length === 0 && (
                  <p className="mt-2 text-xs text-amber-600">
                    You need to join or create a study room first.
                  </p>
                )}
              </div>

              {/* Assignee */}
              {effectiveRoomId && (
                <div>
                  <label
                    htmlFor="task-assignee"
                    className="mb-2 block text-sm font-semibold text-slate-700"
                  >
                    Assign to
                    <span className="ml-1 font-normal text-slate-400">
                      (Optional)
                    </span>
                  </label>

                  <select
                    id="task-assignee"
                    value={assigneeId}
                    disabled={isSubmitting || membersQuery.isLoading}
                    onChange={(event) => setAssigneeId(event.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 disabled:bg-slate-50"
                  >
                    <option value="">
                      {membersQuery.isLoading
                        ? "Loading members..."
                        : "Unassigned"}
                    </option>

                    {(membersQuery.data?.members ?? []).map((member) =>
                      member.user ? (
                        <option key={member.user.id} value={member.user.id}>
                          {member.user.name}
                        </option>
                      ) : null,
                    )}
                  </select>

                  {membersQuery.isError && (
                    <p className="mt-2 text-xs text-red-500">
                      Unable to load room members.
                    </p>
                  )}
                </div>
              )}
            </>
          )}

          {/* Priority and due date */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="task-priority"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Priority
              </label>

              <select
                id="task-priority"
                value={priority}
                disabled={isSubmitting}
                onChange={(event) =>
                  setPriority(event.target.value as "low" | "medium" | "high")
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="task-due-date"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Due date
              </label>

              <input
                id="task-due-date"
                type="date"
                value={dueDate}
                disabled={isSubmitting}
                onChange={(event) => setDueDate(event.target.value)}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500"
              />
            </div>
          </div>

          {/* Error */}
          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-700"
            >
              <AlertCircle size={17} className="mt-0.5 shrink-0" />
              <p>{submitError}</p>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              className="flex-1 rounded-xl border border-slate-200 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={
                isSubmitting ||
                !title.trim() ||
                (effectiveScope === "room" && !effectiveRoomId) ||
                (!fixedRoomId &&
                  effectiveScope === "room" &&
                  rooms.length === 0)
              }
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Creating...
                </>
              ) : (
                "Create task"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

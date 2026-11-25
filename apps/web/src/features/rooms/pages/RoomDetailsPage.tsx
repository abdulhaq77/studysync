import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Users,
  Lock,
  Globe,
  CalendarDays,
  Loader2,
  Ticket,
  Copy,
  Check,
  LogOut,
  MessageSquare,
  ClipboardList,
  PenTool,
  Plus,
  AlertCircle,
} from "lucide-react";

import { useAuth } from "../../auth/hooks/useAuth";
import { ChatPanel } from "../../chat/components/ChatPanel";
import { WhiteboardWorkspace } from "../../whiteboard/components/WhiteboardWorkspace";

import {
  useCreateRoomInvitation,
  useRoomDetails,
  useRoomMembers,
  useLeaveRoom,
} from "../hooks/useRoomDetails";

import { useTasks } from "../../tasks/hooks/useTasks";

import { CreateTaskModal } from "../../tasks/components/CreateTaskModal";
import { EditTaskModal } from "../../tasks/components/EditTaskModal";
import { TaskList } from "../../tasks/components/TaskList";

import type {
  CreateTaskInput,
  Task,
  TaskStatus,
  UpdateTaskInput,
} from "../../tasks/types/task";

type WorkspaceTab = "chat" | "tasks" | "whiteboard";

async function copyTextToClipboard(text: string): Promise<void> {
  if (navigator.clipboard?.writeText && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Use fallback.
    }
  }

  const textArea = document.createElement("textarea");

  textArea.value = text;
  textArea.setAttribute("readonly", "");

  textArea.style.position = "fixed";
  textArea.style.left = "-9999px";
  textArea.style.top = "0";

  document.body.appendChild(textArea);

  let successful = false;

  try {
    textArea.focus();
    textArea.select();
    successful = document.execCommand("copy");
  } finally {
    textArea.remove();
  }

  if (!successful) {
    throw new Error("Clipboard copy failed.");
  }
}

// --------------------------------------------------
// Room Tasks Workspace
// --------------------------------------------------

function RoomTasksWorkspace({ roomId }: { roomId: string }) {
  const [page, setPage] = useState(1);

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
    scope: "room",
    roomId,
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

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      {/* Heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Room Tasks</h2>

          <p className="mt-1 text-sm text-slate-500">
            Organize and collaborate on your study tasks.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            Refresh
          </button>

          <button
            type="button"
            onClick={() => setIsCreateOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700"
          >
            <Plus size={17} />
            Create task
          </button>
        </div>
      </div>

      {/* Error */}
      {actionError && (
        <div
          role="alert"
          className="mt-5 flex items-center gap-2 rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700"
        >
          <AlertCircle size={18} />
          {actionError}
        </div>
      )}

      {/* Loading */}
      {isLoading ? (
        <div className="flex min-h-64 items-center justify-center">
          <Loader2 size={30} className="animate-spin text-blue-600" />
        </div>
      ) : isError ? (
        <div className="mt-6 rounded-xl border border-red-100 bg-red-50 p-8 text-center">
          <AlertCircle size={28} className="mx-auto text-red-500" />

          <h3 className="mt-3 font-bold text-slate-900">
            Unable to load room tasks
          </h3>

          <p className="mt-2 text-sm text-slate-500">
            {error instanceof Error ? error.message : "Something went wrong."}
          </p>

          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-4 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Try again
          </button>
        </div>
      ) : (
        <>
          <div className="mt-6">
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
          </div>

          {/* Pagination */}
          {pagination && pagination.totalPages > 1 && (
            <div className="mt-5 flex items-center justify-between rounded-xl border border-slate-200 p-4">
              <p className="text-sm text-slate-500">
                Page {pagination.page} of {pagination.totalPages}
              </p>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1 || isFetching}
                  onClick={() => setPage((current) => current - 1)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm disabled:opacity-40"
                >
                  Previous
                </button>

                <button
                  type="button"
                  disabled={page >= pagination.totalPages || isFetching}
                  onClick={() => setPage((current) => current + 1)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Create Modal */}
      <CreateTaskModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSubmit={handleCreateTask}
        isSubmitting={isCreating}
        submitError={actionError}
        fixedRoomId={roomId}
      />

      {/* Edit Modal */}
      <EditTaskModal
        task={editingTask}
        isOpen={!!editingTask}
        onClose={() => setEditingTask(null)}
        onSubmit={handleUpdateTask}
        isSubmitting={isUpdating}
        submitError={actionError}
      />
    </section>
  );
}

// --------------------------------------------------
// Main Room Details Page
// --------------------------------------------------

export function RoomDetailsPage() {
  const { roomId } = useParams<{ roomId: string }>();

  const navigate = useNavigate();

  const leaveMutation = useLeaveRoom();

  const { user } = useAuth();

  const [inviteCode, setInviteCode] = useState<string | null>(null);

  const [copied, setCopied] = useState(false);

  const [copyError, setCopyError] = useState(false);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>("chat");

  const invitationMutation = useCreateRoomInvitation();

  const detailsQuery = useRoomDetails(roomId ?? "");

  const isMember = detailsQuery.data?.isMember ?? false;

  const role = detailsQuery.data?.role ?? null;

  const membersQuery = useRoomMembers(roomId ?? "", isMember);

  const canManageInvitations = role === "owner" || role === "moderator";

  function handleGenerateInvitation() {
    if (!roomId) return;

    setInviteCode(null);
    setCopied(false);
    setCopyError(false);

    invitationMutation.mutate(roomId, {
      onSuccess: (invitation) => {
        setInviteCode(invitation.inviteCode);
      },
    });
  }

  async function handleCopyInvitation() {
    if (!inviteCode) return;

    setCopied(false);
    setCopyError(false);

    try {
      await copyTextToClipboard(inviteCode);
      setCopied(true);
    } catch (error) {
      console.error("Invitation copy failed:", error);
      setCopyError(true);
    }
  }

  function handleLeaveRoom() {
    if (!roomId || role === "owner" || leaveMutation.isPending) {
      return;
    }

    const confirmed = window.confirm(
      "Are you sure you want to leave this study room?",
    );

    if (!confirmed) return;

    leaveMutation.mutate(roomId, {
      onSuccess: () => {
        navigate("/rooms");
      },
    });
  }

  // Loading
  if (detailsQuery.isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="animate-spin text-blue-600" size={32} />
      </div>
    );
  }

  // Error
  if (detailsQuery.isError || !detailsQuery.data) {
    return (
      <div className="mx-auto max-w-3xl p-8 text-center">
        <h2 className="text-xl font-bold text-slate-900">
          Unable to load study room
        </h2>

        <p className="mt-2 text-sm text-slate-500">
          The room may not exist or you may not have permission to access it.
        </p>

        <Link
          to="/dashboard"
          className="mt-5 inline-block text-sm font-semibold text-blue-600"
        >
          Return to dashboard
        </Link>
      </div>
    );
  }

  const { room, memberCount } = detailsQuery.data;

  const members = membersQuery.data?.members ?? [];

  return (
    <div className="mx-auto max-w-362.5 px-5 py-8 md:px-9">
      {/* Back Navigation */}
      <Link
        to="/dashboard"
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-blue-600"
      >
        <ArrowLeft size={17} />
        Back to dashboard
      </Link>

      {/* Room Information */}
      <section className="mt-7 rounded-3xl border border-slate-200 bg-white p-7 shadow-sm">
        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-600">
                {room.subject}
              </span>

              <span className="flex items-center gap-1 text-xs text-slate-400">
                {room.visibility === "private" ? (
                  <Lock size={13} />
                ) : (
                  <Globe size={13} />
                )}

                {room.visibility}
              </span>
            </div>

            <h1 className="mt-4 text-2xl font-bold text-slate-900">
              {room.name}
            </h1>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
              {room.description || "Welcome to your collaborative study room."}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <div className="rounded-xl bg-slate-50 px-4 py-3">
              <p className="text-xs text-slate-400">Members</p>
              <p className="mt-1 text-lg font-bold text-slate-900">
                {memberCount}
              </p>
            </div>

            <div className="rounded-xl bg-slate-50 px-4 py-3">
              <p className="text-xs text-slate-400">Your role</p>
              <p className="mt-1 text-lg font-bold capitalize text-slate-900">
                {role ?? "Visitor"}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Workspace */}
      {isMember && roomId && (
        <section className="mt-8">
          <div className="mb-5">
            <h2 className="text-xl font-bold text-slate-900">
              Study Room Workspace
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Collaborate, communicate and organize your study activities.
            </p>
          </div>

          {/* Workspace Navigation */}
          <div className="mb-5 flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2">
            <button
              type="button"
              onClick={() => setActiveTab("chat")}
              className={`inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition ${
                activeTab === "chat"
                  ? "bg-blue-600 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <MessageSquare size={17} />
              Chat
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("tasks")}
              className={`inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition ${
                activeTab === "tasks"
                  ? "bg-blue-600 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <ClipboardList size={17} />
              Tasks
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("whiteboard")}
              className={`inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition ${
                activeTab === "whiteboard"
                  ? "bg-blue-600 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <PenTool size={17} />
              Whiteboard
            </button>
          </div>

          {/* Chat */}
          {activeTab === "chat" && user && (
            <ChatPanel
              roomId={roomId}
              roomName={room.name}
              currentUserId={user.id}
            />
          )}

          {/* Tasks */}
          {activeTab === "tasks" && <RoomTasksWorkspace roomId={roomId} />}

          {/* Whiteboard */}
          {activeTab === "whiteboard" && (
            <WhiteboardWorkspace roomId={roomId} />
          )}
        </section>
      )}

      {/* Leave Room */}
      {isMember && role !== "owner" && (
        <section className="mt-6 flex flex-col gap-3 rounded-2xl border border-red-100 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-slate-900">
              Leave this study room
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              You will lose access to this room and its members.
            </p>
          </div>

          <button
            type="button"
            onClick={handleLeaveRoom}
            disabled={leaveMutation.isPending}
            className="flex items-center justify-center gap-2 rounded-xl border border-red-200 px-5 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {leaveMutation.isPending ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Leaving...
              </>
            ) : (
              <>
                <LogOut size={16} />
                Leave Room
              </>
            )}
          </button>

          {leaveMutation.isError && (
            <p role="alert" className="text-sm text-red-600">
              {leaveMutation.error.message || "Unable to leave this room."}
            </p>
          )}
        </section>
      )}

      {/* Room Invitations */}
      {isMember && canManageInvitations && (
        <section className="mt-6 rounded-2xl border border-blue-100 bg-white p-6 shadow-sm">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2">
                <Ticket size={19} className="text-blue-600" />

                <h2 className="font-bold text-slate-900">Room invitations</h2>
              </div>

              <p className="mt-2 text-sm text-slate-500">
                Invite students to collaborate in this study room.
              </p>
            </div>

            <button
              type="button"
              disabled={invitationMutation.isPending}
              onClick={handleGenerateInvitation}
              className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {invitationMutation.isPending ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Generating...
                </>
              ) : inviteCode ? (
                "Generate new code"
              ) : (
                "Generate invitation"
              )}
            </button>
          </div>

          {invitationMutation.isError && (
            <p role="alert" className="mt-4 text-sm text-red-600">
              {invitationMutation.error.message ||
                "Unable to generate invitation. Please try again."}
            </p>
          )}

          {inviteCode && (
            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Invitation code
              </p>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <code className="break-all text-lg font-bold tracking-wider text-slate-900">
                  {inviteCode}
                </code>

                <button
                  type="button"
                  onClick={handleCopyInvitation}
                  className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
                >
                  {copied ? (
                    <Check size={16} className="text-green-600" />
                  ) : (
                    <Copy size={16} />
                  )}

                  {copied ? "Copied" : "Copy code"}
                </button>
              </div>

              {copied && (
                <p
                  role="status"
                  className="mt-3 text-xs font-medium text-green-600"
                >
                  Invitation code copied successfully!
                </p>
              )}

              {copyError && (
                <p role="alert" className="mt-3 text-xs text-red-600">
                  Unable to copy automatically. Please copy manually.
                </p>
              )}

              <p className="mt-3 text-xs text-slate-400">
                Share this code with students you want to invite.
              </p>
            </div>
          )}
        </section>
      )}

      {/* Room Members */}
      <section className="mt-8">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Room members</h2>

            <p className="mt-1 text-xs text-slate-400">
              People collaborating in this study room
            </p>
          </div>

          <span className="flex items-center gap-2 text-sm text-slate-500">
            <Users size={17} />
            {memberCount} {memberCount === 1 ? "member" : "members"}
          </span>
        </div>

        {!isMember ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <p className="text-sm text-slate-500">
              Join this public room to view its members.
            </p>
          </div>
        ) : membersQuery.isLoading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-400">
            Loading members...
          </div>
        ) : membersQuery.isError ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-red-500">
            Unable to load room members.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {members.map((member) => (
              <article
                key={member.user?.id ?? `${member.role}-${member.joinedAt}`}
                className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 font-bold text-blue-600">
                  {member.user?.name?.slice(0, 2).toUpperCase() ?? "?"}
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-sm font-bold text-slate-800">
                    {member.user?.name ?? "Unavailable user"}
                  </h3>

                  <p className="mt-1 text-xs capitalize text-slate-500">
                    {member.role}
                  </p>

                  <p className="mt-1 flex items-center gap-1 text-xs text-slate-400">
                    <CalendarDays size={12} />
                    Joined {new Date(member.joinedAt).toLocaleDateString()}
                  </p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

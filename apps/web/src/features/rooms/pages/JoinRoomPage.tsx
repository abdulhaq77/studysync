import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Link2, Loader2, Users } from "lucide-react";

import { useJoinRoom } from "../hooks/useRoomDetails";

export function JoinRoomPage() {
  const [inviteCode, setInviteCode] = useState("");

  const navigate = useNavigate();
  const joinMutation = useJoinRoom();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const code = inviteCode.trim();

    if (!code) return;

    joinMutation.mutate(code, {
      onSuccess: (result) => {
        navigate(`/rooms/${result.room.id}`);
      },
    });
  }

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-2xl items-center justify-center px-5 py-10">
      <div className="w-full rounded-3xl border border-slate-200 bg-white p-8 shadow-sm sm:p-10">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-blue-600"
        >
          <ArrowLeft size={17} />
          Back to dashboard
        </Link>

        <div className="mt-9 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
            <Users size={30} />
          </div>

          <h1 className="mt-6 text-2xl font-bold text-slate-900">
            Join a study room
          </h1>

          <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">
            Enter an invitation code shared by a room owner or moderator to join
            their collaborative learning space.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-9 space-y-5">
          <div>
            <label
              htmlFor="invite-code"
              className="mb-2 block text-sm font-semibold text-slate-700"
            >
              Invitation code
            </label>

            <div className="relative">
              <Link2
                size={18}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                id="invite-code"
                type="text"
                required
                maxLength={64}
                value={inviteCode}
                onChange={(event) => setInviteCode(event.target.value)}
                placeholder="Enter your invitation code"
                disabled={joinMutation.isPending}
                className="w-full rounded-xl border border-slate-200 py-3.5 pl-11 pr-4 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 disabled:bg-slate-50"
              />
            </div>
          </div>

          {joinMutation.isError && (
            <div
              role="alert"
              className="rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-600"
            >
              {joinMutation.error.message ||
                "Unable to join this study room. Please try again."}
            </div>
          )}

          <button
            type="submit"
            disabled={!inviteCode.trim() || joinMutation.isPending}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {joinMutation.isPending ? (
              <>
                <Loader2 size={17} className="animate-spin" />
                Joining room...
              </>
            ) : (
              "Join study room"
            )}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-400">
          Make sure you have a valid invitation code before continuing.
        </p>
      </div>
    </div>
  );
}

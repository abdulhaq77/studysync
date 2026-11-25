import { useState, type FormEvent } from "react";
import { AlertCircle, Loader2, X } from "lucide-react";

import type { CreateStudyRoomInput } from "../types/room";

interface CreateRoomModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (input: CreateStudyRoomInput) => Promise<void>;
  isSubmitting?: boolean;
  submitError?: string | null;
}

export function CreateRoomModal({
  isOpen,
  onClose,
  onSubmit,
  isSubmitting = false,
  submitError = null,
}: CreateRoomModalProps) {
  const [roomName, setRoomName] = useState("");
  const [subject, setSubject] = useState("");

  if (!isOpen) return null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const name = roomName.trim();
    const roomSubject = subject.trim();

    if (!name || !roomSubject || isSubmitting) return;

    try {
      await onSubmit({
        name,
        subject: roomSubject,
      });

      setRoomName("");
      setSubject("");

      onClose();
    } catch {
      // Keep the modal open.
      // The mutation error is displayed through submitError.
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-room-title"
        className="w-full max-w-md rounded-[24px] bg-white p-7 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <div>
            <h2
              id="create-room-title"
              className="text-xl font-bold text-slate-900"
            >
              Create study room
            </h2>

            <p className="mt-1 text-xs text-slate-400">
              Start a new collaborative workspace.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close dialog"
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 disabled:opacity-40"
          >
            <X size={19} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-7 space-y-5">
          <div>
            <label
              htmlFor="room-name"
              className="mb-2 block text-sm font-semibold text-slate-700"
            >
              Room name
            </label>

            <input
              id="room-name"
              required
              minLength={3}
              maxLength={80}
              disabled={isSubmitting}
              value={roomName}
              onChange={(event) => setRoomName(event.target.value)}
              placeholder="e.g. Advanced Mathematics"
              className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 disabled:bg-slate-50"
            />
          </div>

          <div>
            <label
              htmlFor="room-subject"
              className="mb-2 block text-sm font-semibold text-slate-700"
            >
              Subject
            </label>

            <input
              id="room-subject"
              required
              maxLength={100}
              disabled={isSubmitting}
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              placeholder="e.g. Mathematics"
              className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 disabled:bg-slate-50"
            />
          </div>

          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-700"
            >
              <AlertCircle size={17} className="mt-0.5 shrink-0" />

              <p>{submitError}</p>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="flex-1 rounded-xl border border-slate-200 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isSubmitting || !roomName.trim() || !subject.trim()}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Creating...
                </>
              ) : (
                "Create room"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

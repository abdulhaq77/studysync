import { useState, type FormEvent, type KeyboardEvent } from "react";
import { Loader2, Send } from "lucide-react";

interface ChatMessageComposerProps {
  onSend: (content: string) => Promise<void>;
  isSending: boolean;
  disabled?: boolean;
  error?: string | null;
}

const MAX_MESSAGE_LENGTH = 2000;

export function ChatMessageComposer({
  onSend,
  isSending,
  disabled = false,
  error = null,
}: ChatMessageComposerProps) {
  const [message, setMessage] = useState("");

  const normalizedMessage = message.trim();

  const canSend =
    normalizedMessage.length > 0 &&
    normalizedMessage.length <= MAX_MESSAGE_LENGTH &&
    !isSending &&
    !disabled;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!canSend) return;

    try {
      await onSend(normalizedMessage);
      setMessage("");
    } catch {
      // Preserve the draft if sending fails.
      // The parent component displays the error.
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();

      if (canSend) {
        event.currentTarget.form?.requestSubmit();
      }
    }
  }

  return (
    <div className="border-t border-slate-200 bg-white px-4 py-4 md:px-6">
      {error && (
        <p role="alert" className="mb-3 text-xs font-medium text-red-600">
          {error}
        </p>
      )}

      <form onSubmit={handleSubmit}>
        <div
          className={`flex items-end gap-3 rounded-2xl border bg-slate-50 p-2 transition focus-within:border-blue-400 focus-within:ring-4 focus-within:ring-blue-500/10 ${
            disabled ? "border-slate-200 opacity-70" : "border-slate-200"
          }`}
        >
          <textarea
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              disabled ? "Connecting to chat..." : "Write a message..."
            }
            maxLength={MAX_MESSAGE_LENGTH}
            rows={1}
            disabled={disabled || isSending}
            aria-label="Write a chat message"
            className="max-h-32 min-h-11 flex-1 resize-y bg-transparent px-3 py-3 text-sm text-slate-800 outline-none placeholder:text-slate-400 disabled:cursor-not-allowed"
          />

          <button
            type="submit"
            disabled={!canSend}
            aria-label="Send message"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {isSending ? (
              <Loader2 size={19} className="animate-spin" />
            ) : (
              <Send size={18} />
            )}
          </button>
        </div>

        <div className="mt-2 flex items-center justify-between px-1">
          <p className="text-[11px] text-slate-400">
            Enter to send · Shift + Enter for a new line
          </p>

          <span
            className={`text-[11px] ${
              message.length > 1900 ? "text-orange-600" : "text-slate-400"
            }`}
          >
            {message.length}/{MAX_MESSAGE_LENGTH}
          </span>
        </div>
      </form>
    </div>
  );
}

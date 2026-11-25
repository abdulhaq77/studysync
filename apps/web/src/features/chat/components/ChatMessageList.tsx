import { useEffect, useRef, useState } from "react";
import { MessageSquare, Loader2 } from "lucide-react";

import { ChatMessageItem } from "./ChatMessageItem";

import type { ChatMessage } from "../types/chat";

interface ChatMessageListProps {
  messages: ChatMessage[];
  currentUserId: string;
  isLoadingMessages: boolean;
  hasOlderMessages: boolean;
  isLoadingOlderMessages: boolean;
  onLoadOlderMessages: () => Promise<unknown>;
}

export function ChatMessageList({
  messages,
  currentUserId,
  isLoadingMessages,
  hasOlderMessages,
  isLoadingOlderMessages,
  onLoadOlderMessages,
}: ChatMessageListProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const previousLastMessageId = useRef<string | null>(null);

  const isNearBottom = useRef(true);

  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  // Keep track of whether the user is near the latest message.
  function handleScroll() {
    const container = scrollContainerRef.current;

    if (!container) return;

    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;

    isNearBottom.current = distanceFromBottom < 120;
  }

  // Scroll to the latest message on initial load and new messages.
  useEffect(() => {
    const container = scrollContainerRef.current;

    if (!container || messages.length === 0) return;

    const latestMessage = messages[messages.length - 1];

    if (!latestMessage) return;

    const isNewLatestMessage =
      previousLastMessageId.current !== latestMessage._id;

    if (
      previousLastMessageId.current === null ||
      (isNewLatestMessage && isNearBottom.current)
    ) {
      container.scrollTop = container.scrollHeight;
    }

    previousLastMessageId.current = latestMessage._id;
  }, [messages]);

  // Load older messages while preserving the current viewport.
  async function handleLoadOlder() {
    const container = scrollContainerRef.current;

    if (!container || isLoadingHistory || isLoadingOlderMessages) {
      return;
    }

    const previousHeight = container.scrollHeight;
    const previousTop = container.scrollTop;

    setIsLoadingHistory(true);

    try {
      await onLoadOlderMessages();

      requestAnimationFrame(() => {
        const updatedContainer = scrollContainerRef.current;

        if (!updatedContainer) return;

        const heightDifference = updatedContainer.scrollHeight - previousHeight;

        updatedContainer.scrollTop = previousTop + heightDifference;
      });
    } finally {
      setIsLoadingHistory(false);
    }
  }

  if (isLoadingMessages) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Loader2 className="animate-spin text-blue-600" size={26} />
        <span className="ml-3 text-sm text-slate-500">Loading messages...</span>
      </div>
    );
  }

  return (
    <div
      ref={scrollContainerRef}
      onScroll={handleScroll}
      className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-5 md:px-6"
    >
      {hasOlderMessages && (
        <div className="mb-6 flex justify-center">
          <button
            type="button"
            onClick={handleLoadOlder}
            disabled={isLoadingHistory || isLoadingOlderMessages}
            className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {(isLoadingHistory || isLoadingOlderMessages) && (
              <Loader2 size={14} className="animate-spin" />
            )}

            {isLoadingHistory || isLoadingOlderMessages
              ? "Loading older messages..."
              : "Load older messages"}
          </button>
        </div>
      )}

      {messages.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50">
            <MessageSquare size={25} className="text-blue-600" />
          </div>

          <h3 className="mt-4 text-sm font-bold text-slate-800">
            No messages yet
          </h3>

          <p className="mt-1 text-xs text-slate-400">
            Start the conversation with your study group.
          </p>
        </div>
      ) : (
        <div
          role="log"
          aria-label="Chat messages"
          aria-live="polite"
          className="mt-auto space-y-5"
        >
          {messages.map((message) => (
            <ChatMessageItem
              key={message._id}
              message={message}
              currentUserId={currentUserId}
            />
          ))}
        </div>
      )}
    </div>
  );
}

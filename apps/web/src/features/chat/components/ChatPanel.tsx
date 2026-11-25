import { MessageCircle, Wifi, WifiOff } from "lucide-react";

import { useRoomChat } from "../hooks/useRoomChat";

import { ChatMessageList } from "./ChatMessageList";
import { ChatMessageComposer } from "./ChatMessageComposer";

interface ChatPanelProps {
  roomId: string;
  roomName: string;
  currentUserId: string;
}

export function ChatPanel({ roomId, roomName, currentUserId }: ChatPanelProps) {
  const {
    messages,
    isLoadingMessages,
    isMessagesError,
    messagesError,
    hasOlderMessages,
    loadOlderMessages,
    isLoadingOlderMessages,
    isConnected,
    isJoined,
    isJoining,
    connectionError,
    sendMessage,
    isSending,
    sendError,
    resetSendError,
  } = useRoomChat(roomId);

  const connectionLabel = !isConnected
    ? "Connecting..."
    : isJoining
      ? "Joining chat..."
      : isJoined
        ? "Connected"
        : "Waiting to join";

  async function handleSend(content: string): Promise<void> {
    await sendMessage(content);
  }

  return (
    <section className="flex h-[650px] min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* Chat header */}
      <header className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <MessageCircle size={20} />
          </div>

          <div className="min-w-0">
            <h2 className="truncate text-sm font-bold text-slate-900">
              {roomName}
            </h2>

            <p className="mt-0.5 text-xs text-slate-400">
              Study room discussion
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {isConnected && isJoined ? (
            <Wifi size={15} className="text-emerald-600" />
          ) : (
            <WifiOff size={15} className="text-orange-500" />
          )}

          <span
            className={`text-xs font-medium ${
              isConnected && isJoined ? "text-emerald-600" : "text-orange-600"
            }`}
          >
            {connectionLabel}
          </span>
        </div>
      </header>

      {/* Connection feedback */}
      {connectionError && (
        <div
          role="alert"
          className="border-b border-red-100 bg-red-50 px-5 py-2.5 text-xs text-red-600"
        >
          {connectionError}
        </div>
      )}

      {/* Message history error */}
      {isMessagesError && (
        <div
          role="alert"
          className="border-b border-red-100 bg-red-50 px-5 py-2.5 text-xs text-red-600"
        >
          Unable to load chat history: {messagesError?.message}
        </div>
      )}

      {/* Message list */}
      <ChatMessageList
        messages={messages}
        currentUserId={currentUserId}
        isLoadingMessages={isLoadingMessages}
        hasOlderMessages={hasOlderMessages ?? false}
        isLoadingOlderMessages={isLoadingOlderMessages}
        onLoadOlderMessages={loadOlderMessages}
      />

      {/* Message composer */}
      <ChatMessageComposer
        onSend={handleSend}
        isSending={isSending}
        disabled={!isConnected || !isJoined}
        error={sendError?.message ?? null}
      />

      {sendError && (
        <div className="px-5 pb-3">
          <button
            type="button"
            onClick={resetSendError}
            className="text-xs font-medium text-blue-600 hover:underline"
          >
            Dismiss error
          </button>
        </div>
      )}
    </section>
  );
}

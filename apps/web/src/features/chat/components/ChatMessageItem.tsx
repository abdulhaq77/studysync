import type { ChatMessage } from "../types/chat";

interface ChatMessageItemProps {
  message: ChatMessage;
  currentUserId: string;
}

export function ChatMessageItem({
  message,
  currentUserId,
}: ChatMessageItemProps) {
  const isOwnMessage = message.sender._id === currentUserId;

  const formattedTime = new Date(message.createdAt).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  const initials = message.sender.name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      className={`flex w-full gap-3 ${
        isOwnMessage ? "justify-end" : "justify-start"
      }`}
    >
      {!isOwnMessage && (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-blue-100 text-xs font-bold text-blue-700">
          {message.sender.avatarUrl ? (
            <img
              src={message.sender.avatarUrl}
              alt={message.sender.name}
              className="h-full w-full object-cover"
            />
          ) : (
            initials
          )}
        </div>
      )}

      <div
        className={`flex max-w-[80%] flex-col ${
          isOwnMessage ? "items-end" : "items-start"
        }`}
      >
        <div className="mb-1 flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-600">
            {isOwnMessage ? "You" : message.sender.name}
          </span>

          <time
            dateTime={message.createdAt}
            className="text-[10px] text-slate-400"
          >
            {formattedTime}
          </time>
        </div>

        <div
          className={`rounded-2xl px-4 py-3 text-sm leading-relaxed wrap-break-word whitespace-pre-wrap ${
            isOwnMessage
              ? "rounded-br-sm bg-blue-600 text-white"
              : "rounded-bl-sm border border-slate-200 bg-white text-slate-700"
          }`}
        >
          {message.content}
        </div>
      </div>
    </div>
  );
}

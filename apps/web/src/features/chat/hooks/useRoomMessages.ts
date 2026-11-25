import { useInfiniteQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { chatService } from "../services/chat.service";

const MESSAGE_PAGE_SIZE = 30;

export const chatQueryKeys = {
  all: ["chat"] as const,

  roomMessages: (roomId: string) =>
    ["chat", "rooms", roomId, "messages"] as const,
};

export function useRoomMessages(roomId: string) {
  const messagesQuery = useInfiniteQuery({
    queryKey: chatQueryKeys.roomMessages(roomId),

    queryFn: ({ pageParam }) =>
      chatService.getRoomMessages(roomId, {
        limit: MESSAGE_PAGE_SIZE,
        before: pageParam,
      }),

    initialPageParam: undefined as string | undefined,

    getNextPageParam: (lastPage) =>
      lastPage.pagination.hasMore
        ? (lastPage.pagination.nextCursor ?? undefined)
        : undefined,

    enabled: Boolean(roomId),
  });

  // Older pages are returned before newer pages in chronological order.
  const messages = useMemo(
    () =>
      messagesQuery.data?.pages
        .slice()
        .reverse()
        .flatMap((page) => page.messages) ?? [],
    [messagesQuery.data],
  );

  return {
    ...messagesQuery,

    messages,

    loadOlderMessages: messagesQuery.fetchNextPage,

    hasOlderMessages: messagesQuery.hasNextPage,

    isLoadingOlderMessages: messagesQuery.isFetchingNextPage,
  };
}

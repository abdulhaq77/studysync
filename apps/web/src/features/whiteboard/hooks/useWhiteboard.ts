import { useQuery } from "@tanstack/react-query";

import { whiteboardService } from "../services/whiteboard.service";

// --------------------------------------------------
// Whiteboard query keys
// --------------------------------------------------

export const WHITEBOARD_QUERY_KEYS = {
  all: ["whiteboard"] as const,

  detail: (roomId: string) => ["whiteboard", roomId] as const,
};

// --------------------------------------------------
// Whiteboard data hook
// --------------------------------------------------

export function useWhiteboard(roomId: string) {
  const whiteboardQuery = useQuery({
    queryKey: WHITEBOARD_QUERY_KEYS.detail(roomId),

    queryFn: () => whiteboardService.getWhiteboard(roomId),

    enabled: Boolean(roomId),
  });

  return {
    // Whiteboard data.
    whiteboard: whiteboardQuery.data,

    // Query states.
    isLoading: whiteboardQuery.isLoading,
    isFetching: whiteboardQuery.isFetching,
    isError: whiteboardQuery.isError,
    error: whiteboardQuery.error,

    // Manual refresh.
    refetch: whiteboardQuery.refetch,
  };
}

import { useQuery } from "@tanstack/react-query";

import { roomService } from "../services/room.service";

import type { ListStudyRoomsQuery } from "../types/room";

const exploreRoomQueryKeys = {
  all: ["rooms", "explore"] as const,
  list: (query: ListStudyRoomsQuery) => ["rooms", "explore", query] as const,
};

const DEFAULT_QUERY: ListStudyRoomsQuery = {
  page: 1,
  limit: 12,
};

export function useExploreRooms(query: ListStudyRoomsQuery = DEFAULT_QUERY) {
  const roomsQuery = useQuery({
    queryKey: exploreRoomQueryKeys.list(query),
    queryFn: () => roomService.exploreRooms(query),
  });

  return {
    rooms: roomsQuery.data?.rooms ?? [],
    pagination: roomsQuery.data?.pagination,
    isLoading: roomsQuery.isLoading,
    isFetching: roomsQuery.isFetching,
    isError: roomsQuery.isError,
    error: roomsQuery.error,
    refetch: roomsQuery.refetch,
  };
}

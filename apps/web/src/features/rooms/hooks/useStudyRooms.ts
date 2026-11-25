import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { roomService } from "../services/room.service";

import type { CreateStudyRoomInput, ListStudyRoomsQuery } from "../types/room";

const ROOM_QUERY_KEYS = {
  all: ["rooms"] as const,
  myRooms: (query: ListStudyRoomsQuery) => ["rooms", "mine", query] as const,
};

const DEFAULT_QUERY: ListStudyRoomsQuery = {
  page: 1,
  limit: 12,
};

export function useStudyRooms(query: ListStudyRoomsQuery = DEFAULT_QUERY) {
  const queryClient = useQueryClient();

  // Fetch rooms belonging to the authenticated user.
  const roomsQuery = useQuery({
    queryKey: ROOM_QUERY_KEYS.myRooms(query),
    queryFn: () => roomService.getMyRooms(query),
  });

  // Create a new study room.
  const createRoomMutation = useMutation({
    mutationFn: (input: CreateStudyRoomInput) => roomService.createRoom(input),

    onSuccess: async () => {
      // Refresh all cached pages of the user's rooms.
      await queryClient.invalidateQueries({
        queryKey: ROOM_QUERY_KEYS.myRooms({
          page: 1,
          limit: 12,
        }).slice(0, 2),
      });
    },
  });

  return {
    // Room data.
    rooms: roomsQuery.data?.rooms ?? [],
    pagination: roomsQuery.data?.pagination,

    // Query states.
    isLoading: roomsQuery.isLoading,
    isFetching: roomsQuery.isFetching,
    isError: roomsQuery.isError,
    error: roomsQuery.error,

    // Mutation actions.
    createRoom: createRoomMutation.mutate,
    createRoomAsync: createRoomMutation.mutateAsync,

    // Mutation states.
    isCreating: createRoomMutation.isPending,
    createRoomError: createRoomMutation.error,
    isCreateRoomError: createRoomMutation.isError,

    // Manual refresh.
    refetch: roomsQuery.refetch,
  };
}

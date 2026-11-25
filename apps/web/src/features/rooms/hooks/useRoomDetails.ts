import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { roomService } from "../services/room.service";

const roomQueryKeys = {
  details: (roomId: string) => ["rooms", "details", roomId] as const,
  members: (roomId: string) => ["rooms", "members", roomId] as const,
};

// Fetch room details.
export function useRoomDetails(roomId: string) {
  return useQuery({
    queryKey: roomQueryKeys.details(roomId),
    queryFn: () => roomService.getRoomDetails(roomId),
    enabled: Boolean(roomId),
  });
}

// Fetch room members.
export function useRoomMembers(roomId: string, enabled = true) {
  return useQuery({
    queryKey: roomQueryKeys.members(roomId),
    queryFn: () => roomService.getRoomMembers(roomId),
    enabled: Boolean(roomId) && enabled,
  });
}

// Generate a room invitation.
export function useCreateRoomInvitation() {
  return useMutation({
    mutationFn: (roomId: string) => roomService.createInvitation(roomId),
  });
}

// Join a study room using an invitation code.
export function useJoinRoom() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (inviteCode: string) => roomService.joinRoom(inviteCode),

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["rooms"],
      });
    },
  });
}

// Leave a study room.
export function useLeaveRoom() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (roomId: string) => roomService.leaveRoom(roomId),

    onSuccess: async (_result, roomId) => {
      // Refresh the current user's room list.
      await queryClient.invalidateQueries({
        queryKey: ["rooms", "mine"],
      });

      // Remove cached data for the room that was left.
      queryClient.removeQueries({
        queryKey: roomQueryKeys.details(roomId),
      });

      queryClient.removeQueries({
        queryKey: roomQueryKeys.members(roomId),
      });
    },
  });
}

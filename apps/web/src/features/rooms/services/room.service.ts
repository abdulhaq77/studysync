import { api } from "../../../lib/api";

import type {
  ApiResponse,
  CreateRoomResponse,
  CreateStudyRoomInput,
  ListStudyRoomsQuery,
  PaginatedResult,
  StudyRoom,
  RoomDetailsResult,
  RoomMembersResult,
  RoomInvitation,
  JoinRoomResult,
  ExploreRoomsResult,
} from "../types/room";

export const roomService = {
  // Retrieve rooms belonging to the authenticated user.
  async getMyRooms(
    query: ListStudyRoomsQuery = {},
  ): Promise<PaginatedResult<StudyRoom>> {
    const response = await api.get<ApiResponse<PaginatedResult<StudyRoom>>>(
      "/rooms",
      { params: query },
    );

    return response.data.data;
  },

  // Retrieve publicly available study rooms.
  async exploreRooms(
    query: ListStudyRoomsQuery = {},
  ): Promise<ExploreRoomsResult> {
    const response = await api.get<ApiResponse<ExploreRoomsResult>>(
      "/rooms/explore",
      { params: query },
    );

    return response.data.data;
  },

  // Create a new study room.
  async createRoom(input: CreateStudyRoomInput): Promise<StudyRoom> {
    const response = await api.post<ApiResponse<CreateRoomResponse>>(
      "/rooms",
      input,
    );

    return response.data.data.room;
  },

  // Retrieve individual room details.
  async getRoomDetails(roomId: string): Promise<RoomDetailsResult> {
    const response = await api.get<ApiResponse<RoomDetailsResult>>(
      `/rooms/${roomId}`,
    );

    return response.data.data;
  },

  // Retrieve room members.
  async getRoomMembers(roomId: string): Promise<RoomMembersResult> {
    const response = await api.get<ApiResponse<RoomMembersResult>>(
      `/rooms/${roomId}/members`,
    );

    return response.data.data;
  },

  // Generate a room invitation.
  async createInvitation(roomId: string): Promise<RoomInvitation> {
    const response = await api.post<
      ApiResponse<{ invitation: RoomInvitation }>
    >(`/rooms/${roomId}/invitations`);

    return response.data.data.invitation;
  },

  // Join a room using an invitation code.
  async joinRoom(inviteCode: string): Promise<JoinRoomResult> {
    const response = await api.post<ApiResponse<JoinRoomResult>>(
      "/rooms/join",
      { inviteCode },
    );

    return response.data.data;
  },

  // Leave a study room.
  async leaveRoom(roomId: string): Promise<{ roomId: string; left: boolean }> {
    const response = await api.delete<
      ApiResponse<{ roomId: string; left: boolean }>
    >(`/rooms/${roomId}/membership`);

    return response.data.data;
  },
};

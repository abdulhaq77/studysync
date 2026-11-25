export type RoomVisibility = "public" | "private";

export type RoomMemberRole = "owner" | "moderator" | "member";

export type StudyRoomTheme = "blue" | "violet" | "emerald";

/**
 * Room data returned by the backend.
 */
export interface StudyRoom {
  _id: string;
  name: string;
  description: string;
  subject: string;
  visibility: RoomVisibility;
  ownerId: string;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  role?: RoomMemberRole;
}

/**
 * Payload for creating a study room.
 */
export interface CreateStudyRoomInput {
  name: string;
  subject: string;
  description?: string;
  visibility?: RoomVisibility;
}

/**
 * Room listing filters.
 */
export interface ListStudyRoomsQuery {
  page?: number;
  limit?: number;
  visibility?: RoomVisibility;
  search?: string;
}

/**
 * Pagination metadata.
 */
export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/**
 * Generic paginated API response data.
 */
export interface PaginatedResult<T> {
  rooms: T[];
  pagination: Pagination;
}

/**
 * Standard API response envelope.
 */
export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

/**
 * Room creation response.
 */
export interface CreateRoomResponse {
  room: StudyRoom;
}

export interface RoomDetailsResult {
  room: StudyRoom;
  role: RoomMemberRole | null;
  isMember: boolean;
  memberCount: number;
}

export interface RoomMember {
  user: {
    id: string;
    name: string;
    avatarUrl: string | null;
    bio: string;
  } | null;
  role: RoomMemberRole;
  joinedAt: string;
}

export interface RoomMembersResult {
  members: RoomMember[];
  total: number;
}

export interface RoomInvitation {
  roomId: string;
  inviteCode: string;
}

export interface JoinedRoom {
  _id: string;
  id: string;
  name: string;
  description: string;
  subject: string;
  visibility: RoomVisibility;
  ownerId: string;
}

export interface JoinRoomResult {
  room: JoinedRoom;
  role: RoomMemberRole;
  alreadyMember: boolean;
}

/**
 * Owner information returned with public rooms.
 */
export interface ExploreRoomOwner {
  _id: string;
  name: string;
  avatarUrl?: string | null;
}

/**
 * Public study room returned by the Explore API.
 */
export interface ExploreStudyRoom {
  _id: string;
  name: string;
  description: string;
  subject: string;
  visibility: "public";
  ownerId: ExploreRoomOwner | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Paginated public room results.
 */
export type ExploreRoomsResult = PaginatedResult<ExploreStudyRoom>;

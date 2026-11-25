import { api } from "../../../lib/api";

import type {
  ChatApiResponse,
  MessageHistoryQuery,
  RoomMessagesResult,
} from "../types/chat";

export const chatService = {
  /**
   * Retrieve paginated messages for a study room.
   */
  async getRoomMessages(
    roomId: string,
    query: MessageHistoryQuery = {},
  ): Promise<RoomMessagesResult> {
    const response = await api.get<ChatApiResponse<RoomMessagesResult>>(
      `/chat/rooms/${roomId}/messages`,
      {
        params: query,
      },
    );

    return response.data.data;
  },
};

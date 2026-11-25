import { api } from "../../../lib/api";

import type { Whiteboard, WhiteboardApiResponse } from "../types/whiteboard";

// --------------------------------------------------
// Whiteboard API service
// --------------------------------------------------

export const whiteboardService = {
  // Retrieve or initialize a Study Room whiteboard.
  async getWhiteboard(roomId: string): Promise<Whiteboard> {
    const response = await api.get<
      WhiteboardApiResponse<{ whiteboard: Whiteboard }>
    >(`/whiteboard/rooms/${roomId}`);

    return response.data.data.whiteboard;
  },
};

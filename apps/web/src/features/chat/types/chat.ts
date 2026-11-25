export interface ChatMessageSender {
  _id: string;
  name: string;
  avatarUrl: string | null;
}

export interface ChatMessage {
  _id: string;
  roomId: string;
  sender: ChatMessageSender;
  content: string;
  createdAt: string;
}

export interface MessageHistoryQuery {
  limit?: number;
  before?: string;
}

export interface MessagePagination {
  limit: number;
  hasMore: boolean;
  nextCursor: string | null;
}

export interface RoomMessagesResult {
  messages: ChatMessage[];
  pagination: MessagePagination;
}

export interface ChatApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface ChatSocketAck {
  success: boolean;
  message: string;
  data?: ChatMessage;
}

export interface JoinChatPayload {
  roomId: string;
}

export interface SendChatMessagePayload {
  roomId: string;
  content: string;
}

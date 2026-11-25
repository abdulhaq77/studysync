import { useCallback, useEffect, useState } from "react";

import {
  useMutation,
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query";

import { useRoomMessages, chatQueryKeys } from "./useRoomMessages";

import {
  connectChatSocket,
  disconnectChatSocket,
  joinChatRoom,
  sendChatMessage,
} from "../services/chat.socket";

import type {
  ChatMessage,
  ChatSocketAck,
  RoomMessagesResult,
} from "../types/chat";

type RoomMessagesCache = InfiniteData<RoomMessagesResult, string | undefined>;

// Add a message to the latest cached page without creating duplicates.
function addMessageToCache(
  queryClient: ReturnType<typeof useQueryClient>,
  roomId: string,
  message: ChatMessage,
): void {
  const queryKey = chatQueryKeys.roomMessages(roomId);

  queryClient.setQueryData<RoomMessagesCache>(queryKey, (current) => {
    if (!current || current.pages.length === 0) {
      return current;
    }

    const alreadyExists = current.pages.some((page) =>
      page.messages.some((item) => item._id === message._id),
    );

    if (alreadyExists) {
      return current;
    }

    return {
      ...current,
      pages: current.pages.map((page, index) =>
        index === 0
          ? {
              ...page,
              messages: [...page.messages, message],
            }
          : page,
      ),
    };
  });

  // Fetch history if the cache has not loaded yet.
  if (!queryClient.getQueryData(queryKey)) {
    void queryClient.invalidateQueries({ queryKey });
  }
}

export function useRoomChat(roomId: string) {
  const queryClient = useQueryClient();

  const {
    messages,
    isLoading: isLoadingMessages,
    isError: isMessagesError,
    error: messagesError,
    hasOlderMessages,
    loadOlderMessages,
    isLoadingOlderMessages,
  } = useRoomMessages(roomId);

  const [isConnected, setIsConnected] = useState(false);
  const [isJoined, setIsJoined] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);

  // Establish the connection and join the authorized room.
  useEffect(() => {
    if (!roomId) return;

    let disposed = false;

    const socket = connectChatSocket();

    setIsConnected(socket.connected);
    setIsJoined(false);
    setConnectionError(null);

    const handleJoin = async () => {
      if (disposed) return;

      setIsJoining(true);
      setConnectionError(null);

      try {
        const response = await joinChatRoom(roomId);

        if (disposed) return;

        if (!response.success) {
          throw new Error(response.message);
        }

        setIsJoined(true);
      } catch (error) {
        if (!disposed) {
          setIsJoined(false);
          setConnectionError(
            error instanceof Error
              ? error.message
              : "Unable to join room chat.",
          );
        }
      } finally {
        if (!disposed) {
          setIsJoining(false);
        }
      }
    };

    const handleConnect = () => {
      setIsConnected(true);
      void handleJoin();
    };

    const handleDisconnect = () => {
      setIsConnected(false);
      setIsJoined(false);
      setIsJoining(false);
    };

    const handleConnectError = (error: Error) => {
      setIsConnected(false);
      setConnectionError(error.message);
    };

    const handleIncomingMessage = (message: ChatMessage) => {
      if (message.roomId !== roomId) return;

      addMessageToCache(queryClient, roomId, message);
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleConnectError);
    socket.on("chat:message", handleIncomingMessage);

    if (socket.connected) {
      void handleJoin();
    }

    return () => {
      disposed = true;

      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("connect_error", handleConnectError);
      socket.off("chat:message", handleIncomingMessage);

      // Disconnecting automatically removes this socket from its rooms.
      disconnectChatSocket();
    };
  }, [roomId, queryClient]);

  // Send messages through the authenticated Socket.IO connection.
  const sendMutation = useMutation({
    mutationFn: async (content: string): Promise<ChatMessage> => {
      const normalizedContent = content.trim();

      if (!normalizedContent || normalizedContent.length > 2000) {
        throw new Error("Message must contain 1–2000 characters.");
      }

      if (!isConnected || !isJoined) {
        throw new Error("Join the room chat before sending messages.");
      }

      const response: ChatSocketAck = await sendChatMessage(
        roomId,
        normalizedContent,
      );

      if (!response.success || !response.data) {
        throw new Error(response.message || "Unable to send message.");
      }

      return response.data;
    },

    onSuccess: (message) => {
      addMessageToCache(queryClient, roomId, message);
    },
  });

  const sendMessage = useCallback(
    (content: string) => sendMutation.mutateAsync(content),
    [sendMutation.mutateAsync],
  );

  return {
    messages,

    // Message history.
    isLoadingMessages,
    isMessagesError,
    messagesError,
    hasOlderMessages,
    loadOlderMessages,
    isLoadingOlderMessages,

    // Socket connection.
    isConnected,
    isJoined,
    isJoining,
    connectionError,

    // Sending messages.
    sendMessage,
    isSending: sendMutation.isPending,
    sendError: sendMutation.error,
    resetSendError: sendMutation.reset,
  };
}

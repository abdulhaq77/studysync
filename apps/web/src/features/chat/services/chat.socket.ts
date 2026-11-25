import { io, type Socket } from "socket.io-client";

import { api } from "../../../lib/api";

import type {
  ChatSocketAck,
  JoinChatPayload,
  SendChatMessagePayload,
} from "../types/chat";

// Derive the Socket.IO server URL from the existing API configuration.
const API_BASE_URL = api.defaults.baseURL || "http://localhost:5000/api/v1";

const SOCKET_URL = API_BASE_URL.replace(/\/api\/v1\/?$/, "");

const SOCKET_ACK_TIMEOUT = 5000;

let chatSocket: Socket | null = null;

// Get or create the shared Socket.IO connection.
function getChatSocket(): Socket {
  if (!chatSocket) {
    chatSocket = io(SOCKET_URL, {
      autoConnect: false,
      withCredentials: true,
    });
  }

  return chatSocket;
}

// Establish the connection.
export function connectChatSocket(): Socket {
  const socket = getChatSocket();

  if (!socket.active) {
    socket.connect();
  }

  return socket;
}

// Disconnect and reset the shared connection.
export function disconnectChatSocket(): void {
  if (chatSocket) {
    chatSocket.disconnect();
    chatSocket = null;
  }
}

// Emit an event and wait for its acknowledgement.
function emitWithAck(
  event: "chat:join" | "chat:leave" | "chat:send",
  payload: JoinChatPayload | SendChatMessagePayload,
): Promise<ChatSocketAck> {
  const socket = getChatSocket();

  if (!socket.connected) {
    return Promise.reject(new Error("Chat server is not connected."));
  }

  return new Promise((resolve, reject) => {
    socket
      .timeout(SOCKET_ACK_TIMEOUT)
      .emit(event, payload, (error: Error | null, response: ChatSocketAck) => {
        if (error) {
          reject(new Error("Chat server acknowledgement timed out."));
          return;
        }

        resolve(response);
      });
  });
}

// Join an authorized study room chat.
export async function joinChatRoom(roomId: string): Promise<ChatSocketAck> {
  return emitWithAck("chat:join", { roomId });
}

// Leave a study room chat.
export async function leaveChatRoom(roomId: string): Promise<ChatSocketAck> {
  return emitWithAck("chat:leave", { roomId });
}

// Send a message through Socket.IO.
export async function sendChatMessage(
  roomId: string,
  content: string,
): Promise<ChatSocketAck> {
  return emitWithAck("chat:send", {
    roomId,
    content,
  });
}

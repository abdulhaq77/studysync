import { io, type Socket } from "socket.io-client";

import { api } from "../../../lib/api";

import type {
  WhiteboardJoinPayload,
  WhiteboardOperationPayload,
  WhiteboardSocketAck,
  WhiteboardOperationBroadcast,
  WhiteboardSyncPayload,
  WhiteboardCursorPayload,
  RemoteWhiteboardCursor,
  WhiteboardPresencePayload,
} from "../types/whiteboard";

// --------------------------------------------------
// Socket event contracts
// --------------------------------------------------

interface WhiteboardServerToClientEvents {
  "whiteboard:operation": (payload: WhiteboardOperationBroadcast) => void;

  "whiteboard:sync": (payload: WhiteboardSyncPayload) => void;

  "whiteboard:cursor": (payload: RemoteWhiteboardCursor) => void;

  "whiteboard:presence": (payload: WhiteboardPresencePayload) => void;

  "whiteboard:access-revoked": (payload: {
    roomId: string;
    reason: string;
    message: string;
  }) => void;
}

interface WhiteboardClientToServerEvents {
  "whiteboard:join": (
    payload: WhiteboardJoinPayload,
    acknowledge: (response: WhiteboardSocketAck) => void,
  ) => void;

  "whiteboard:leave": (
    payload: WhiteboardJoinPayload,
    acknowledge: (response: WhiteboardSocketAck) => void,
  ) => void;

  "whiteboard:operation": (
    payload: WhiteboardOperationPayload,
    acknowledge: (response: WhiteboardSocketAck) => void,
  ) => void;

  "whiteboard:cursor": (payload: WhiteboardCursorPayload) => void;
}

// --------------------------------------------------
// Socket configuration
// --------------------------------------------------

type WhiteboardSocket = Socket<
  WhiteboardServerToClientEvents,
  WhiteboardClientToServerEvents
>;

const ACK_TIMEOUT = 5000;

let whiteboardSocket: WhiteboardSocket | null = null;

// --------------------------------------------------
// Create socket connection
// --------------------------------------------------

function createWhiteboardSocket(): WhiteboardSocket {
  const socketUrl = (api.defaults.baseURL ?? "").replace(/\/api\/v1\/?$/, "");

  return io(socketUrl || undefined, {
    autoConnect: false,

    // Send existing HTTP-only authentication cookies.
    withCredentials: true,
  }) as WhiteboardSocket;
}

// --------------------------------------------------
// Get shared Whiteboard socket instance
// --------------------------------------------------

export function getWhiteboardSocket(): WhiteboardSocket {
  if (!whiteboardSocket) {
    whiteboardSocket = createWhiteboardSocket();
  }

  return whiteboardSocket;
}

// --------------------------------------------------
// Connect Whiteboard socket
// --------------------------------------------------

export function connectWhiteboardSocket(): WhiteboardSocket {
  const socket = getWhiteboardSocket();

  if (!socket.connected) {
    socket.connect();
  }

  return socket;
}

// --------------------------------------------------
// Disconnect Whiteboard socket
// --------------------------------------------------

export function disconnectWhiteboardSocket(): void {
  if (!whiteboardSocket) return;

  whiteboardSocket.disconnect();

  whiteboardSocket = null;
}

// --------------------------------------------------
// Generic acknowledgement handler
// --------------------------------------------------

function emitWithAck(
  emit: (
    acknowledge: (error: Error | null, response: WhiteboardSocketAck) => void,
  ) => void,
): Promise<WhiteboardSocketAck> {
  const socket = getWhiteboardSocket();

  if (!socket.connected) {
    return Promise.reject(new Error("Whiteboard socket is not connected."));
  }

  return new Promise((resolve, reject) => {
    emit((error, response) => {
      if (error) {
        reject(new Error("Whiteboard request timed out. Please try again."));

        return;
      }

      resolve(response);
    });
  });
}

// --------------------------------------------------
// Join Whiteboard
// --------------------------------------------------

export function joinWhiteboardRoom(
  roomId: string,
): Promise<WhiteboardSocketAck> {
  const socket = getWhiteboardSocket();

  return emitWithAck((acknowledge) => {
    socket
      .timeout(ACK_TIMEOUT)
      .emit("whiteboard:join", { roomId }, acknowledge);
  });
}

// --------------------------------------------------
// Leave Whiteboard
// --------------------------------------------------

export function leaveWhiteboardRoom(
  roomId: string,
): Promise<WhiteboardSocketAck> {
  const socket = getWhiteboardSocket();

  return emitWithAck((acknowledge) => {
    socket
      .timeout(ACK_TIMEOUT)
      .emit("whiteboard:leave", { roomId }, acknowledge);
  });
}

// --------------------------------------------------
// Apply drawing operation
// --------------------------------------------------

export function sendWhiteboardOperation(
  payload: WhiteboardOperationPayload,
): Promise<WhiteboardSocketAck> {
  const socket = getWhiteboardSocket();

  return emitWithAck((acknowledge) => {
    socket
      .timeout(ACK_TIMEOUT)
      .emit("whiteboard:operation", payload, acknowledge);
  });
}

// --------------------------------------------------
// Broadcast cursor position
// --------------------------------------------------

export function sendWhiteboardCursor(payload: WhiteboardCursorPayload): void {
  const socket = getWhiteboardSocket();

  if (!socket.connected) return;

  socket.emit("whiteboard:cursor", payload);
}

// --------------------------------------------------
// Subscribe to server events
// --------------------------------------------------

export function onWhiteboardOperation(
  handler: (payload: WhiteboardOperationBroadcast) => void,
): () => void {
  const socket = getWhiteboardSocket();

  socket.on("whiteboard:operation", handler);

  return () => {
    socket.off("whiteboard:operation", handler);
  };
}

export function onWhiteboardSync(
  handler: (payload: WhiteboardSyncPayload) => void,
): () => void {
  const socket = getWhiteboardSocket();

  socket.on("whiteboard:sync", handler);

  return () => {
    socket.off("whiteboard:sync", handler);
  };
}

export function onWhiteboardCursor(
  handler: (payload: RemoteWhiteboardCursor) => void,
): () => void {
  const socket = getWhiteboardSocket();

  socket.on("whiteboard:cursor", handler);

  return () => {
    socket.off("whiteboard:cursor", handler);
  };
}

export function onWhiteboardPresence(
  handler: (payload: WhiteboardPresencePayload) => void,
): () => void {
  const socket = getWhiteboardSocket();

  socket.on("whiteboard:presence", handler);

  return () => {
    socket.off("whiteboard:presence", handler);
  };
}

export function onWhiteboardAccessRevoked(
  handler: (payload: {
    roomId: string;
    reason: string;
    message: string;
  }) => void,
): () => void {
  const socket = getWhiteboardSocket();

  socket.on("whiteboard:access-revoked", handler);

  return () => {
    socket.off("whiteboard:access-revoked", handler);
  };
}

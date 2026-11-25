import type { Server } from "socket.io";

let chatSocketServer: Server | null = null;

// Register the existing Socket.IO server.
export function registerChatSocketServer(server: Server): void {
  chatSocketServer = server;
}

// Disconnect all sockets belonging to a revoked session.
export async function disconnectSessionSockets(
  sessionId: string,
): Promise<void> {
  if (!chatSocketServer) return;

  const sockets = await chatSocketServer.fetchSockets();

  const sessionSockets = sockets.filter(
    (socket) => socket.data.sessionId === sessionId,
  );

  await Promise.all(sessionSockets.map((socket) => socket.disconnect(true)));
}

// Remove a specific user from a study room chat.
export async function removeUserFromChatRoom(
  roomId: string,
  userId: string,
): Promise<void> {
  if (!chatSocketServer) return;

  const roomKey = `chat:${roomId}`;

  const sockets = await chatSocketServer.in(roomKey).fetchSockets();

  const userSockets = sockets.filter((socket) => socket.data.userId === userId);

  await Promise.all(userSockets.map((socket) => socket.leave(roomKey)));
}

// Remove all active sockets from an archived study room.
export async function removeAllUsersFromChatRoom(
  roomId: string,
): Promise<void> {
  if (!chatSocketServer) return;

  const roomKey = `chat:${roomId}`;

  const sockets = await chatSocketServer.in(roomKey).fetchSockets();

  await Promise.all(sockets.map((socket) => socket.leave(roomKey)));
}

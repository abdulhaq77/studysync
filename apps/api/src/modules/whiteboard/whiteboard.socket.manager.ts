import type { Server } from "socket.io";

let whiteboardSocketServer: Server | null = null;

// --------------------------------------------------
// Register the existing shared Socket.IO server
// --------------------------------------------------

export function registerWhiteboardSocketServer(server: Server): void {
  whiteboardSocketServer = server;
}

// --------------------------------------------------
// Generate Whiteboard room key
// --------------------------------------------------

export function getWhiteboardRoomKey(roomId: string): string {
  return `whiteboard:${roomId}`;
}

// --------------------------------------------------
// Broadcast active Whiteboard participants
// --------------------------------------------------

async function broadcastWhiteboardPresence(roomId: string): Promise<void> {
  if (!whiteboardSocketServer) return;

  const roomKey = getWhiteboardRoomKey(roomId);

  const sockets = await whiteboardSocketServer.in(roomKey).fetchSockets();

  const userIds = [...new Set(sockets.map((socket) => socket.data.userId))];

  whiteboardSocketServer.to(roomKey).emit("whiteboard:presence", {
    roomId,
    userIds,
  });
}

// --------------------------------------------------
// Remove a specific user from a Whiteboard
// --------------------------------------------------

export async function removeUserFromWhiteboardRoom(
  roomId: string,
  userId: string,
): Promise<void> {
  if (!whiteboardSocketServer) return;

  const roomKey = getWhiteboardRoomKey(roomId);

  const sockets = await whiteboardSocketServer.in(roomKey).fetchSockets();

  const userSockets = sockets.filter((socket) => socket.data.userId === userId);

  // Notify every active tab before revoking access.
  await Promise.all(
    userSockets.map(async (socket) => {
      socket.emit("whiteboard:access-revoked", {
        roomId,
        reason: "membership_removed",
        message: "Your access to this Whiteboard has been revoked.",
      });

      await socket.leave(roomKey);
    }),
  );

  // Update presence for the remaining participants.
  await broadcastWhiteboardPresence(roomId);
}

// --------------------------------------------------
// Remove everyone from an archived Whiteboard
// --------------------------------------------------

export async function removeAllUsersFromWhiteboardRoom(
  roomId: string,
): Promise<void> {
  if (!whiteboardSocketServer) return;

  const roomKey = getWhiteboardRoomKey(roomId);

  const sockets = await whiteboardSocketServer.in(roomKey).fetchSockets();

  // Notify all connected participants.
  await Promise.all(
    sockets.map(async (socket) => {
      socket.emit("whiteboard:access-revoked", {
        roomId,
        reason: "room_archived",
        message: "This Study Room has been archived.",
      });

      socket.emit("whiteboard:presence", {
        roomId,
        userIds: [],
      });

      await socket.leave(roomKey);
    }),
  );
}

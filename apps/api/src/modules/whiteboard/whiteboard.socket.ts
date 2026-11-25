import { Types } from "mongoose";
import { Server } from "socket.io";
import { z } from "zod";

import { SessionModel } from "../auth/models/session.model.js";

import { StudyRoomModel } from "../rooms/models/studyRoom.model.js";

import { RoomMemberModel } from "../rooms/models/roomMember.model.js";

import {
  getWhiteboard,
  applyWhiteboardOperation,
} from "./services/whiteboard.service.js";

import { whiteboardOperationSchema } from "./schemas/whiteboard.schema.js";

import { getWhiteboardRoomKey } from "./whiteboard.socket.manager.js";

// --------------------------------------------------
// Socket acknowledgement
// --------------------------------------------------

interface WhiteboardSocketAck {
  success: boolean;
  message: string;
  code?: string;
  data?: {
    whiteboard?: unknown;
    revision?: number;
    userIds?: string[];
  };
}

// --------------------------------------------------
// Payload validation
// --------------------------------------------------

const roomPayloadSchema = z
  .object({
    roomId: z.string().regex(/^[a-f\d]{24}$/i),
  })
  .strict();

const operationPayloadSchema = z
  .object({
    roomId: z.string().regex(/^[a-f\d]{24}$/i),

    baseRevision: z.number().int().min(0),

    operation: whiteboardOperationSchema,
  })
  .strict();

const cursorPayloadSchema = z
  .object({
    roomId: z.string().regex(/^[a-f\d]{24}$/i),

    x: z.number().finite().min(-100000).max(100000),

    y: z.number().finite().min(-100000).max(100000),
  })
  .strict();

// --------------------------------------------------
// Rate limiting
// --------------------------------------------------

interface RateWindow {
  startedAt: number;
  count: number;
}

function allowWithinWindow(
  window: RateWindow,
  maximum: number,
  durationMs: number,
): boolean {
  const now = Date.now();

  if (now - window.startedAt >= durationMs) {
    window.startedAt = now;
    window.count = 0;
  }

  if (window.count >= maximum) {
    return false;
  }

  window.count++;

  return true;
}

// --------------------------------------------------
// Error normalization
// --------------------------------------------------

function getErrorDetails(error: unknown): {
  message: string;
  code?: string;
} {
  if (typeof error === "object" && error !== null) {
    const candidate = error as {
      message?: unknown;
      code?: unknown;
    };

    return {
      message:
        typeof candidate.message === "string"
          ? candidate.message
          : "Unable to process Whiteboard operation.",

      ...(typeof candidate.code === "string" ? { code: candidate.code } : {}),
    };
  }

  return {
    message: "Unable to process Whiteboard operation.",
  };
}

// --------------------------------------------------
// Presence management
// --------------------------------------------------

async function broadcastWhiteboardPresence(
  io: Server,
  roomId: string,
): Promise<string[]> {
  const roomKey = getWhiteboardRoomKey(roomId);

  const sockets = await io.in(roomKey).fetchSockets();

  // Multiple browser tabs belonging to one user count once.
  const userIds = [...new Set(sockets.map((socket) => socket.data.userId))];

  io.to(roomKey).emit("whiteboard:presence", {
    roomId,
    userIds,
  });

  return userIds;
}

// --------------------------------------------------
// Register Whiteboard handlers on shared Socket.IO
// --------------------------------------------------

export function registerWhiteboardSocketHandlers(io: Server): void {
  io.on("connection", (socket) => {
    let operationRateWindow: RateWindow = {
      startedAt: Date.now(),
      count: 0,
    };

    let cursorRateWindow: RateWindow = {
      startedAt: Date.now(),
      count: 0,
    };

    // Track Whiteboard rooms joined by this connection.
    const joinedWhiteboardRooms = new Set<string>();

    // ----------------------------------------------
    // Session validation
    // ----------------------------------------------

    const isSessionActive = async (): Promise<boolean> => {
      try {
        const session = await SessionModel.exists({
          _id: socket.data.sessionId,
          userId: socket.data.userId,
          revokedAt: null,
          expiresAt: {
            $gt: new Date(),
          },
        });

        return Boolean(session);
      } catch {
        // Fail closed when session verification fails.
        return false;
      }
    };

    const rejectInactiveSession = (
      respond: (result: WhiteboardSocketAck) => void,
    ): void => {
      respond({
        success: false,
        message: "Your session is no longer active.",
        code: "SESSION_EXPIRED",
      });

      socket.disconnect(true);
    };

    // ----------------------------------------------
    // 1. Join Whiteboard
    // ----------------------------------------------

    socket.on(
      "whiteboard:join",
      async (
        payload: unknown,
        acknowledge?: (result: WhiteboardSocketAck) => void,
      ) => {
        const respond = (result: WhiteboardSocketAck) => {
          acknowledge?.(result);
        };

        if (!(await isSessionActive())) {
          rejectInactiveSession(respond);
          return;
        }

        const parsed = roomPayloadSchema.safeParse(payload);

        if (!parsed.success) {
          respond({
            success: false,
            message: "Invalid Study Room ID.",
            code: "INVALID_ROOM_ID",
          });
          return;
        }

        const { roomId } = parsed.data;

        try {
          // The service verifies room existence,
          // archive status and membership.
          const whiteboard = await getWhiteboard(socket.data.userId, roomId);

          const roomKey = getWhiteboardRoomKey(roomId);

          await socket.join(roomKey);

          joinedWhiteboardRooms.add(roomId);

          const userIds = await broadcastWhiteboardPresence(io, roomId);

          respond({
            success: true,
            message: "Joined Whiteboard successfully.",
            data: {
              whiteboard,
              userIds,
            },
          });
        } catch {
          respond({
            success: false,
            message: "Unable to join Whiteboard. Check room access.",
            code: "WHITEBOARD_JOIN_FAILED",
          });
        }
      },
    );

    // ----------------------------------------------
    // 2. Leave Whiteboard
    // ----------------------------------------------

    socket.on(
      "whiteboard:leave",
      async (
        payload: unknown,
        acknowledge?: (result: WhiteboardSocketAck) => void,
      ) => {
        const parsed = roomPayloadSchema.safeParse(payload);

        if (!parsed.success) {
          acknowledge?.({
            success: false,
            message: "Invalid Study Room ID.",
            code: "INVALID_ROOM_ID",
          });
          return;
        }

        const { roomId } = parsed.data;

        try {
          await socket.leave(getWhiteboardRoomKey(roomId));

          joinedWhiteboardRooms.delete(roomId);

          const userIds = await broadcastWhiteboardPresence(io, roomId);

          acknowledge?.({
            success: true,
            message: "Left Whiteboard successfully.",
            data: {
              userIds,
            },
          });
        } catch {
          acknowledge?.({
            success: false,
            message: "Unable to leave Whiteboard.",
          });
        }
      },
    );

    // ----------------------------------------------
    // 3. Apply drawing operations
    // ----------------------------------------------

    socket.on(
      "whiteboard:operation",
      async (
        payload: unknown,
        acknowledge?: (result: WhiteboardSocketAck) => void,
      ) => {
        const respond = (result: WhiteboardSocketAck) => {
          acknowledge?.(result);
        };

        if (!(await isSessionActive())) {
          rejectInactiveSession(respond);
          return;
        }

        const parsed = operationPayloadSchema.safeParse(payload);

        if (!parsed.success) {
          respond({
            success: false,
            message: "Invalid Whiteboard operation.",
            code: "INVALID_OPERATION",
          });
          return;
        }

        const { roomId, baseRevision, operation } = parsed.data;

        const roomKey = getWhiteboardRoomKey(roomId);

        // A socket must join before modifying the board.
        if (!socket.rooms.has(roomKey) || !joinedWhiteboardRooms.has(roomId)) {
          respond({
            success: false,
            message: "Join Whiteboard before editing.",
            code: "WHITEBOARD_NOT_JOINED",
          });
          return;
        }

        // Maximum 60 operations per 10 seconds per connection.
        if (!allowWithinWindow(operationRateWindow, 60, 10000)) {
          respond({
            success: false,
            message: "Too many drawing operations. Slow down.",
            code: "WHITEBOARD_RATE_LIMIT",
          });
          return;
        }

        try {
          // Service rechecks membership and applies
          // the operation using atomic revision checks.
          const updatedBoard = await applyWhiteboardOperation(
            socket.data.userId,
            roomId,
            {
              baseRevision,
              operation,
            },
          );

          // Broadcast only after successful persistence.
          socket.to(roomKey).emit("whiteboard:operation", {
            roomId,
            actorId: socket.data.userId,
            operation,
            revision: updatedBoard.revision,
            updatedAt: updatedBoard.updatedAt,
          });

          respond({
            success: true,
            message: "Whiteboard updated successfully.",
            data: {
              revision: updatedBoard.revision,
            },
          });
        } catch (error) {
          const details = getErrorDetails(error);

          // Send the latest snapshot when revisions conflict.
          if (details.code === "WHITEBOARD_REVISION_CONFLICT") {
            try {
              const currentBoard = await getWhiteboard(
                socket.data.userId,
                roomId,
              );

              socket.emit("whiteboard:sync", {
                roomId,
                whiteboard: currentBoard,
              });

              respond({
                success: false,
                message: details.message,
                code: details.code,
                data: {
                  whiteboard: currentBoard,
                },
              });

              return;
            } catch {
              // Fall through to the generic error response.
            }
          }

          respond({
            success: false,
            message: details.message,
            code: details.code ?? "WHITEBOARD_OPERATION_FAILED",
          });
        }
      },
    );

    // ----------------------------------------------
    // 4. Broadcast live cursor positions
    // ----------------------------------------------

    socket.on("whiteboard:cursor", async (payload: unknown) => {
      const parsed = cursorPayloadSchema.safeParse(payload);

      if (!parsed.success) return;

      const { roomId, x, y } = parsed.data;

      const roomKey = getWhiteboardRoomKey(roomId);

      if (!socket.rooms.has(roomKey) || !joinedWhiteboardRooms.has(roomId)) {
        return;
      }

      // Maximum 20 cursor updates per second.
      if (!allowWithinWindow(cursorRateWindow, 20, 1000)) {
        return;
      }

      if (!(await isSessionActive())) {
        socket.disconnect(true);
        return;
      }

      // Cursor movements are temporary.
      // They are never persisted in MongoDB.
      socket.to(roomKey).emit("whiteboard:cursor", {
        roomId,
        userId: socket.data.userId,
        x,
        y,
      });
    });

    // ----------------------------------------------
    // 5. Handle disconnected users
    // ----------------------------------------------

    socket.on("disconnect", () => {
      for (const roomId of joinedWhiteboardRooms) {
        void broadcastWhiteboardPresence(io, roomId);
      }

      joinedWhiteboardRooms.clear();
    });
  });
}

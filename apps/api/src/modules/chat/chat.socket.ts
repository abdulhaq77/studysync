import type { Server as HttpServer } from "node:http";
import { Types } from "mongoose";
import { Server } from "socket.io";
import { z } from "zod";

import { env } from "../../config/env.js";
import { ACCESS_COOKIE } from "../auth/utils/cookie.utils.js";
import { verifyAccessToken } from "../auth/utils/token.utils.js";
import { SessionModel } from "../auth/models/session.model.js";
import { UserModel } from "../auth/models/user.model.js";
import { RoomMemberModel } from "../rooms/models/roomMember.model.js";
import { StudyRoomModel } from "../rooms/models/studyRoom.model.js";
import { MessageModel } from "./models/message.model.js";
import { registerChatSocketServer } from "./chat.socket.manager.js";

interface ChatSocketAck {
  success: boolean;
  message: string;
  data?: ChatMessagePayload;
}

interface ChatMessagePayload {
  _id: string;
  roomId: string;
  sender: {
    _id: string;
    name: string;
    avatarUrl: string | null;
  };
  content: string;
  createdAt: string;
}

const roomPayloadSchema = z
  .object({
    roomId: z.string().regex(/^[a-f\d]{24}$/i),
  })
  .strict();

const sendMessageSchema = z
  .object({
    roomId: z.string().regex(/^[a-f\d]{24}$/i),
    content: z.string().trim().min(1).max(2000),
  })
  .strict();

function getCookieValue(
  cookieHeader: string | undefined,
  cookieName: string,
): string | null {
  if (!cookieHeader) return null;

  for (const cookie of cookieHeader.split(";")) {
    const separatorIndex = cookie.indexOf("=");

    if (separatorIndex === -1) continue;

    const name = cookie.slice(0, separatorIndex).trim();

    if (name !== cookieName) continue;

    try {
      return decodeURIComponent(cookie.slice(separatorIndex + 1).trim());
    } catch {
      return null;
    }
  }

  return null;
}

function getChatRoomKey(roomId: string): string {
  return `chat:${roomId}`;
}

export function createChatSocketServer(httpServer: HttpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: env.CORS_ORIGIN,
      credentials: true,
      methods: ["GET", "POST"],
    },
  });

  // Register the shared Socket.IO server for security management.
  registerChatSocketServer(io);

  // Authenticate incoming socket connections.
  io.use(async (socket, next) => {
    try {
      const token = getCookieValue(
        socket.handshake.headers.cookie,
        ACCESS_COOKIE,
      );

      if (!token) {
        return next(new Error("Authentication required."));
      }

      const payload = await verifyAccessToken(token);

      const session = await SessionModel.exists({
        _id: payload.sessionId,
        userId: payload.userId,
        revokedAt: null,
        expiresAt: {
          $gt: new Date(),
        },
      });

      if (!session) {
        return next(new Error("Your session is no longer active."));
      }

      socket.data.userId = payload.userId;
      socket.data.sessionId = payload.sessionId;

      next();
    } catch {
      next(new Error("Invalid or expired socket authentication."));
    }
  });

  io.on("connection", (socket) => {
    let messageWindowStartedAt = Date.now();
    let messageCount = 0;

    // Revalidate the authenticated session for protected socket events.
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
        // Fail closed if session verification is unavailable.
        return false;
      }
    };

    // Reject and disconnect sockets with inactive sessions.
    const rejectInactiveSession = (
      respond: (result: ChatSocketAck) => void,
    ): void => {
      respond({
        success: false,
        message: "Your session is no longer active.",
      });

      socket.disconnect(true);
    };

    // Join an authorized study room.
    socket.on(
      "chat:join",
      async (
        payload: unknown,
        acknowledge?: (result: ChatSocketAck) => void,
      ) => {
        const respond = (result: ChatSocketAck) => {
          acknowledge?.(result);
        };

        const parsed = roomPayloadSchema.safeParse(payload);

        if (!(await isSessionActive())) {
          rejectInactiveSession(respond);
          return;
        }

        if (!parsed.success) {
          respond({
            success: false,
            message: "Invalid room ID.",
          });
          return;
        }

        try {
          const roomObjectId = new Types.ObjectId(parsed.data.roomId);

          const userObjectId = new Types.ObjectId(socket.data.userId);

          const [room, membership] = await Promise.all([
            StudyRoomModel.exists({
              _id: roomObjectId,
              archivedAt: null,
            }),

            RoomMemberModel.exists({
              roomId: roomObjectId,
              userId: userObjectId,
            }),
          ]);

          if (!room || !membership) {
            respond({
              success: false,
              message: "Room not found or you are not a member.",
            });
            return;
          }

          await socket.join(getChatRoomKey(parsed.data.roomId));

          respond({
            success: true,
            message: "Joined study room chat successfully.",
          });
        } catch {
          respond({
            success: false,
            message: "Unable to join study room chat.",
          });
        }
      },
    );

    // Leave a study room chat channel.
    socket.on(
      "chat:leave",
      async (
        payload: unknown,
        acknowledge?: (result: ChatSocketAck) => void,
      ) => {
        const parsed = roomPayloadSchema.safeParse(payload);

        if (!parsed.success) {
          acknowledge?.({
            success: false,
            message: "Invalid room ID.",
          });
          return;
        }

        await socket.leave(getChatRoomKey(parsed.data.roomId));

        acknowledge?.({
          success: true,
          message: "Left study room chat successfully.",
        });
      },
    );

    // Send and persist a chat message.
    socket.on(
      "chat:send",
      async (
        payload: unknown,
        acknowledge?: (result: ChatSocketAck) => void,
      ) => {
        const respond = (result: ChatSocketAck) => {
          acknowledge?.(result);
        };

        const parsed = sendMessageSchema.safeParse(payload);

        if (!(await isSessionActive())) {
          rejectInactiveSession(respond);
          return;
        }

        if (!parsed.success) {
          respond({
            success: false,
            message:
              "Invalid message data. Content must be between 1 and 2000 characters.",
          });
          return;
        }

        const { roomId, content } = parsed.data;
        const roomKey = getChatRoomKey(roomId);

        // A socket must join the room before sending messages.
        if (!socket.rooms.has(roomKey)) {
          respond({
            success: false,
            message: "Join the study room chat before sending messages.",
          });
          return;
        }

        // Basic per-connection message rate limit.
        const now = Date.now();

        if (now - messageWindowStartedAt >= 10000) {
          messageWindowStartedAt = now;
          messageCount = 0;
        }

        if (messageCount >= 10) {
          respond({
            success: false,
            message: "Too many messages. Please slow down.",
          });
          return;
        }

        messageCount++;

        try {
          const roomObjectId = new Types.ObjectId(roomId);
          const userObjectId = new Types.ObjectId(socket.data.userId);

          // Recheck membership for every message.
          const [room, membership, sender] = await Promise.all([
            StudyRoomModel.exists({
              _id: roomObjectId,
              archivedAt: null,
            }),

            RoomMemberModel.exists({
              roomId: roomObjectId,
              userId: userObjectId,
            }),

            UserModel.findById(userObjectId).select("name avatarUrl").lean(),
          ]);

          if (!room || !membership) {
            await socket.leave(roomKey);

            respond({
              success: false,
              message:
                "You are no longer authorized to send messages in this room.",
            });
            return;
          }

          if (!sender) {
            respond({
              success: false,
              message: "Sender account not found.",
            });
            return;
          }

          // Persist before broadcasting.
          const savedMessage = await MessageModel.create({
            roomId: roomObjectId,
            senderId: userObjectId,
            content,
          });

          const messagePayload: ChatMessagePayload = {
            _id: savedMessage._id.toString(),
            roomId,
            sender: {
              _id: sender._id.toString(),
              name: sender.name,
              avatarUrl: sender.avatarUrl ?? null,
            },
            content: savedMessage.content,
            createdAt: savedMessage.createdAt.toISOString(),
          };

          // Broadcast the saved message to room participants.
          io.to(roomKey).emit("chat:message", messagePayload);

          respond({
            success: true,
            message: "Message sent successfully.",
            data: messagePayload,
          });
        } catch {
          respond({
            success: false,
            message: "Unable to send message. Please try again.",
          });
        }
      },
    );
  });

  return io;
}

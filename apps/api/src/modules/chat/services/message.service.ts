import { Types } from "mongoose";

import { MessageModel } from "../models/message.model.js";
import { UserModel } from "../../auth/models/user.model.js";
import { StudyRoomModel } from "../../rooms/models/studyRoom.model.js";
import { RoomMemberModel } from "../../rooms/models/roomMember.model.js";

import { AppError } from "../../../shared/errors/AppError.js";

import type { MessageHistoryQuery } from "../schemas/message.schema.js";

export async function getRoomMessages(
  userId: string,
  roomId: string,
  query: MessageHistoryQuery,
) {
  const roomObjectId = new Types.ObjectId(roomId);
  const userObjectId = new Types.ObjectId(userId);

  // Verify that the room exists and is active.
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
    throw new AppError(404, "Study room not found.", "ROOM_NOT_FOUND");
  }

  const filters: Record<string, unknown> = {
    roomId: roomObjectId,
  };

  // Resolve the pagination cursor within this room.
  if (query.before) {
    const cursorMessage = await MessageModel.findOne({
      _id: new Types.ObjectId(query.before),
      roomId: roomObjectId,
    })
      .select("createdAt")
      .lean();

    if (!cursorMessage) {
      throw new AppError(
        400,
        "Invalid message pagination cursor.",
        "INVALID_MESSAGE_CURSOR",
      );
    }

    // Stable pagination when multiple messages share a timestamp.
    filters.$or = [
      {
        createdAt: {
          $lt: cursorMessage.createdAt,
        },
      },
      {
        createdAt: cursorMessage.createdAt,
        _id: {
          $lt: cursorMessage._id,
        },
      },
    ];
  }

  // Fetch one extra record to determine whether another page exists.
  const fetchedMessages = await MessageModel.find(filters)
    .sort({
      createdAt: -1,
      _id: -1,
    })
    .limit(query.limit + 1)
    .lean();

  const hasMore = fetchedMessages.length > query.limit;

  const pageMessages = fetchedMessages.slice(0, query.limit);

  // Load sender profiles separately.
  const senderIds = [
    ...new Set(pageMessages.map((message) => message.senderId.toString())),
  ].map((id) => new Types.ObjectId(id));

  const senders = await UserModel.find({
    _id: {
      $in: senderIds,
    },
  })
    .select("name avatarUrl")
    .lean();

  const senderMap = new Map(
    senders.map((sender) => [sender._id.toString(), sender]),
  );

  // Reverse newest-first database results into chronological order.
  const messages = [...pageMessages].reverse().map((message) => {
    const sender = senderMap.get(message.senderId.toString());

    return {
      _id: message._id.toString(),
      roomId: message.roomId.toString(),
      sender: {
        _id: message.senderId.toString(),
        name: sender?.name ?? "Former member",
        avatarUrl: sender?.avatarUrl ?? null,
      },
      content: message.content,
      createdAt: message.createdAt.toISOString(),
    };
  });

  const oldestMessage = pageMessages[pageMessages.length - 1];

  return {
    messages,
    pagination: {
      limit: query.limit,
      hasMore,
      nextCursor:
        hasMore && oldestMessage ? oldestMessage._id.toString() : null,
    },
  };
}

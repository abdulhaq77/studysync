import { Types } from "mongoose";

import { WhiteboardModel } from "../models/whiteboard.model.js";

import { StudyRoomModel } from "../../rooms/models/studyRoom.model.js";

import { RoomMemberModel } from "../../rooms/models/roomMember.model.js";

import type { WhiteboardOperationRequest } from "../schemas/whiteboard.schema.js";

import { AppError } from "../../../shared/errors/AppError.js";

// --------------------------------------------------
// Room membership authorization
// --------------------------------------------------

async function checkRoomMembership(
  roomId: string,
  userId: string,
): Promise<Types.ObjectId> {
  const roomObjectId = new Types.ObjectId(roomId);
  const userObjectId = new Types.ObjectId(userId);

  const room = await StudyRoomModel.findOne({
    _id: roomObjectId,
    archivedAt: null,
  })
    .select("_id")
    .lean();

  if (!room) {
    throw new AppError(404, "Study room not found.", "ROOM_NOT_FOUND");
  }

  const membership = await RoomMemberModel.findOne({
    roomId: room._id,
    userId: userObjectId,
  })
    .select("_id")
    .lean();

  if (!membership) {
    throw new AppError(
      403,
      "You are not a member of this room.",
      "ROOM_MEMBERSHIP_REQUIRED",
    );
  }

  return roomObjectId;
}

// --------------------------------------------------
// Duplicate-key error handling
// --------------------------------------------------

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}

// --------------------------------------------------
// Get or create a room whiteboard
// --------------------------------------------------

async function getOrCreateWhiteboard(
  roomId: Types.ObjectId,
  userId: Types.ObjectId,
) {
  try {
    const whiteboard = await WhiteboardModel.findOneAndUpdate(
      { roomId },
      {
        $setOnInsert: {
          roomId,
          elements: [],
          revision: 0,
          createdBy: userId,
        },
      },
      {
        upsert: true,
        new: true,
        setDefaultsOnInsert: true,
      },
    ).lean();

    if (!whiteboard) {
      throw new AppError(
        500,
        "Unable to initialize whiteboard.",
        "WHITEBOARD_INITIALIZATION_FAILED",
      );
    }

    return whiteboard;
  } catch (error) {
    // Another request may create the board simultaneously.
    if (isDuplicateKeyError(error)) {
      const existingWhiteboard = await WhiteboardModel.findOne({
        roomId,
      }).lean();

      if (existingWhiteboard) {
        return existingWhiteboard;
      }
    }

    throw error;
  }
}

// --------------------------------------------------
// 1. Retrieve whiteboard
// --------------------------------------------------

export async function getWhiteboard(userId: string, roomId: string) {
  const roomObjectId = await checkRoomMembership(roomId, userId);

  return getOrCreateWhiteboard(roomObjectId, new Types.ObjectId(userId));
}

// --------------------------------------------------
// 2. Identify failed operations
// --------------------------------------------------

async function throwOperationFailure(
  roomId: Types.ObjectId,
  baseRevision: number,
  operation: WhiteboardOperationRequest["operation"],
): Promise<never> {
  const currentBoard = await WhiteboardModel.findOne({
    roomId,
  }).lean();

  if (!currentBoard) {
    throw new AppError(404, "Whiteboard not found.", "WHITEBOARD_NOT_FOUND");
  }

  if (currentBoard.revision !== baseRevision) {
    throw new AppError(
      409,
      "Whiteboard has changed. Please synchronize and retry.",
      "WHITEBOARD_REVISION_CONFLICT",
    );
  }

  if (operation.type === "add") {
    if (
      currentBoard.elements.some(
        (element) => element.id === operation.element.id,
      )
    ) {
      throw new AppError(
        409,
        "An element with this ID already exists.",
        "WHITEBOARD_DUPLICATE_ELEMENT",
      );
    }

    if (currentBoard.elements.length >= 1000) {
      throw new AppError(
        400,
        "Whiteboard element limit reached.",
        "WHITEBOARD_ELEMENT_LIMIT",
      );
    }
  }

  if (operation.type === "update" || operation.type === "delete") {
    const exists = currentBoard.elements.some(
      (element) => element.id === operation.elementId,
    );

    if (!exists) {
      throw new AppError(
        404,
        "Whiteboard element not found.",
        "WHITEBOARD_ELEMENT_NOT_FOUND",
      );
    }
  }

  throw new AppError(
    409,
    "Whiteboard operation could not be applied.",
    "WHITEBOARD_OPERATION_FAILED",
  );
}

// --------------------------------------------------
// 3. Apply revision-safe canvas operation
// --------------------------------------------------

export async function applyWhiteboardOperation(
  userId: string,
  roomId: string,
  input: WhiteboardOperationRequest,
) {
  const roomObjectId = await checkRoomMembership(roomId, userId);

  const userObjectId = new Types.ObjectId(userId);

  // Ensure the board exists before applying operations.
  await getOrCreateWhiteboard(roomObjectId, userObjectId);

  const { baseRevision, operation } = input;

  const commonUpdate = {
    $inc: {
      revision: 1,
    },
    $set: {
      updatedBy: userObjectId,
    },
  };

  let updatedBoard;

  // ----------------------------------------------
  // Add element
  // ----------------------------------------------

  if (operation.type === "add") {
    updatedBoard = await WhiteboardModel.findOneAndUpdate(
      {
        roomId: roomObjectId,
        revision: baseRevision,

        // Prevent duplicate element IDs.
        "elements.id": {
          $ne: operation.element.id,
        },

        // Enforce the 1000-element limit atomically.
        "elements.999": {
          $exists: false,
        },
      },
      {
        ...commonUpdate,
        $push: {
          elements: operation.element,
        },
      },
      {
        new: true,
        runValidators: true,
      },
    ).lean();
  }

  // ----------------------------------------------
  // Update element
  // ----------------------------------------------
  else if (operation.type === "update") {
    const elementChanges = Object.fromEntries(
      Object.entries(operation.changes).map(([key, value]) => [
        `elements.$[target].${key}`,
        value,
      ]),
    );

    updatedBoard = await WhiteboardModel.findOneAndUpdate(
      {
        roomId: roomObjectId,
        revision: baseRevision,
        "elements.id": operation.elementId,
      },
      {
        $inc: {
          revision: 1,
        },
        $set: {
          ...elementChanges,
          updatedBy: userObjectId,
        },
      },
      {
        new: true,
        runValidators: true,
        arrayFilters: [
          {
            "target.id": operation.elementId,
          },
        ],
      },
    ).lean();
  }

  // ----------------------------------------------
  // Delete element
  // ----------------------------------------------
  else if (operation.type === "delete") {
    updatedBoard = await WhiteboardModel.findOneAndUpdate(
      {
        roomId: roomObjectId,
        revision: baseRevision,
        "elements.id": operation.elementId,
      },
      {
        ...commonUpdate,
        $pull: {
          elements: {
            id: operation.elementId,
          },
        },
      },
      {
        new: true,
        runValidators: true,
      },
    ).lean();
  }

  // ----------------------------------------------
  // Clear whiteboard
  // ----------------------------------------------
  else {
    updatedBoard = await WhiteboardModel.findOneAndUpdate(
      {
        roomId: roomObjectId,
        revision: baseRevision,
      },
      {
        ...commonUpdate,
        $set: {
          updatedBy: userObjectId,
          elements: [],
        },
      },
      {
        new: true,
        runValidators: true,
      },
    ).lean();
  }

  // ----------------------------------------------
  // Handle revision conflicts and invalid targets
  // ----------------------------------------------

  if (!updatedBoard) {
    return throwOperationFailure(roomObjectId, baseRevision, operation);
  }

  return updatedBoard;
}

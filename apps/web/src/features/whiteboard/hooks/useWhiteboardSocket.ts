import { useCallback, useEffect, useRef, useState } from "react";

import { useQueryClient } from "@tanstack/react-query";

import type {
  Whiteboard,
  WhiteboardOperation,
  RemoteWhiteboardCursor,
} from "../types/whiteboard";

import { WHITEBOARD_QUERY_KEYS } from "./useWhiteboard";

import {
  connectWhiteboardSocket,
  getWhiteboardSocket,
  joinWhiteboardRoom,
  leaveWhiteboardRoom,
  sendWhiteboardOperation,
  sendWhiteboardCursor,
  onWhiteboardOperation,
  onWhiteboardSync,
  onWhiteboardCursor,
  onWhiteboardPresence,
  onWhiteboardAccessRevoked,
} from "../services/whiteboard.socket";

// --------------------------------------------------
// Helper: Apply operation to local canvas state
// --------------------------------------------------

function applyOperationToBoard(
  board: Whiteboard,
  operation: WhiteboardOperation,
  revision: number,
  updatedAt?: string,
  updatedBy?: string,
): Whiteboard {
  let elements = board.elements;

  switch (operation.type) {
    case "add": {
      if (elements.some((element) => element.id === operation.element.id)) {
        return {
          ...board,
          revision,
        };
      }

      elements = [...elements, operation.element];
      break;
    }

    case "update": {
      elements = elements.map((element) =>
        element.id === operation.elementId
          ? { ...element, ...operation.changes }
          : element,
      );
      break;
    }

    case "delete": {
      elements = elements.filter(
        (element) => element.id !== operation.elementId,
      );
      break;
    }

    case "clear": {
      elements = [];
      break;
    }
  }

  return {
    ...board,
    elements,
    revision,
    updatedAt: updatedAt ?? new Date().toISOString(),
    updatedBy: updatedBy ?? board.updatedBy,
  };
}

// --------------------------------------------------
// Hook
// --------------------------------------------------

export function useWhiteboardSocket(roomId: string, enabled = true) {
  const queryClient = useQueryClient();

  const queryKey = WHITEBOARD_QUERY_KEYS.detail(roomId);

  const revisionRef = useRef(0);

  const operationQueueRef = useRef<Promise<void>>(Promise.resolve());

  const lastCursorSentAt = useRef(0);

  const accessRevokedRef = useRef(false);

  const [isConnected, setIsConnected] = useState(false);

  const [isJoining, setIsJoining] = useState(false);

  const [socketError, setSocketError] = useState<string | null>(null);

  const [participants, setParticipants] = useState<string[]>([]);

  const [cursors, setCursors] = useState<
    Record<string, RemoteWhiteboardCursor>
  >({});

  const [accessRevoked, setAccessRevoked] = useState(false);

  // ------------------------------------------------
  // Synchronize complete board snapshot
  // ------------------------------------------------

  const synchronizeBoard = useCallback(
    async (board: Whiteboard) => {
      await queryClient.cancelQueries({
        queryKey,
      });

      queryClient.setQueryData<Whiteboard>(queryKey, board);

      revisionRef.current = board.revision;
    },
    [queryClient, queryKey],
  );

  // ------------------------------------------------
  // Socket lifecycle
  // ------------------------------------------------

  useEffect(() => {
    if (!roomId || !enabled) return;

    let active = true;

    accessRevokedRef.current = false;

    setAccessRevoked(false);
    setSocketError(null);
    setIsJoining(false);

    const socket = getWhiteboardSocket();

    // Join the Whiteboard after connecting.
    const handleConnect = async () => {
      if (!active) return;

      setIsConnected(true);
      setIsJoining(true);
      setSocketError(null);

      try {
        const response = await joinWhiteboardRoom(roomId);

        if (!active) return;

        if (!response.success) {
          setSocketError(response.message);
          return;
        }

        if (response.data?.whiteboard) {
          await synchronizeBoard(response.data.whiteboard);
        }

        setParticipants(response.data?.userIds ?? []);
      } catch (error) {
        if (!active) return;

        setSocketError(
          error instanceof Error ? error.message : "Unable to join Whiteboard.",
        );
      } finally {
        if (active) {
          setIsJoining(false);
        }
      }
    };

    const handleDisconnect = () => {
      setIsConnected(false);
      setIsJoining(false);
      setParticipants([]);
      setCursors({});
    };

    const handleConnectError = (error: Error) => {
      setIsConnected(false);
      setSocketError(error.message);
    };

    // ------------------------------------------------
    // Remote drawing operations
    // ------------------------------------------------

    const unsubscribeOperation = onWhiteboardOperation((payload) => {
      if (!active || payload.roomId !== roomId) return;

      const currentBoard = queryClient.getQueryData<Whiteboard>(queryKey);

      if (!currentBoard) {
        void queryClient.invalidateQueries({ queryKey });
        return;
      }

      // Ignore duplicate or older operations.
      if (payload.revision <= currentBoard.revision) {
        return;
      }

      // Detect missing operations.
      if (payload.revision !== currentBoard.revision + 1) {
        void queryClient.invalidateQueries({ queryKey });
        return;
      }

      queryClient.setQueryData<Whiteboard>(
        queryKey,
        applyOperationToBoard(
          currentBoard,
          payload.operation,
          payload.revision,
          payload.updatedAt,
          payload.actorId,
        ),
      );

      revisionRef.current = payload.revision;
    });

    // ------------------------------------------------
    // Revision conflict synchronization
    // ------------------------------------------------

    const unsubscribeSync = onWhiteboardSync((payload) => {
      if (!active || payload.roomId !== roomId) return;

      void synchronizeBoard(payload.whiteboard);
    });

    // ------------------------------------------------
    // Remote cursors
    // ------------------------------------------------

    const unsubscribeCursor = onWhiteboardCursor((payload) => {
      if (!active || payload.roomId !== roomId) return;

      setCursors((previous) => ({
        ...previous,
        [payload.userId]: payload,
      }));
    });

    // ------------------------------------------------
    // Participant presence
    // ------------------------------------------------

    const unsubscribePresence = onWhiteboardPresence((payload) => {
      if (!active || payload.roomId !== roomId) return;

      setParticipants(payload.userIds);

      const activeUsers = new Set(payload.userIds);

      setCursors((previous) =>
        Object.fromEntries(
          Object.entries(previous).filter(([userId]) =>
            activeUsers.has(userId),
          ),
        ),
      );
    });

    // ------------------------------------------------
    // Access revocation
    // ------------------------------------------------

    const unsubscribeRevoked = onWhiteboardAccessRevoked((payload) => {
      if (!active || payload.roomId !== roomId) return;

      accessRevokedRef.current = true;

      setAccessRevoked(true);

      setSocketError(payload.message);

      setParticipants([]);
      setCursors({});
    });

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleConnectError);

    // Handle an already-connected socket.
    if (socket.connected) {
      void handleConnect();
    } else {
      connectWhiteboardSocket();
    }

    // ------------------------------------------------
    // Cleanup
    // ------------------------------------------------

    return () => {
      active = false;

      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("connect_error", handleConnectError);

      unsubscribeOperation();
      unsubscribeSync();
      unsubscribeCursor();
      unsubscribePresence();
      unsubscribeRevoked();

      if (socket.connected) {
        void leaveWhiteboardRoom(roomId).catch(() => undefined);
      }
    };
  }, [roomId, enabled, queryClient, queryKey, synchronizeBoard]);

  // ------------------------------------------------
  // Submit drawing operation
  // ------------------------------------------------

  const submitOperation = useCallback(
    (operation: WhiteboardOperation) => {
      const task = operationQueueRef.current.then(async () => {
        if (accessRevokedRef.current) {
          throw new Error("Whiteboard access has been revoked.");
        }

        if (!roomId) {
          throw new Error("Invalid Whiteboard room.");
        }

        const response = await sendWhiteboardOperation({
          roomId,
          baseRevision: revisionRef.current,
          operation,
        });

        if (response.success) {
          const revision = response.data?.revision;

          if (typeof revision === "number") {
            const currentBoard = queryClient.getQueryData<Whiteboard>(queryKey);

            if (currentBoard) {
              queryClient.setQueryData<Whiteboard>(
                queryKey,
                applyOperationToBoard(currentBoard, operation, revision),
              );
            }

            revisionRef.current = revision;
          }
        } else if (response.data?.whiteboard) {
          await synchronizeBoard(response.data.whiteboard);
        } else {
          if (response.code === "WHITEBOARD_REVISION_CONFLICT") {
            void queryClient.invalidateQueries({ queryKey });
          }
        }

        return response;
      });

      // Keep operations sequential even when one fails.
      operationQueueRef.current = task.then(
        () => undefined,
        () => undefined,
      );

      return task;
    },
    [roomId, queryClient, queryKey, synchronizeBoard],
  );

  // ------------------------------------------------
  // Send local cursor position
  // ------------------------------------------------

  const sendCursor = useCallback(
    (x: number, y: number) => {
      if (!isConnected || isJoining || accessRevokedRef.current) {
        return;
      }

      const now = Date.now();

      // Maximum 20 updates per second.
      if (now - lastCursorSentAt.current < 50) {
        return;
      }

      lastCursorSentAt.current = now;

      sendWhiteboardCursor({
        roomId,
        x,
        y,
      });
    },
    [roomId, isConnected, isJoining],
  );

  return {
    isConnected,
    isJoining,
    socketError,

    participants,
    participantCount: participants.length,

    cursors,

    accessRevoked,

    revision: revisionRef,

    submitOperation,
    sendCursor,
  };
}

import { useCallback, useState } from "react";

import { useWhiteboard } from "../hooks/useWhiteboard";
import { useWhiteboardSocket } from "../hooks/useWhiteboardSocket";
import { useWhiteboardDrawing } from "../hooks/useWhiteboardDrawing";

import type { WhiteboardElementChanges } from "../types/whiteboard";

import {
  useWhiteboardStore,
  type WhiteboardTool,
} from "../store/whiteboard.store";

import { WhiteboardCanvas } from "./WhiteboardCanvas";
import { WhiteboardElementRenderer } from "./WhiteboardElementRenderer";

// --------------------------------------------------
// Toolbar configuration
// --------------------------------------------------

const tools: {
  id: WhiteboardTool;
  label: string;
}[] = [
  { id: "select", label: "Select" },
  { id: "pen", label: "Pen" },
  { id: "rectangle", label: "Rectangle" },
  { id: "circle", label: "Circle" },
  { id: "line", label: "Line" },
  { id: "arrow", label: "Arrow" },
  { id: "text", label: "Text" },
  { id: "sticky", label: "Sticky Note" },
  { id: "eraser", label: "Eraser" },
];

// --------------------------------------------------
// Component
// --------------------------------------------------

interface WhiteboardWorkspaceProps {
  roomId: string;
}

export function WhiteboardWorkspace({ roomId }: WhiteboardWorkspaceProps) {
  const [movementError, setMovementError] = useState<string | null>(null);

  // Initial Whiteboard data.
  const { whiteboard, isLoading, isError, error, refetch } =
    useWhiteboard(roomId);

  // Real-time communication.
  const socket = useWhiteboardSocket(roomId, Boolean(whiteboard) && !isError);

  // Drawing engine.
  const drawing = useWhiteboardDrawing({
    submitOperation: socket.submitOperation,
  });

  // Toolbar state.
  const activeTool = useWhiteboardStore((state) => state.activeTool);

  const setActiveTool = useWhiteboardStore((state) => state.setActiveTool);

  const strokeColor = useWhiteboardStore((state) => state.strokeColor);

  const fillColor = useWhiteboardStore((state) => state.fillColor);

  const strokeWidth = useWhiteboardStore((state) => state.strokeWidth);

  const setStrokeColor = useWhiteboardStore((state) => state.setStrokeColor);

  const setFillColor = useWhiteboardStore((state) => state.setFillColor);

  const setStrokeWidth = useWhiteboardStore((state) => state.setStrokeWidth);

  // --------------------------------------------------
  // Pointer movement and cursor synchronization
  // --------------------------------------------------

  const handlePointerMove = useCallback(
    (point: { x: number; y: number }) => {
      drawing.handlePointerMove(point);
      socket.sendCursor(point.x, point.y);
    },
    [drawing.handlePointerMove, socket.sendCursor],
  );

  // --------------------------------------------------
  // Move existing elements
  // --------------------------------------------------

  const handleElementMove = useCallback(
    async (elementId: string, position: { x: number; y: number }) => {
      setMovementError(null);

      try {
        const response = await socket.submitOperation({
          type: "update",
          elementId,
          changes: position,
        });

        if (!response.success) {
          setMovementError(response.message);
          await refetch();
        }
      } catch (error) {
        setMovementError(
          error instanceof Error ? error.message : "Unable to move element.",
        );

        await refetch();
      }
    },
    [socket.submitOperation, refetch],
  );

  // --------------------------------------------------
  // Resize and rotate elements
  // --------------------------------------------------

  const handleElementTransform = useCallback(
    async (elementId: string, changes: WhiteboardElementChanges) => {
      setMovementError(null);

      try {
        const response = await socket.submitOperation({
          type: "update",
          elementId,
          changes,
        });

        if (!response.success) {
          setMovementError(response.message);
          await refetch();
        }
      } catch (error) {
        setMovementError(
          error instanceof Error
            ? error.message
            : "Unable to transform element.",
        );

        await refetch();
      }
    },
    [socket.submitOperation, refetch],
  );

  // --------------------------------------------------
  // Loading state
  // --------------------------------------------------

  if (isLoading) {
    return (
      <div className="flex min-h-125 items-center justify-center">
        <div className="h-9 w-9 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600" />

        <span className="ml-3 text-sm text-slate-500">
          Loading Whiteboard...
        </span>
      </div>
    );
  }

  // --------------------------------------------------
  // Error state
  // --------------------------------------------------

  if (isError || !whiteboard) {
    return (
      <div className="flex min-h-100 flex-col items-center justify-center gap-4 rounded-xl border border-slate-200 bg-white p-6">
        <p className="text-sm text-red-600">
          {error instanceof Error
            ? error.message
            : "Unable to load Whiteboard."}
        </p>

        <button
          type="button"
          onClick={() => void refetch()}
          className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          Retry
        </button>
      </div>
    );
  }

  // --------------------------------------------------
  // Access revoked state
  // --------------------------------------------------

  if (socket.accessRevoked) {
    return (
      <div className="flex min-h-100 items-center justify-center rounded-xl border border-red-200 bg-red-50 p-6 text-center">
        <div>
          <h3 className="font-semibold text-red-700">
            Whiteboard access revoked
          </h3>

          <p className="mt-2 text-sm text-red-600">
            {socket.socketError ??
              "You no longer have permission to access this Whiteboard."}
          </p>
        </div>
      </div>
    );
  }

  // --------------------------------------------------
  // Main workspace
  // --------------------------------------------------

  return (
    <div className="flex h-175 min-h-125 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
        <div>
          <h2 className="text-base font-semibold text-slate-800">
            Collaborative Whiteboard
          </h2>

          <p className="text-xs text-slate-500">
            Revision {whiteboard.revision}
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span
            className={`h-2 w-2 rounded-full ${
              socket.isConnected ? "bg-green-500" : "bg-red-500"
            }`}
          />

          <span className="text-slate-600">
            {socket.isJoining
              ? "Joining..."
              : socket.isConnected
                ? "Connected"
                : "Disconnected"}
          </span>

          <span className="ml-2 rounded-full bg-blue-50 px-3 py-1 text-blue-700">
            {socket.participantCount} participants
          </span>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50 p-3">
        {tools.map((tool) => (
          <button
            key={tool.id}
            type="button"
            onClick={() => setActiveTool(tool.id)}
            aria-pressed={activeTool === tool.id}
            className={`rounded-lg border px-3 py-2 text-xs font-medium transition ${
              activeTool === tool.id
                ? "border-blue-600 bg-blue-600 text-white"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
            }`}
          >
            {tool.label}
          </button>
        ))}

        <div className="mx-1 hidden h-7 w-px bg-slate-300 sm:block" />

        {/* Stroke color */}
        <label className="flex items-center gap-2 text-xs text-slate-600">
          Stroke
          <input
            type="color"
            value={strokeColor}
            onChange={(event) => setStrokeColor(event.target.value)}
            className="h-8 w-9 cursor-pointer rounded border border-slate-200"
            aria-label="Stroke color"
          />
        </label>

        {/* Fill color */}
        <label className="flex items-center gap-2 text-xs text-slate-600">
          Fill
          <input
            type="color"
            value={fillColor}
            onChange={(event) => setFillColor(event.target.value)}
            className="h-8 w-9 cursor-pointer rounded border border-slate-200"
            aria-label="Fill color"
          />
        </label>

        {/* Stroke width */}
        <label className="flex items-center gap-2 text-xs text-slate-600">
          Width
          <select
            value={strokeWidth}
            onChange={(event) => setStrokeWidth(Number(event.target.value))}
            className="h-8 rounded-lg border border-slate-200 bg-white px-2"
          >
            {[1, 2, 3, 4, 6, 8, 12].map((width) => (
              <option key={width} value={width}>
                {width}px
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Drawing errors */}
      {drawing.drawingError && (
        <div
          role="alert"
          className="border-b border-red-100 bg-red-50 px-4 py-2 text-xs text-red-700"
        >
          {drawing.drawingError}

          <button
            type="button"
            onClick={drawing.clearDrawingError}
            className="ml-3 font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Movement and transformation errors */}
      {movementError && (
        <div
          role="alert"
          className="border-b border-red-100 bg-red-50 px-4 py-2 text-xs text-red-700"
        >
          {movementError}

          <button
            type="button"
            onClick={() => setMovementError(null)}
            className="ml-3 font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Canvas */}
      <div className="relative min-h-0 flex-1">
        <WhiteboardCanvas
          onPointerDown={drawing.handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={drawing.handlePointerUp}
        >
          <WhiteboardElementRenderer
            elements={[
              ...whiteboard.elements,
              ...(drawing.draftElement ? [drawing.draftElement] : []),
            ]}
            selectedElementId={drawing.selectedElementId}
            canMove={activeTool === "select"}
            onSelect={drawing.handleElementSelect}
            onMove={handleElementMove}
            onTransform={handleElementTransform}
          />
        </WhiteboardCanvas>

        {drawing.isSubmitting && (
          <div className="absolute right-3 top-3 rounded-lg bg-white/90 px-3 py-2 text-xs text-slate-600 shadow">
            Saving...
          </div>
        )}

        {socket.socketError && !socket.accessRevoked && (
          <div
            role="status"
            className="absolute bottom-3 left-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700"
          >
            {socket.socketError}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between border-t border-slate-200 px-4 py-2 text-xs text-slate-500">
        <span>Tool: {activeTool}</span>

        <span>{whiteboard.elements.length} elements</span>
      </div>
    </div>
  );
}

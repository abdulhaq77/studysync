import { useCallback, useRef, useState } from "react";

import type {
  WhiteboardElement,
  WhiteboardOperation,
  WhiteboardSocketAck,
} from "../types/whiteboard";

import { useWhiteboardStore } from "../store/whiteboard.store";

// --------------------------------------------------
// Types
// --------------------------------------------------

interface CanvasPoint {
  x: number;
  y: number;
}

interface ActiveDrawing {
  element: WhiteboardElement;
  startX: number;
  startY: number;
}

interface UseWhiteboardDrawingOptions {
  submitOperation: (
    operation: WhiteboardOperation,
  ) => Promise<WhiteboardSocketAck>;
}

// --------------------------------------------------
// Helpers
// --------------------------------------------------

function createElementId(): string {
  return `wb-${crypto.randomUUID()}`;
}

function createDrawingElement(
  type: "pen" | "rectangle" | "circle" | "line" | "arrow",
  point: CanvasPoint,
  stroke: string,
  fill: string,
  strokeWidth: number,
): WhiteboardElement {
  const base: WhiteboardElement = {
    id: createElementId(),
    type,
    x: point.x,
    y: point.y,
    stroke,
    strokeWidth,
    fill,
  };

  if (type === "pen") {
    return {
      ...base,
      points: [0, 0],
    };
  }

  if (type === "line" || type === "arrow") {
    return {
      ...base,
      points: [0, 0, 0, 0],
      width: 0,
      height: 0,
    };
  }

  return {
    ...base,
    width: 0,
    height: 0,
  };
}

// Update a drawing while the pointer moves.
function updateDrawing(
  active: ActiveDrawing,
  point: CanvasPoint,
): WhiteboardElement {
  const { element, startX, startY } = active;

  if (element.type === "pen") {
    const relativeX = point.x - startX;
    const relativeY = point.y - startY;

    const points = element.points ?? [];

    const lastX = points[points.length - 2] ?? 0;
    const lastY = points[points.length - 1] ?? 0;

    const distance = Math.hypot(relativeX - lastX, relativeY - lastY);

    if (distance < 2) return element;

    return {
      ...element,
      points: [...points, relativeX, relativeY],
    };
  }

  const minX = Math.min(startX, point.x);
  const minY = Math.min(startY, point.y);

  const width = Math.abs(point.x - startX);
  const height = Math.abs(point.y - startY);

  if (element.type === "line" || element.type === "arrow") {
    return {
      ...element,
      x: minX,
      y: minY,
      width,
      height,
      points: [startX - minX, startY - minY, point.x - minX, point.y - minY],
    };
  }

  return {
    ...element,
    x: minX,
    y: minY,
    width,
    height,
  };
}

// --------------------------------------------------
// Drawing hook
// --------------------------------------------------

export function useWhiteboardDrawing({
  submitOperation,
}: UseWhiteboardDrawingOptions) {
  const activeTool = useWhiteboardStore((state) => state.activeTool);

  const strokeColor = useWhiteboardStore((state) => state.strokeColor);

  const fillColor = useWhiteboardStore((state) => state.fillColor);

  const strokeWidth = useWhiteboardStore((state) => state.strokeWidth);

  const fontSize = useWhiteboardStore((state) => state.fontSize);

  const selectedElementId = useWhiteboardStore(
    (state) => state.selectedElementId,
  );

  const setSelectedElementId = useWhiteboardStore(
    (state) => state.setSelectedElementId,
  );

  const setIsDrawing = useWhiteboardStore((state) => state.setIsDrawing);

  const activeDrawingRef = useRef<ActiveDrawing | null>(null);

  const [draftElement, setDraftElement] = useState<WhiteboardElement | null>(
    null,
  );

  const [isSubmitting, setIsSubmitting] = useState(false);

  const [drawingError, setDrawingError] = useState<string | null>(null);

  // ------------------------------------------------
  // Submit an element to the backend
  // ------------------------------------------------

  const addElement = useCallback(
    async (element: WhiteboardElement) => {
      setIsSubmitting(true);
      setDrawingError(null);

      try {
        const response = await submitOperation({
          type: "add",
          element,
        });

        if (!response.success) {
          setDrawingError(response.message);
          return false;
        }

        setSelectedElementId(element.id);

        return true;
      } catch (error) {
        setDrawingError(
          error instanceof Error ? error.message : "Unable to save drawing.",
        );

        return false;
      } finally {
        setIsSubmitting(false);
      }
    },
    [submitOperation, setSelectedElementId],
  );

  // ------------------------------------------------
  // Create text or sticky note
  // ------------------------------------------------

  const createTextElement = useCallback(
    (point: CanvasPoint, type: "text" | "sticky") => {
      const element: WhiteboardElement = {
        id: createElementId(),
        type,
        x: point.x,
        y: point.y,
        width: type === "sticky" ? 200 : 240,
        height: type === "sticky" ? 160 : 80,
        text: type === "sticky" ? "New note" : "New text",
        fill: type === "sticky" ? "#fef08a" : strokeColor,
        stroke: strokeColor,
        strokeWidth: 1,
        fontSize: type === "sticky" ? 18 : fontSize,
      };

      void addElement(element);
    },
    [addElement, strokeColor, fontSize],
  );

  // ------------------------------------------------
  // Pointer down
  // ------------------------------------------------

  const handlePointerDown = useCallback(
    (point: CanvasPoint) => {
      if (isSubmitting) return;

      setDrawingError(null);

      // Selection tool.
      if (activeTool === "select") {
        setSelectedElementId(null);
        return;
      }

      // Eraser deletes elements through element selection.
      if (activeTool === "eraser") return;

      // Text and sticky notes are created on click.
      if (activeTool === "text" || activeTool === "sticky") {
        createTextElement(point, activeTool);
        return;
      }

      if (
        activeTool !== "pen" &&
        activeTool !== "rectangle" &&
        activeTool !== "circle" &&
        activeTool !== "line" &&
        activeTool !== "arrow"
      ) {
        return;
      }

      const element = createDrawingElement(
        activeTool,
        point,
        strokeColor,
        fillColor,
        strokeWidth,
      );

      activeDrawingRef.current = {
        element,
        startX: point.x,
        startY: point.y,
      };

      setDraftElement(element);
      setIsDrawing(true);
    },
    [
      activeTool,
      strokeColor,
      fillColor,
      strokeWidth,
      isSubmitting,
      setIsDrawing,
      setSelectedElementId,
      createTextElement,
    ],
  );

  // ------------------------------------------------
  // Pointer move
  // ------------------------------------------------

  const handlePointerMove = useCallback((point: CanvasPoint) => {
    const active = activeDrawingRef.current;

    if (!active) return;

    const updatedElement = updateDrawing(active, point);

    activeDrawingRef.current = {
      ...active,
      element: updatedElement,
    };

    setDraftElement(updatedElement);
  }, []);

  // ------------------------------------------------
  // Pointer up
  // ------------------------------------------------

  const handlePointerUp = useCallback(
    (point: CanvasPoint) => {
      const active = activeDrawingRef.current;

      if (!active) return;

      const finalElement = updateDrawing(active, point);

      activeDrawingRef.current = null;

      setDraftElement(null);
      setIsDrawing(false);

      // Ignore accidental clicks or tiny geometric shapes.
      if (
        (finalElement.type === "rectangle" || finalElement.type === "circle") &&
        ((finalElement.width ?? 0) < 2 || (finalElement.height ?? 0) < 2)
      ) {
        return;
      }

      // Ignore extremely short lines and arrows.
      if (
        (finalElement.type === "line" || finalElement.type === "arrow") &&
        Math.hypot(point.x - active.startX, point.y - active.startY) < 2
      ) {
        return;
      }

      void addElement(finalElement);
    },
    [addElement, setIsDrawing],
  );

  // ------------------------------------------------
  // Select or erase an existing element
  // ------------------------------------------------

  const handleElementSelect = useCallback(
    async (elementId: string) => {
      if (isSubmitting) return;

      if (activeTool === "eraser") {
        setDrawingError(null);
        setIsSubmitting(true);

        try {
          const response = await submitOperation({
            type: "delete",
            elementId,
          });

          if (!response.success) {
            setDrawingError(response.message);
            return;
          }

          if (selectedElementId === elementId) {
            setSelectedElementId(null);
          }
        } catch (error) {
          setDrawingError(
            error instanceof Error ? error.message : "Unable to erase element.",
          );
        } finally {
          setIsSubmitting(false);
        }

        return;
      }

      if (activeTool === "select") {
        setSelectedElementId(elementId);
      }
    },
    [
      activeTool,
      isSubmitting,
      submitOperation,
      selectedElementId,
      setSelectedElementId,
    ],
  );

  // ------------------------------------------------
  // Clear drawing error
  // ------------------------------------------------

  const clearDrawingError = useCallback(() => {
    setDrawingError(null);
  }, []);

  return {
    draftElement,
    selectedElementId,
    isSubmitting,
    drawingError,

    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handleElementSelect,

    clearDrawingError,
  };
}

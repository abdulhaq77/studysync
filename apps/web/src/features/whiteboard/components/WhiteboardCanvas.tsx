import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { Stage, Layer, Line } from "react-konva";

interface CanvasPoint {
  x: number;
  y: number;
}

interface CanvasViewport {
  x: number;
  y: number;
  scale: number;
}

interface WhiteboardCanvasProps {
  children?: ReactNode;
  gridEnabled?: boolean;
  onPointerDown?: (point: CanvasPoint) => void;
  onPointerMove?: (point: CanvasPoint) => void;
  onPointerUp?: (point: CanvasPoint) => void;
  className?: string;
}

const GRID_SIZE = 40;
const MIN_ZOOM = 0.25;
const MAX_ZOOM = 4;
const ZOOM_FACTOR = 1.05;

const INITIAL_VIEWPORT: CanvasViewport = {
  x: 0,
  y: 0,
  scale: 1,
};

export function WhiteboardCanvas({
  children,
  gridEnabled = true,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  className = "",
}: WhiteboardCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const panStartRef = useRef<{
    pointerX: number;
    pointerY: number;
    viewportX: number;
    viewportY: number;
  } | null>(null);

  const lastPointerRef = useRef<CanvasPoint | null>(null);

  const [dimensions, setDimensions] = useState({
    width: 0,
    height: 0,
  });

  const [viewport, setViewport] = useState<CanvasViewport>(INITIAL_VIEWPORT);

  // Responsive canvas dimensions.
  useEffect(() => {
    const container = containerRef.current;

    if (!container) return;

    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;

      setDimensions({
        width: Math.max(1, Math.floor(entry.contentRect.width)),
        height: Math.max(1, Math.floor(entry.contentRect.height)),
      });
    });

    observer.observe(container);

    return () => observer.disconnect();
  }, []);

  // Convert screen coordinates into world coordinates.
  const screenToWorld = useCallback(
    (point: CanvasPoint): CanvasPoint => ({
      x: (point.x - viewport.x) / viewport.scale,
      y: (point.y - viewport.y) / viewport.scale,
    }),
    [viewport],
  );

  // Generate visible grid lines.
  const gridLines = useMemo(() => {
    if (!gridEnabled || !dimensions.width || !dimensions.height) {
      return [];
    }

    const left = -viewport.x / viewport.scale;
    const top = -viewport.y / viewport.scale;

    const right = (dimensions.width - viewport.x) / viewport.scale;

    const bottom = (dimensions.height - viewport.y) / viewport.scale;

    const startX = Math.floor(left / GRID_SIZE) * GRID_SIZE;
    const endX = Math.ceil(right / GRID_SIZE) * GRID_SIZE;

    const startY = Math.floor(top / GRID_SIZE) * GRID_SIZE;
    const endY = Math.ceil(bottom / GRID_SIZE) * GRID_SIZE;

    const lines: {
      key: string;
      points: number[];
    }[] = [];

    for (let x = startX; x <= endX; x += GRID_SIZE) {
      lines.push({
        key: `vertical-${x}`,
        points: [x, top, x, bottom],
      });
    }

    for (let y = startY; y <= endY; y += GRID_SIZE) {
      lines.push({
        key: `horizontal-${y}`,
        points: [left, y, right, y],
      });
    }

    return lines;
  }, [gridEnabled, dimensions, viewport]);

  // Zoom around the pointer position.
  const handleWheel = useCallback(
    (event: {
      evt: WheelEvent;
      target: {
        getStage: () => {
          getPointerPosition: () => CanvasPoint | null;
        } | null;
      };
    }) => {
      event.evt.preventDefault();

      const pointer = event.target.getStage()?.getPointerPosition();

      if (!pointer) return;

      setViewport((previous) => {
        const direction = event.evt.deltaY > 0 ? -1 : 1;

        const newScale = Math.min(
          MAX_ZOOM,
          Math.max(
            MIN_ZOOM,
            direction > 0
              ? previous.scale * ZOOM_FACTOR
              : previous.scale / ZOOM_FACTOR,
          ),
        );

        const worldX = (pointer.x - previous.x) / previous.scale;

        const worldY = (pointer.y - previous.y) / previous.scale;

        return {
          scale: newScale,
          x: pointer.x - worldX * newScale,
          y: pointer.y - worldY * newScale,
        };
      });
    },
    [],
  );

  // Begin drawing or start middle-button panning.
  const handleMouseDown = useCallback(
    (event: {
      evt: MouseEvent;
      target: {
        getStage: () => {
          getPointerPosition: () => CanvasPoint | null;
        } | null;
      };
    }) => {
      if (event.evt.button === 1) {
        event.evt.preventDefault();

        const pointer = event.target.getStage()?.getPointerPosition();

        if (!pointer) return;

        panStartRef.current = {
          pointerX: pointer.x,
          pointerY: pointer.y,
          viewportX: viewport.x,
          viewportY: viewport.y,
        };

        return;
      }

      const pointer = event.target.getStage()?.getPointerPosition();

      if (!pointer) return;

      lastPointerRef.current = pointer;

      onPointerDown?.(screenToWorld(pointer));
    },
    [viewport, screenToWorld, onPointerDown],
  );

  // Handle touch drawing.
  const handleTouchStart = useCallback(
    (event: {
      evt: TouchEvent;
      target: {
        getStage: () => {
          getPointerPosition: () => CanvasPoint | null;
        } | null;
      };
    }) => {
      event.evt.preventDefault();

      const pointer = event.target.getStage()?.getPointerPosition();

      if (!pointer) return;

      lastPointerRef.current = pointer;

      onPointerDown?.(screenToWorld(pointer));
    },
    [screenToWorld, onPointerDown],
  );

  // Update pointer and active drawing.
  const updatePointer = useCallback(
    (pointer: CanvasPoint | null) => {
      if (!pointer) return;

      lastPointerRef.current = pointer;

      if (panStartRef.current) {
        const start = panStartRef.current;

        setViewport((previous) => ({
          ...previous,
          x: start.viewportX + pointer.x - start.pointerX,
          y: start.viewportY + pointer.y - start.pointerY,
        }));

        return;
      }

      onPointerMove?.(screenToWorld(pointer));
    },
    [onPointerMove, screenToWorld],
  );

  const handleMouseMove = useCallback(
    (event: {
      target: {
        getStage: () => {
          getPointerPosition: () => CanvasPoint | null;
        } | null;
      };
    }) => {
      updatePointer(event.target.getStage()?.getPointerPosition() ?? null);
    },
    [updatePointer],
  );

  const handleTouchMove = useCallback(
    (event: {
      evt: TouchEvent;
      target: {
        getStage: () => {
          getPointerPosition: () => CanvasPoint | null;
        } | null;
      };
    }) => {
      event.evt.preventDefault();

      updatePointer(event.target.getStage()?.getPointerPosition() ?? null);
    },
    [updatePointer],
  );

  // Finish drawing or panning.
  const finishPointer = useCallback(() => {
    panStartRef.current = null;

    const pointer = lastPointerRef.current;

    if (pointer) {
      onPointerUp?.(screenToWorld(pointer));
    }

    lastPointerRef.current = null;
  }, [screenToWorld, onPointerUp]);

  return (
    <div
      ref={containerRef}
      className={`relative h-full w-full overflow-hidden bg-slate-50 ${className}`}
      aria-label="Collaborative Whiteboard canvas"
    >
      {dimensions.width > 0 && dimensions.height > 0 && (
        <Stage
          width={dimensions.width}
          height={dimensions.height}
          x={viewport.x}
          y={viewport.y}
          scaleX={viewport.scale}
          scaleY={viewport.scale}
          onWheel={handleWheel}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={finishPointer}
          onMouseLeave={finishPointer}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={finishPointer}
        >
          <Layer listening={false}>
            {gridLines.map((line) => (
              <Line
                key={line.key}
                points={line.points}
                stroke="#e2e8f0"
                strokeWidth={1 / viewport.scale}
                listening={false}
              />
            ))}
          </Layer>

          <Layer>{children}</Layer>
        </Stage>
      )}
    </div>
  );
}

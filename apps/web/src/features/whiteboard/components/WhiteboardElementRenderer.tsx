import { useEffect, useRef } from "react";

import {
  Arrow,
  Ellipse,
  Group,
  Line,
  Rect,
  Text,
  Transformer,
} from "react-konva";

import type Konva from "konva";

import type {
  WhiteboardElement,
  WhiteboardElementChanges,
} from "../types/whiteboard";

interface WhiteboardElementRendererProps {
  elements: WhiteboardElement[];
  selectedElementId: string | null;
  canMove?: boolean;
  onSelect?: (elementId: string) => void;
  onMove?: (elementId: string, position: { x: number; y: number }) => void;
  onTransform?: (elementId: string, changes: WhiteboardElementChanges) => void;
}

const DEFAULT_STROKE = "#1f2937";

export function WhiteboardElementRenderer({
  elements,
  selectedElementId,
  canMove = false,
  onSelect,
  onMove,
  onTransform,
}: WhiteboardElementRendererProps) {
  const selectedNodeRef = useRef<Konva.Group | null>(null);
  const transformerRef = useRef<Konva.Transformer | null>(null);

  // Attach Transformer to the currently selected element.
  useEffect(() => {
    const transformer = transformerRef.current;
    const selectedNode = selectedNodeRef.current;

    if (!transformer) return;

    if (canMove && selectedNode) {
      transformer.nodes([selectedNode]);
    } else {
      transformer.nodes([]);
    }

    transformer.getLayer()?.batchDraw();
  }, [selectedElementId, elements, canMove]);

  return (
    <>
      {elements.map((element) => {
        const isSelected = selectedElementId === element.id;

        const stroke = element.stroke ?? DEFAULT_STROKE;
        const strokeWidth = element.strokeWidth ?? 3;

        const width = element.width ?? (element.type === "text" ? 200 : 180);

        const height = element.height ?? (element.type === "text" ? 60 : 140);

        const handleTransformEnd = (node: Konva.Group) => {
          const scaleX = node.scaleX();
          const scaleY = node.scaleY();

          const changes: WhiteboardElementChanges = {
            x: node.x(),
            y: node.y(),
            rotation: node.rotation(),
          };

          // Scale freehand and line point coordinates.
          if (
            element.type === "pen" ||
            element.type === "line" ||
            element.type === "arrow"
          ) {
            if (element.points) {
              changes.points = element.points.map(
                (value, index) => value * (index % 2 === 0 ? scaleX : scaleY),
              );
            }

            if (element.width !== undefined) {
              changes.width = element.width * scaleX;
            }

            if (element.height !== undefined) {
              changes.height = element.height * scaleY;
            }
          } else {
            // Resize geometric shapes, text and sticky notes.
            changes.width = Math.max(20, width * scaleX);
            changes.height = Math.max(20, height * scaleY);
          }

          // Reset temporary Konva scaling.
          node.scaleX(1);
          node.scaleY(1);

          onTransform?.(element.id, changes);
        };

        return (
          <Group
            key={element.id}
            ref={isSelected ? selectedNodeRef : undefined}
            x={element.x}
            y={element.y}
            rotation={element.rotation ?? 0}
            draggable={canMove}
            onClick={(event) => {
              event.cancelBubble = true;
              onSelect?.(element.id);
            }}
            onTap={(event) => {
              event.cancelBubble = true;
              onSelect?.(element.id);
            }}
            onDragStart={() => {
              onSelect?.(element.id);
            }}
            onDragEnd={(event) => {
              const position = event.target.position();

              onMove?.(element.id, {
                x: position.x,
                y: position.y,
              });
            }}
            onTransformEnd={() => {
              const node = selectedNodeRef.current;

              if (!node) return;

              handleTransformEnd(node);
            }}
          >
            {element.type === "pen" && (
              <Line
                points={element.points ?? []}
                stroke={stroke}
                strokeWidth={strokeWidth}
                lineCap="round"
                lineJoin="round"
                tension={0.3}
              />
            )}

            {element.type === "rectangle" && (
              <Rect
                width={width}
                height={height}
                fill={element.fill ?? "transparent"}
                stroke={stroke}
                strokeWidth={strokeWidth}
              />
            )}

            {element.type === "circle" && (
              <Ellipse
                x={width / 2}
                y={height / 2}
                radiusX={width / 2}
                radiusY={height / 2}
                fill={element.fill ?? "transparent"}
                stroke={stroke}
                strokeWidth={strokeWidth}
              />
            )}

            {element.type === "line" && (
              <Line
                points={element.points ?? [0, 0, width, height]}
                stroke={stroke}
                strokeWidth={strokeWidth}
                lineCap="round"
                lineJoin="round"
              />
            )}

            {element.type === "arrow" && (
              <Arrow
                points={element.points ?? [0, 0, width, height]}
                stroke={stroke}
                fill={stroke}
                strokeWidth={strokeWidth}
                pointerLength={12}
                pointerWidth={12}
                lineCap="round"
                lineJoin="round"
              />
            )}

            {element.type === "text" && (
              <Text
                text={element.text ?? ""}
                width={width}
                height={height}
                fontSize={element.fontSize ?? 24}
                fill={element.fill ?? stroke}
                fontFamily="Inter, sans-serif"
                wrap="word"
                verticalAlign="top"
              />
            )}

            {element.type === "sticky" && (
              <>
                <Rect
                  width={width}
                  height={height}
                  fill={element.fill ?? "#fef08a"}
                  stroke={element.stroke ?? "#eab308"}
                  strokeWidth={strokeWidth}
                  cornerRadius={5}
                  shadowColor="#000000"
                  shadowBlur={5}
                  shadowOpacity={0.12}
                  shadowOffsetY={2}
                />

                <Text
                  x={12}
                  y={12}
                  width={Math.max(0, width - 24)}
                  height={Math.max(0, height - 24)}
                  text={element.text ?? ""}
                  fontSize={element.fontSize ?? 18}
                  fill="#292524"
                  fontFamily="Inter, sans-serif"
                  wrap="word"
                  verticalAlign="top"
                />
              </>
            )}

            {isSelected &&
              element.type !== "pen" &&
              element.type !== "line" &&
              element.type !== "arrow" && (
                <Rect
                  width={width}
                  height={height}
                  stroke="#2563eb"
                  strokeWidth={1.5}
                  dash={[6, 4]}
                  listening={false}
                  fill="transparent"
                />
              )}
          </Group>
        );
      })}

      {/* Resize and rotation controls */}
      <Transformer
        ref={transformerRef}
        rotateEnabled={canMove}
        flipEnabled={false}
        keepRatio={false}
        enabledAnchors={[
          "top-left",
          "top-center",
          "top-right",
          "middle-left",
          "middle-right",
          "bottom-left",
          "bottom-center",
          "bottom-right",
        ]}
        anchorSize={8}
        anchorCornerRadius={3}
        anchorFill="#ffffff"
        anchorStroke="#2563eb"
        borderStroke="#2563eb"
        borderDash={[4, 4]}
        rotateAnchorOffset={30}
        boundBoxFunc={(oldBox, newBox) => {
          const isFreeform =
            elements.find((element) => element.id === selectedElementId)
              ?.type === "pen" ||
            elements.find((element) => element.id === selectedElementId)
              ?.type === "line" ||
            elements.find((element) => element.id === selectedElementId)
              ?.type === "arrow";

          if (isFreeform) {
            return Math.abs(newBox.width) < 10 && Math.abs(newBox.height) < 10
              ? oldBox
              : newBox;
          }

          if (Math.abs(newBox.width) < 20 || Math.abs(newBox.height) < 20) {
            return oldBox;
          }

          return newBox;
        }}
      />
    </>
  );
}

import { describe, expect, it } from "vitest";

import {
  whiteboardElementSchema,
  updateWhiteboardElementSchema,
  whiteboardOperationSchema,
  whiteboardOperationRequestSchema,
  whiteboardRoomParamsSchema,
} from "../../src/modules/whiteboard/schemas/whiteboard.schema.js";

describe("Whiteboard Validation Schemas", () => {
  // --------------------------------------------------
  // Whiteboard element validation
  // --------------------------------------------------

  describe("whiteboardElementSchema", () => {
    it("should accept a valid rectangle", () => {
      const result = whiteboardElementSchema.safeParse({
        id: "rectangle-1",
        type: "rectangle",
        x: 10,
        y: 20,
        width: 100,
        height: 50,
      });

      expect(result.success).toBe(true);
    });

    it("should accept a valid freehand drawing", () => {
      const result = whiteboardElementSchema.safeParse({
        id: "pen-1",
        type: "pen",
        x: 10,
        y: 20,
        points: [10, 20, 30, 40],
      });

      expect(result.success).toBe(true);
    });

    it("should reject pen drawings without points", () => {
      const result = whiteboardElementSchema.safeParse({
        id: "pen-1",
        type: "pen",
        x: 10,
        y: 20,
      });

      expect(result.success).toBe(false);
    });

    it("should reject lines without points", () => {
      const result = whiteboardElementSchema.safeParse({
        id: "line-1",
        type: "line",
        x: 10,
        y: 20,
      });

      expect(result.success).toBe(false);
    });

    it("should reject rectangles without dimensions", () => {
      const result = whiteboardElementSchema.safeParse({
        id: "rectangle-1",
        type: "rectangle",
        x: 10,
        y: 20,
      });

      expect(result.success).toBe(false);
    });

    it("should reject text elements without text content", () => {
      const result = whiteboardElementSchema.safeParse({
        id: "text-1",
        type: "text",
        x: 10,
        y: 20,
      });

      expect(result.success).toBe(false);
    });

    it("should reject sticky notes without text content", () => {
      const result = whiteboardElementSchema.safeParse({
        id: "sticky-1",
        type: "sticky",
        x: 10,
        y: 20,
      });

      expect(result.success).toBe(false);
    });

    it("should reject drawing points with an odd number of coordinates", () => {
      const result = whiteboardElementSchema.safeParse({
        id: "pen-1",
        type: "pen",
        x: 10,
        y: 20,
        points: [10, 20, 30],
      });

      expect(result.success).toBe(false);
    });

    it("should reject coordinates outside allowed boundaries", () => {
      const result = whiteboardElementSchema.safeParse({
        id: "rectangle-1",
        type: "rectangle",
        x: 200000,
        y: 20,
        width: 100,
        height: 50,
      });

      expect(result.success).toBe(false);
    });

    it("should reject invalid element types", () => {
      const result = whiteboardElementSchema.safeParse({
        id: "element-1",
        type: "triangle",
        x: 10,
        y: 20,
      });

      expect(result.success).toBe(false);
    });

    it("should reject unexpected element properties", () => {
      const result = whiteboardElementSchema.safeParse({
        id: "rectangle-1",
        type: "rectangle",
        x: 10,
        y: 20,
        width: 100,
        height: 50,
        unauthorizedField: true,
      });

      expect(result.success).toBe(false);
    });
  });

  // --------------------------------------------------
  // Element update validation
  // --------------------------------------------------

  describe("updateWhiteboardElementSchema", () => {
    it("should accept partial element updates", () => {
      const result = updateWhiteboardElementSchema.safeParse({
        x: 50,
        y: 100,
      });

      expect(result.success).toBe(true);
    });

    it("should reject empty updates", () => {
      const result = updateWhiteboardElementSchema.safeParse({});

      expect(result.success).toBe(false);
    });

    it("should reject unauthorized update properties", () => {
      const result = updateWhiteboardElementSchema.safeParse({
        createdBy: "unauthorized-user",
      });

      expect(result.success).toBe(false);
    });
  });

  // --------------------------------------------------
  // Operation validation
  // --------------------------------------------------

  describe("whiteboardOperationSchema", () => {
    it("should accept a valid add operation", () => {
      const result = whiteboardOperationSchema.safeParse({
        type: "add",
        element: {
          id: "rectangle-1",
          type: "rectangle",
          x: 10,
          y: 20,
          width: 100,
          height: 50,
        },
      });

      expect(result.success).toBe(true);
    });

    it("should accept a valid update operation", () => {
      const result = whiteboardOperationSchema.safeParse({
        type: "update",
        elementId: "rectangle-1",
        changes: {
          x: 100,
        },
      });

      expect(result.success).toBe(true);
    });

    it("should accept a valid delete operation", () => {
      const result = whiteboardOperationSchema.safeParse({
        type: "delete",
        elementId: "rectangle-1",
      });

      expect(result.success).toBe(true);
    });

    it("should accept a clear operation", () => {
      const result = whiteboardOperationSchema.safeParse({
        type: "clear",
      });

      expect(result.success).toBe(true);
    });

    it("should reject unknown operation types", () => {
      const result = whiteboardOperationSchema.safeParse({
        type: "duplicate",
      });

      expect(result.success).toBe(false);
    });
  });

  // --------------------------------------------------
  // Operation request validation
  // --------------------------------------------------

  describe("whiteboardOperationRequestSchema", () => {
    it("should accept a valid operation request", () => {
      const result = whiteboardOperationRequestSchema.safeParse({
        baseRevision: 5,
        operation: {
          type: "clear",
        },
      });

      expect(result.success).toBe(true);
    });

    it("should reject negative revisions", () => {
      const result = whiteboardOperationRequestSchema.safeParse({
        baseRevision: -1,
        operation: {
          type: "clear",
        },
      });

      expect(result.success).toBe(false);
    });

    it("should reject non-integer revisions", () => {
      const result = whiteboardOperationRequestSchema.safeParse({
        baseRevision: 1.5,
        operation: {
          type: "clear",
        },
      });

      expect(result.success).toBe(false);
    });
  });

  // --------------------------------------------------
  // Room parameter validation
  // --------------------------------------------------

  describe("whiteboardRoomParamsSchema", () => {
    it("should accept valid MongoDB room IDs", () => {
      const result = whiteboardRoomParamsSchema.safeParse({
        roomId: "64b000000000000000000001",
      });

      expect(result.success).toBe(true);
    });

    it("should reject invalid room IDs", () => {
      const result = whiteboardRoomParamsSchema.safeParse({
        roomId: "invalid-room-id",
      });

      expect(result.success).toBe(false);
    });
  });
});

import { describe, expect, it } from "vitest";

import {
  createRoomSchema,
  updateRoomSchema,
  listRoomsQuerySchema,
} from "../../src/modules/rooms/schemas/room.schema.js";

describe("Study Room Validation Schemas", () => {
  describe("createRoomSchema", () => {
    it("should accept valid room data", () => {
      const result = createRoomSchema.safeParse({
        name: "Mathematics Group",
        description: "Collaborative mathematics learning.",
        subject: "Mathematics",
        visibility: "private",
      });

      expect(result.success).toBe(true);
    });

    it("should apply default values", () => {
      const result = createRoomSchema.parse({
        name: "Physics Group",
        subject: "Physics",
      });

      expect(result.description).toBe("");
      expect(result.visibility).toBe("private");
    });

    it("should reject short room names", () => {
      const result = createRoomSchema.safeParse({
        name: "AB",
        subject: "Physics",
      });

      expect(result.success).toBe(false);
    });

    it("should reject invalid visibility", () => {
      const result = createRoomSchema.safeParse({
        name: "Physics Group",
        subject: "Physics",
        visibility: "restricted",
      });

      expect(result.success).toBe(false);
    });

    it("should reject unexpected fields", () => {
      const result = createRoomSchema.safeParse({
        name: "Physics Group",
        subject: "Physics",
        ownerId: "unauthorized-owner",
      });

      expect(result.success).toBe(false);
    });
  });

  describe("updateRoomSchema", () => {
    it("should accept partial updates", () => {
      const result = updateRoomSchema.safeParse({
        name: "Updated Physics Group",
      });

      expect(result.success).toBe(true);
    });

    it("should reject empty updates", () => {
      const result = updateRoomSchema.safeParse({});

      expect(result.success).toBe(false);
    });

    it("should reject unauthorized fields", () => {
      const result = updateRoomSchema.safeParse({
        ownerId: "unauthorized-owner",
      });

      expect(result.success).toBe(false);
    });
  });

  describe("listRoomsQuerySchema", () => {
    it("should apply pagination defaults", () => {
      const result = listRoomsQuerySchema.parse({});

      expect(result.page).toBe(1);
      expect(result.limit).toBe(12);
    });

    it("should coerce pagination values", () => {
      const result = listRoomsQuerySchema.parse({
        page: "2",
        limit: "20",
      });

      expect(result.page).toBe(2);
      expect(result.limit).toBe(20);
    });

    it("should reject limits greater than 50", () => {
      const result = listRoomsQuerySchema.safeParse({
        limit: "100",
      });

      expect(result.success).toBe(false);
    });

    it("should reject invalid visibility filters", () => {
      const result = listRoomsQuerySchema.safeParse({
        visibility: "restricted",
      });

      expect(result.success).toBe(false);
    });
  });
});

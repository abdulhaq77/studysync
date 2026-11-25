import { describe, expect, it } from "vitest";

import {
  createTaskSchema,
  updateTaskSchema,
  listTasksQuerySchema,
  taskIdParamSchema,
} from "../../src/modules/tasks/schemas/task.schema.js";

describe("Task Validation Schemas", () => {
  describe("createTaskSchema", () => {
    it("should accept valid personal task data", () => {
      const result = createTaskSchema.safeParse({
        scope: "personal",
        title: "Complete mathematics assignment",
      });

      expect(result.success).toBe(true);
    });

    it("should apply default values", () => {
      const result = createTaskSchema.parse({
        scope: "personal",
        title: "Complete physics assignment",
      });

      expect(result.description).toBe("");
      expect(result.priority).toBe("medium");
    });

    it("should accept valid room task data", () => {
      const result = createTaskSchema.safeParse({
        scope: "room",
        roomId: "507f1f77bcf86cd799439011",
        title: "Prepare group presentation",
        priority: "high",
      });

      expect(result.success).toBe(true);
    });

    it("should reject short task titles", () => {
      const result = createTaskSchema.safeParse({
        scope: "personal",
        title: "AB",
      });

      expect(result.success).toBe(false);
    });

    it("should reject personal tasks with room IDs", () => {
      const result = createTaskSchema.safeParse({
        scope: "personal",
        roomId: "507f1f77bcf86cd799439011",
        title: "Complete assignment",
      });

      expect(result.success).toBe(false);
    });

    it("should require room ID for shared tasks", () => {
      const result = createTaskSchema.safeParse({
        scope: "room",
        title: "Prepare presentation",
      });

      expect(result.success).toBe(false);
    });

    it("should reject personal tasks with assignees", () => {
      const result = createTaskSchema.safeParse({
        scope: "personal",
        title: "Complete assignment",
        assigneeId: "507f1f77bcf86cd799439011",
      });

      expect(result.success).toBe(false);
    });

    it("should reject invalid priority", () => {
      const result = createTaskSchema.safeParse({
        scope: "personal",
        title: "Complete assignment",
        priority: "urgent",
      });

      expect(result.success).toBe(false);
    });

    it("should reject unexpected fields", () => {
      const result = createTaskSchema.safeParse({
        scope: "personal",
        title: "Complete assignment",
        createdBy: "unauthorized-user",
      });

      expect(result.success).toBe(false);
    });
  });

  describe("updateTaskSchema", () => {
    it("should accept partial updates", () => {
      const result = updateTaskSchema.safeParse({
        status: "in_progress",
      });

      expect(result.success).toBe(true);
    });

    it("should reject empty updates", () => {
      const result = updateTaskSchema.safeParse({});

      expect(result.success).toBe(false);
    });

    it("should reject invalid status", () => {
      const result = updateTaskSchema.safeParse({
        status: "pending",
      });

      expect(result.success).toBe(false);
    });

    it("should reject unauthorized fields", () => {
      const result = updateTaskSchema.safeParse({
        createdBy: "unauthorized-user",
      });

      expect(result.success).toBe(false);
    });
  });

  describe("listTasksQuerySchema", () => {
    it("should apply pagination defaults", () => {
      const result = listTasksQuerySchema.parse({});

      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
    });

    it("should coerce pagination values", () => {
      const result = listTasksQuerySchema.parse({
        page: "2",
        limit: "10",
      });

      expect(result.page).toBe(2);
      expect(result.limit).toBe(10);
    });

    it("should reject limits greater than 50", () => {
      const result = listTasksQuerySchema.safeParse({
        limit: "100",
      });

      expect(result.success).toBe(false);
    });

    it("should reject invalid status filters", () => {
      const result = listTasksQuerySchema.safeParse({
        status: "pending",
      });

      expect(result.success).toBe(false);
    });
  });

  describe("taskIdParamSchema", () => {
    it("should accept valid task IDs", () => {
      const result = taskIdParamSchema.safeParse({
        taskId: "507f1f77bcf86cd799439011",
      });

      expect(result.success).toBe(true);
    });

    it("should reject invalid task IDs", () => {
      const result = taskIdParamSchema.safeParse({
        taskId: "invalid-id",
      });

      expect(result.success).toBe(false);
    });
  });
});

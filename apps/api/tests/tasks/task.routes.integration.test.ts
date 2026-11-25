import { beforeEach, describe, expect, it, vi } from "vitest";

import request from "supertest";

import app from "../../src/app.js";

import { createAccessToken } from "../../src/modules/auth/utils/token.utils.js";

import { createCsrfToken } from "../../src/modules/auth/utils/csrf.utils.js";

import {
  ACCESS_COOKIE,
  CSRF_COOKIE,
} from "../../src/modules/auth/utils/cookie.utils.js";

const mocks = vi.hoisted(() => ({
  sessionExists: vi.fn(),
  createTask: vi.fn(),
  getTasks: vi.fn(),
  getTask: vi.fn(),
  updateTask: vi.fn(),
  deleteTask: vi.fn(),
}));

vi.mock("../../src/modules/auth/models/session.model.js", () => ({
  SessionModel: {
    exists: mocks.sessionExists,
  },
}));

vi.mock("../../src/modules/tasks/services/task.service.js", () => ({
  createTask: mocks.createTask,
  getTasks: mocks.getTasks,
  getTask: mocks.getTask,
  updateTask: mocks.updateTask,
  deleteTask: mocks.deleteTask,
}));

const userId = "64b000000000000000000001";
const sessionId = "64b000000000000000000002";
const taskId = "64b000000000000000000003";

async function createAuthCookie() {
  const accessToken = await createAccessToken({
    userId,
    sessionId,
  });

  return `${ACCESS_COOKIE}=${accessToken}`;
}

async function createAuthenticatedSession() {
  const accessToken = await createAccessToken({
    userId,
    sessionId,
  });

  const csrfToken = createCsrfToken();

  return {
    csrfToken,
    cookie: [
      `${ACCESS_COOKIE}=${accessToken}`,
      `${CSRF_COOKIE}=${csrfToken}`,
    ].join("; "),
  };
}

type MutationMethod = "POST" | "PATCH" | "DELETE";

async function sendMutation(
  method: MutationMethod,
  path: string,
  cookie: string,
) {
  const testRequest =
    method === "POST"
      ? request(app).post(path)
      : method === "PATCH"
        ? request(app).patch(path)
        : request(app).delete(path);

  return testRequest.set("Cookie", cookie).send({});
}

describe("Task API Security and Integration", () => {
  beforeEach(() => {
    vi.resetAllMocks();

    mocks.sessionExists.mockResolvedValue({
      _id: sessionId,
    });

    mocks.createTask.mockResolvedValue({
      _id: taskId,
      title: "Complete mathematics assignment",
      scope: "personal",
    });

    mocks.getTasks.mockResolvedValue({
      tasks: [],
      pagination: {
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 0,
      },
    });

    mocks.getTask.mockResolvedValue({
      _id: taskId,
      title: "Complete mathematics assignment",
    });

    mocks.updateTask.mockResolvedValue({
      _id: taskId,
      status: "completed",
    });

    mocks.deleteTask.mockResolvedValue({
      taskId,
      deleted: true,
    });
  });

  describe("Authentication", () => {
    it("should reject unauthenticated task requests", async () => {
      const response = await request(app).get("/api/v1/tasks");

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);

      expect(mocks.getTasks).not.toHaveBeenCalled();
    });

    it("should reject invalid access tokens", async () => {
      const response = await request(app)
        .get("/api/v1/tasks")
        .set("Cookie", `${ACCESS_COOKIE}=invalid-token`);

      expect(response.status).toBe(401);

      expect(mocks.sessionExists).not.toHaveBeenCalled();
    });

    it("should allow authenticated users to retrieve tasks", async () => {
      const cookie = await createAuthCookie();

      const response = await request(app)
        .get("/api/v1/tasks")
        .set("Cookie", cookie);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);

      expect(mocks.sessionExists).toHaveBeenCalledTimes(1);
      expect(mocks.getTasks).toHaveBeenCalledTimes(1);

      expect(mocks.getTasks).toHaveBeenCalledWith(
        userId,
        expect.objectContaining({
          page: 1,
          limit: 20,
        }),
      );
    });

    it("should reject revoked or inactive sessions", async () => {
      mocks.sessionExists.mockResolvedValue(null);

      const cookie = await createAuthCookie();

      const response = await request(app)
        .get("/api/v1/tasks")
        .set("Cookie", cookie);

      expect(response.status).toBe(401);

      expect(mocks.getTasks).not.toHaveBeenCalled();
    });
  });

  describe("CSRF Protection", () => {
    const mutationRoutes: {
      method: MutationMethod;
      path: string;
    }[] = [
      {
        method: "POST",
        path: "/api/v1/tasks",
      },
      {
        method: "PATCH",
        path: `/api/v1/tasks/${taskId}`,
      },
      {
        method: "DELETE",
        path: `/api/v1/tasks/${taskId}`,
      },
    ];

    it.each(mutationRoutes)(
      "should reject $method $path without CSRF protection",
      async ({ method, path }) => {
        const cookie = await createAuthCookie();

        const response = await sendMutation(method, path, cookie);

        expect(response.status).toBe(403);
        expect(response.body.success).toBe(false);
      },
    );

    it("should reject mismatched CSRF tokens", async () => {
      const session = await createAuthenticatedSession();

      const response = await request(app)
        .post("/api/v1/tasks")
        .set("Cookie", session.cookie)
        .set("x-csrf-token", createCsrfToken())
        .send({
          scope: "personal",
          title: "Complete assignment",
        });

      expect(response.status).toBe(403);

      expect(mocks.createTask).not.toHaveBeenCalled();
    });
  });

  describe("Task Creation", () => {
    it("should create a task with valid authentication and CSRF protection", async () => {
      const session = await createAuthenticatedSession();

      const payload = {
        scope: "personal",
        title: "Complete mathematics assignment",
      };

      const response = await request(app)
        .post("/api/v1/tasks")
        .set("Cookie", session.cookie)
        .set("x-csrf-token", session.csrfToken)
        .send(payload);

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);

      expect(mocks.createTask).toHaveBeenCalledWith(
        userId,
        expect.objectContaining({
          scope: "personal",
          title: payload.title,
          description: "",
          priority: "medium",
        }),
      );
    });

    it("should reject invalid task creation data", async () => {
      const session = await createAuthenticatedSession();

      const response = await request(app)
        .post("/api/v1/tasks")
        .set("Cookie", session.cookie)
        .set("x-csrf-token", session.csrfToken)
        .send({
          scope: "personal",
          title: "AB",
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);

      expect(mocks.createTask).not.toHaveBeenCalled();
    });
  });

  describe("Task Retrieval", () => {
    it("should retrieve tasks with query filters", async () => {
      const cookie = await createAuthCookie();

      const response = await request(app)
        .get("/api/v1/tasks?scope=personal&status=todo&page=2&limit=10")
        .set("Cookie", cookie);

      expect(response.status).toBe(200);

      expect(mocks.getTasks).toHaveBeenCalledWith(
        userId,
        expect.objectContaining({
          scope: "personal",
          status: "todo",
          page: 2,
          limit: 10,
        }),
      );
    });

    it("should retrieve a single task", async () => {
      const cookie = await createAuthCookie();

      const response = await request(app)
        .get(`/api/v1/tasks/${taskId}`)
        .set("Cookie", cookie);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);

      expect(mocks.getTask).toHaveBeenCalledWith(userId, taskId);
    });

    it("should reject invalid task IDs", async () => {
      const cookie = await createAuthCookie();

      const response = await request(app)
        .get("/api/v1/tasks/invalid-task-id")
        .set("Cookie", cookie);

      expect(response.status).toBe(400);

      expect(mocks.getTask).not.toHaveBeenCalled();
    });
  });

  describe("Task Updates", () => {
    it("should update a task with valid authentication and CSRF protection", async () => {
      const session = await createAuthenticatedSession();

      const payload = {
        status: "completed",
      };

      const response = await request(app)
        .patch(`/api/v1/tasks/${taskId}`)
        .set("Cookie", session.cookie)
        .set("x-csrf-token", session.csrfToken)
        .send(payload);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);

      expect(mocks.updateTask).toHaveBeenCalledWith(userId, taskId, payload);
    });

    it("should reject empty task updates", async () => {
      const session = await createAuthenticatedSession();

      const response = await request(app)
        .patch(`/api/v1/tasks/${taskId}`)
        .set("Cookie", session.cookie)
        .set("x-csrf-token", session.csrfToken)
        .send({});

      expect(response.status).toBe(400);

      expect(mocks.updateTask).not.toHaveBeenCalled();
    });
  });

  describe("Task Deletion", () => {
    it("should delete a task with valid authentication and CSRF protection", async () => {
      const session = await createAuthenticatedSession();

      const response = await request(app)
        .delete(`/api/v1/tasks/${taskId}`)
        .set("Cookie", session.cookie)
        .set("x-csrf-token", session.csrfToken);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);

      expect(mocks.deleteTask).toHaveBeenCalledWith(userId, taskId);
    });
  });
});

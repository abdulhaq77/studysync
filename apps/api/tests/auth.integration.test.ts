import { describe, expect, it } from "vitest";
import request from "supertest";

import app from "../src/app.js";

describe("StudySync Authentication API", () => {
  describe("GET /api/v1/auth/csrf", () => {
    it("should generate a CSRF token", async () => {
      const response = await request(app).get("/api/v1/auth/csrf");

      expect(response.status).toBe(200);

      expect(response.body.success).toBe(true);

      expect(response.body.data.csrfToken).toBeTypeOf("string");

      expect(response.body.data.csrfToken.length).toBeGreaterThan(20);

      expect(response.headers["set-cookie"]).toBeDefined();
    });
  });

  describe("POST /api/v1/auth/register", () => {
    it("should reject requests without CSRF protection", async () => {
      const response = await request(app).post("/api/v1/auth/register").send({
        name: "Test Student",
        email: "student@example.com",
        password: "StrongPassword123",
      });

      expect(response.status).toBe(403);

      expect(response.body.success).toBe(false);
    });

    it("should reject invalid registration data", async () => {
      const agent = request.agent(app);

      const csrfResponse = await agent.get("/api/v1/auth/csrf");

      const csrfToken = csrfResponse.body.data.csrfToken;

      const response = await agent
        .post("/api/v1/auth/register")
        .set("x-csrf-token", csrfToken)
        .send({
          name: "A",
          email: "invalid-email",
          password: "short",
        });

      expect(response.status).toBe(400);

      expect(response.body.success).toBe(false);
    });

    it("should reject unexpected registration fields", async () => {
      const agent = request.agent(app);

      const csrfResponse = await agent.get("/api/v1/auth/csrf");

      const csrfToken = csrfResponse.body.data.csrfToken;

      const response = await agent
        .post("/api/v1/auth/register")
        .set("x-csrf-token", csrfToken)
        .send({
          name: "Test Student",
          email: "student@example.com",
          password: "StrongPassword123",
          role: "admin",
        });

      expect(response.status).toBe(400);
    });
  });

  describe("POST /api/v1/auth/login", () => {
    it("should reject invalid login credentials format", async () => {
      const agent = request.agent(app);

      const csrfResponse = await agent.get("/api/v1/auth/csrf");

      const csrfToken = csrfResponse.body.data.csrfToken;

      const response = await agent
        .post("/api/v1/auth/login")
        .set("x-csrf-token", csrfToken)
        .send({
          email: "invalid-email",
          password: "",
        });

      expect(response.status).toBe(400);
    });
  });

  describe("GET /api/v1/auth/me", () => {
    it("should reject unauthenticated requests", async () => {
      const response = await request(app).get("/api/v1/auth/me");

      expect(response.status).toBe(401);

      expect(response.body.success).toBe(false);
    });
  });
});

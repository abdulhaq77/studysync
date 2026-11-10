import type { RequestHandler } from "express";

import { loginSchema, registerSchema } from "../schemas/auth.schema.js";

import { loginUser, registerUser } from "../services/auth.service.js";

import { UserModel } from "../models/user.model.js";

import {
  setAuthCookies,
  setCsrfCookie,
  clearAuthCookies,
  REFRESH_COOKIE,
  ACCESS_COOKIE,
} from "../utils/cookie.utils.js";

import { createCsrfToken } from "../utils/csrf.utils.js";

import { AppError } from "../../../shared/errors/AppError.js";

import {
  extractSessionIdFromRefreshToken,
  verifyAccessToken,
} from "../utils/token.utils.js";

import {
  rotateRefreshToken,
  revokeSessionById,
} from "../services/session.service.js";

export const getCsrfToken: RequestHandler = (_req, res) => {
  const token = createCsrfToken();

  setCsrfCookie(res, token);

  res.status(200).json({
    success: true,
    data: {
      csrfToken: token,
    },
  });
};

export const register: RequestHandler = async (req, res) => {
  const input = registerSchema.parse(req.body);

  const result = await registerUser(input, {
    userAgent: req.get("user-agent") ?? "",
    ipAddress: req.ip ?? "",
  });

  setAuthCookies(res, result.accessToken, result.refreshToken);

  res.status(201).json({
    success: true,
    message: "Account created successfully.",
    data: {
      user: result.user,
    },
  });
};

export const login: RequestHandler = async (req, res) => {
  const input = loginSchema.parse(req.body);

  const result = await loginUser(input, {
    userAgent: req.get("user-agent") ?? "",
    ipAddress: req.ip ?? "",
  });

  setAuthCookies(res, result.accessToken, result.refreshToken);

  res.status(200).json({
    success: true,
    message: "Login successful.",
    data: {
      user: result.user,
    },
  });
};

export const getCurrentUser: RequestHandler = async (req, res) => {
  if (!req.auth) {
    throw new AppError(401, "Authentication required.", "UNAUTHORIZED");
  }

  const user = await UserModel.findById(req.auth.userId)
    .select("_id name email avatarUrl bio createdAt")
    .lean();

  if (!user) {
    throw new AppError(401, "User account no longer exists.", "USER_NOT_FOUND");
  }

  res.status(200).json({
    success: true,
    data: {
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        avatarUrl: user.avatarUrl,
        bio: user.bio,
        createdAt: user.createdAt,
      },
    },
  });
};

export const refresh: RequestHandler = async (req, res) => {
  const refreshToken = req.cookies?.[REFRESH_COOKIE];

  if (typeof refreshToken !== "string" || !refreshToken) {
    throw new AppError(
      401,
      "Refresh token is required.",
      "REFRESH_TOKEN_REQUIRED",
    );
  }

  const result = await rotateRefreshToken(refreshToken);

  setAuthCookies(res, result.accessToken, result.refreshToken);

  res.status(200).json({
    success: true,
    message: "Session renewed successfully.",
  });
};

export const logout: RequestHandler = async (req, res) => {
  const accessToken = req.cookies?.[ACCESS_COOKIE];
  const refreshToken = req.cookies?.[REFRESH_COOKIE];

  let sessionId: string | null = null;

  if (typeof accessToken === "string") {
    try {
      const payload = await verifyAccessToken(accessToken);
      sessionId = payload.sessionId;
    } catch {
      // Access token may have expired.
      // Try identifying the session using the refresh token.
    }
  }

  if (!sessionId && typeof refreshToken === "string") {
    sessionId = extractSessionIdFromRefreshToken(refreshToken);
  }

  if (sessionId) {
    await revokeSessionById(sessionId);
  }

  clearAuthCookies(res);

  res.status(200).json({
    success: true,
    message: "Logged out successfully.",
  });
};

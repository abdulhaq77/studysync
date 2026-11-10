import type { RequestHandler } from "express";

import { verifyAccessToken } from "../modules/auth/utils/token.utils.js";

import { ACCESS_COOKIE } from "../modules/auth/utils/cookie.utils.js";

import { SessionModel } from "../modules/auth/models/session.model.js";

export const requireAuth: RequestHandler = async (req, res, next) => {
  const token = req.cookies?.[ACCESS_COOKIE];

  if (typeof token !== "string" || !token) {
    res.status(401).json({
      success: false,
      message: "Authentication required.",
    });

    return;
  }

  let payload;

  try {
    payload = await verifyAccessToken(token);
  } catch {
    res.status(401).json({
      success: false,
      message: "Invalid or expired access token.",
    });

    return;
  }

  const session = await SessionModel.exists({
    _id: payload.sessionId,
    userId: payload.userId,
    revokedAt: null,
    expiresAt: {
      $gt: new Date(),
    },
  });

  if (!session) {
    res.status(401).json({
      success: false,
      message: "Your session is no longer active.",
    });

    return;
  }

  req.auth = {
    userId: payload.userId,
    sessionId: payload.sessionId,
  };

  next();
};

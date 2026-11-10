import type { RequestHandler } from "express";

import { AppError } from "../shared/errors/AppError.js";

import { CSRF_COOKIE } from "../modules/auth/utils/cookie.utils.js";

import { verifyCsrfToken } from "../modules/auth/utils/csrf.utils.js";

export const requireCsrf: RequestHandler = (req, _res, next) => {
  const cookieToken = req.cookies?.[CSRF_COOKIE];

  const headerToken = req.get("x-csrf-token");

  if (
    typeof cookieToken !== "string" ||
    typeof headerToken !== "string" ||
    cookieToken !== headerToken ||
    !verifyCsrfToken(headerToken)
  ) {
    next(new AppError(403, "CSRF validation failed.", "CSRF_INVALID"));

    return;
  }

  next();
};

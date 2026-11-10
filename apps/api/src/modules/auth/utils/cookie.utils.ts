import type { CookieOptions, Response } from "express";

import { env } from "../../../config/env.js";

const isProduction = env.NODE_ENV === "production";

export const ACCESS_COOKIE = isProduction
  ? "__Host-studysync_access"
  : "studysync_access";

export const REFRESH_COOKIE = isProduction
  ? "__Host-studysync_refresh"
  : "studysync_refresh";

export const CSRF_COOKIE = isProduction
  ? "__Host-studysync_csrf"
  : "studysync_csrf";

const baseCookieOptions: CookieOptions = {
  secure: isProduction,
  sameSite: "lax",
  path: "/",
};

const accessCookieOptions: CookieOptions = {
  ...baseCookieOptions,
  httpOnly: true,
  maxAge: 10 * 60 * 1000,
};

const refreshCookieOptions: CookieOptions = {
  ...baseCookieOptions,
  httpOnly: true,
  maxAge: 30 * 24 * 60 * 60 * 1000,
};

const csrfCookieOptions: CookieOptions = {
  ...baseCookieOptions,
  httpOnly: false,
};

export function setAuthCookies(
  res: Response,
  accessToken: string,
  refreshToken: string,
): void {
  res.cookie(ACCESS_COOKIE, accessToken, accessCookieOptions);

  res.cookie(REFRESH_COOKIE, refreshToken, refreshCookieOptions);
}

export function setCsrfCookie(res: Response, token: string): void {
  res.cookie(CSRF_COOKIE, token, csrfCookieOptions);
}

export function clearAuthCookies(res: Response): void {
  res.clearCookie(ACCESS_COOKIE, {
    ...baseCookieOptions,
    httpOnly: true,
  });

  res.clearCookie(REFRESH_COOKIE, {
    ...baseCookieOptions,
    httpOnly: true,
  });
}

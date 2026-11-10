import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";

import { axiosInstance } from "./axios";

// Extend Axios configuration for authentication handling.
declare module "axios" {
  export interface AxiosRequestConfig {
    _retry?: boolean;
    _csrfRetry?: boolean;
    _skipAuthRefresh?: boolean;
  }
}

interface CsrfResponse {
  success: boolean;
  data: {
    csrfToken: string;
  };
}

interface ApiErrorResponse {
  success?: false;
  message?: string;
  code?: string;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

let csrfToken: string | null = null;
let csrfPromise: Promise<string> | null = null;
let refreshPromise: Promise<void> | null = null;

let sessionExpiredHandler: (() => void) | null = null;

// Allows AuthProvider to respond to expired sessions.
export function setSessionExpiredHandler(handler: (() => void) | null): void {
  sessionExpiredHandler = handler;
}

// Reset the in-memory CSRF token.
export function resetCsrfToken(): void {
  csrfToken = null;
}

// Obtain CSRF token from the backend.
async function getCsrfToken(forceRefresh = false): Promise<string> {
  if (csrfToken && !forceRefresh) {
    return csrfToken;
  }

  if (csrfPromise) {
    return csrfPromise;
  }

  csrfPromise = (async () => {
    const response = await axiosInstance.get<CsrfResponse>("/auth/csrf");

    const token = response.data?.data?.csrfToken;

    if (typeof token !== "string" || !token) {
      throw new ApiError(
        "Unable to obtain a valid CSRF token.",
        response.status,
      );
    }

    csrfToken = token;

    return token;
  })();

  try {
    return await csrfPromise;
  } finally {
    csrfPromise = null;
  }
}

// Convert Axios errors into consistent application errors.
function normalizeApiError(error: unknown): ApiError {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as ApiErrorResponse | undefined;

    return new ApiError(
      data?.message || error.message || "Network request failed.",
      error.response?.status ?? 0,
      data?.code,
    );
  }

  return new ApiError(
    error instanceof Error ? error.message : "An unexpected error occurred.",
    0,
  );
}

// Renew authentication session.
// Multiple expired requests share one refresh operation.
function refreshSession(): Promise<void> {
  if (!refreshPromise) {
    refreshPromise = axiosInstance
      .post("/auth/refresh", undefined, {
        _skipAuthRefresh: true,
      })
      .then(() => undefined)
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
}

// Identify endpoints that must not trigger automatic renewal.
function isExcludedAuthEndpoint(url = ""): boolean {
  return /^\/auth\/(login|register|refresh|logout)(?:\?|$)/.test(url);
}

// Request interceptor.
axiosInstance.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    const method = (config.method || "GET").toUpperCase();

    const requiresCsrf = !["GET", "HEAD", "OPTIONS"].includes(method);

    if (requiresCsrf) {
      const token = await getCsrfToken();

      config.headers.set("X-CSRF-Token", token);
    }

    return config;
  },
);

// Response interceptor.
axiosInstance.interceptors.response.use(
  (response) => response,

  async (error: AxiosError<ApiErrorResponse>) => {
    const originalRequest = error.config;

    if (!originalRequest) {
      return Promise.reject(normalizeApiError(error));
    }

    const status = error.response?.status;

    // Recover from an expired or invalid CSRF token.
    if (
      status === 403 &&
      error.response?.data?.code === "CSRF_INVALID" &&
      !originalRequest._csrfRetry
    ) {
      originalRequest._csrfRetry = true;
      csrfToken = null;

      try {
        const newToken = await getCsrfToken(true);

        originalRequest.headers.set("X-CSRF-Token", newToken);

        return axiosInstance.request(originalRequest);
      } catch (csrfError) {
        return Promise.reject(normalizeApiError(csrfError));
      }
    }

    // Handle expired access tokens.
    if (
      status === 401 &&
      !originalRequest._retry &&
      !originalRequest._skipAuthRefresh &&
      !isExcludedAuthEndpoint(originalRequest.url)
    ) {
      originalRequest._retry = true;

      try {
        await refreshSession();

        return axiosInstance.request(originalRequest);
      } catch {
        resetCsrfToken();

        sessionExpiredHandler?.();

        return Promise.reject(normalizeApiError(error));
      }
    }

    return Promise.reject(normalizeApiError(error));
  },
);

// Export one shared client for every feature.
export const api = axiosInstance;

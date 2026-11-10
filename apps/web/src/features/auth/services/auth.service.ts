import { api } from "../../../lib/api";

import type {
  ApiResponse,
  AuthResponse,
  AuthUser,
  LoginCredentials,
  RegisterCredentials,
} from "../types/auth.types";

export const authService = {
  async register(credentials: RegisterCredentials): Promise<AuthUser> {
    const response = await api.post<ApiResponse<AuthResponse>>(
      "/auth/register",
      credentials,
    );

    return response.data.data.user;
  },

  async login(credentials: LoginCredentials): Promise<AuthUser> {
    const response = await api.post<ApiResponse<AuthResponse>>(
      "/auth/login",
      credentials,
    );

    return response.data.data.user;
  },

  async getCurrentUser(): Promise<AuthUser> {
    const response = await api.get<ApiResponse<AuthResponse>>("/auth/me");

    return response.data.data.user;
  },

  async logout(): Promise<void> {
    await api.post("/auth/logout");
  },
};

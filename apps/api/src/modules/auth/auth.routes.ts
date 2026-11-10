import { Router } from "express";

import {
  getCsrfToken,
  getCurrentUser,
  login,
  logout,
  refresh,
  register,
} from "./controllers/auth.controller.js";

import { requireAuth } from "../../middleware/requireAuth.js";
import { requireCsrf } from "../../middleware/requireCsrf.js";

export const authRouter = Router();

authRouter.get("/csrf", getCsrfToken);

authRouter.post("/register", requireCsrf, register);

authRouter.post("/login", requireCsrf, login);

authRouter.post("/refresh", requireCsrf, refresh);

authRouter.post("/logout", requireCsrf, logout);

authRouter.get("/me", requireAuth, getCurrentUser);

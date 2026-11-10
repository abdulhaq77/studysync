import { Router } from "express";

import { isDatabaseConnected } from "../../config/database.js";

export const healthRouter = Router();

healthRouter.get("/", (_req, res) => {
  const databaseConnected = isDatabaseConnected();

  res.status(databaseConnected ? 200 : 503).json({
    success: databaseConnected,
    data: {
      status: databaseConnected ? "healthy" : "degraded",
      service: "studysync-api",
      database: databaseConnected ? "connected" : "disconnected",
      timestamp: new Date().toISOString(),
    },
  });
});

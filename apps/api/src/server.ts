import { createServer } from "node:http";

import app from "./app.js";
import { env } from "./config/env.js";
import { connectDatabase, disconnectDatabase } from "./config/database.js";
import { createChatSocketServer } from "./modules/chat/chat.socket.js";
import { registerWhiteboardSocketServer } from "./modules/whiteboard/whiteboard.socket.manager.js";
import { registerWhiteboardSocketHandlers } from "./modules/whiteboard/whiteboard.socket.js";

const httpServer = createServer(app);

// Attach Socket.IO to the existing HTTP server.
const io = createChatSocketServer(httpServer);

// Register the same server with Whiteboard.
registerWhiteboardSocketServer(io);

// Register Whiteboard real-time event handlers.
registerWhiteboardSocketHandlers(io);

let isShuttingDown = false;

async function startServer(): Promise<void> {
  await connectDatabase();

  httpServer.listen(env.PORT, () => {
    console.log("--------------------------------");
    console.log("StudySync API started");
    console.log(`Environment: ${env.NODE_ENV}`);
    console.log(`Port: ${env.PORT}`);
    console.log(`Health: http://localhost:${env.PORT}/api/v1/health`);
    console.log("Socket.IO: enabled");
    console.log("--------------------------------");
  });
}

async function shutdown(signal: string): Promise<void> {
  if (isShuttingDown) return;

  isShuttingDown = true;

  console.log(`${signal} received. Shutting down...`);

  // Socket.IO closes its connections and the underlying HTTP server.
  io.close(async (error) => {
    try {
      await disconnectDatabase();

      if (error) {
        console.error("Server shutdown error:", error);
        process.exitCode = 1;
      } else {
        console.log("StudySync API stopped gracefully.");
      }
    } catch (shutdownError) {
      console.error("Shutdown failed:", shutdownError);
      process.exitCode = 1;
    }
  });
}

httpServer.on("error", (error) => {
  console.error("HTTP server error:", error);
  process.exitCode = 1;
});

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});

void startServer().catch((error: unknown) => {
  console.error("StudySync startup failed:", error);
  process.exitCode = 1;
});

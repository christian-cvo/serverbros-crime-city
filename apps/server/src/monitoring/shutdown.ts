// Graceful Shutdown Handler

import { Server as ColyseusServer } from "@colyseus/core";
import { createLogger } from "./logger.js";
import { closeDatabase } from "../database/index.js";

const logger = createLogger("shutdown");

let isShuttingDown = false;

export function shutdown(gameServer: ColyseusServer, signal: string): void {
  if (isShuttingDown) {
    logger.warn("Shutdown already in progress");
    return;
  }

  isShuttingDown = true;
  logger.info(`Received ${signal}, starting graceful shutdown...`);

  const shutdownTimeout = setTimeout(() => {
    logger.error("Shutdown timeout, forcing exit");
    process.exit(1);
  }, 30000); // 30 second timeout

  (async () => {
    try {
      // Colyseus closes both the WebSocket and HTTP transports. Waiting for
      // HTTP first would block on upgraded connections. Retain control of exit.
      await gameServer.gracefullyShutdown(false);

      // Close database
      logger.info("Closing database...");
      closeDatabase();

      clearTimeout(shutdownTimeout);
      logger.info("Graceful shutdown complete");
      process.exit(0);
    } catch (error) {
      clearTimeout(shutdownTimeout);
      logger.error("Error during shutdown", { error });
      process.exit(1);
    }
  })();
}

export function isShutdownInProgress(): boolean {
  return isShuttingDown;
}

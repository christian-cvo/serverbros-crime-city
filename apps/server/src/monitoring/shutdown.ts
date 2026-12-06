// Graceful Shutdown Handler

import { Server as ColyseusServer } from 'colyseus';
import { createServer, Server as HttpServer } from 'http';
import { createLogger } from './logger.js';
import { closeDatabase } from '../database/index.js';

const logger = createLogger('shutdown');

let isShuttingDown = false;

export function shutdown(gameServer: ColyseusServer, httpServer: HttpServer, signal: string): void {
  if (isShuttingDown) {
    logger.warn('Shutdown already in progress');
    return;
  }

  isShuttingDown = true;
  logger.info(`Received ${signal}, starting graceful shutdown...`);

  const shutdownTimeout = setTimeout(() => {
    logger.error('Shutdown timeout, forcing exit');
    process.exit(1);
  }, 30000); // 30 second timeout

  (async () => {
    try {
      // Stop accepting new connections
      logger.info('Closing HTTP server...');
      await new Promise<void>((resolve) => {
        httpServer.close(() => resolve());
      });

      // Stop Colyseus game server
      logger.info('Shutting down game server...');
      await gameServer.gracefullyShutdown();

      // Save all player data
      logger.info('Saving player data...');
      // In real implementation, trigger save in all game rooms

      // Close database
      logger.info('Closing database...');
      closeDatabase();

      clearTimeout(shutdownTimeout);
      logger.info('Graceful shutdown complete');
      process.exit(0);
    } catch (error) {
      clearTimeout(shutdownTimeout);
      logger.error('Error during shutdown', { error });
      process.exit(1);
    }
  })();
}

export function isShutdownInProgress(): boolean {
  return isShuttingDown;
}
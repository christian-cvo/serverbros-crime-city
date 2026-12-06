// Server Entry Point - Express + Colyseus Game Server

import 'dotenv/config';
import express from 'express';
import { createServer } from 'http';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { Server as ColyseusServer, Room } from 'colyseus';
import { monitor } from '@colyseus/monitor';

import { config } from './configuration/index.js';
import { logger } from './monitoring/logger.js';
import { GameRoom } from './rooms/GameRoom.js';
import { LobbyRoom } from './rooms/LobbyRoom.js';
import { setupRoutes } from './administration/routes.js';
import { setupAuthRoutes } from './authentication/routes.js';
import { initializeDatabase, closeDatabase } from './database/index.js';
import { loadContentRegistry } from './content/contentLoader.js';
import { setupAdminCommands } from './administration/consoleCommands.js';
import { shutdown } from './monitoring/shutdown.js';

// ============================================
// Application Setup
// ============================================

const app = express();
const httpServer = createServer(app);

// Trust proxy for correct IP detection behind reverse proxy
if (config.TRUST_PROXY) {
  app.set('trust proxy', true);
}

// Security middleware
app.use(helmet({
  contentSecurityPolicy: config.NODE_ENV === 'production' ? undefined : false,
  crossOriginEmbedderPolicy: false,
}));
app.use(cors({
  origin: config.ALLOWED_ORIGINS.split(',').map(o => o.trim()),
  credentials: true,
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: config.NODE_ENV === 'production' ? 100 : 1000,
  message: { error: 'Too many requests, please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(limiter);

// Body parsing
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Request logging
app.use((req, _res, next) => {
  logger.debug(`${req.method} ${req.path}`, { ip: req.ip });
  next();
});

// Health checks
app.get('/health/live', (_req, res) => {
  res.status(200).json({ status: 'alive', timestamp: Date.now() });
});

app.get('/health/ready', (_req, res) => {
  // Check database connection, game room status, etc.
  res.status(200).json({ status: 'ready', timestamp: Date.now() });
});

// ============================================
// Colyseus Server Setup
// ============================================

const gameServer = new ColyseusServer({
  transport: new WebSocketTransport({
    server: httpServer,
    pingInterval: 5000,
    pingMaxRetries: 3,
  }),
  presence: config.REDIS_URL ? undefined : undefined, // In-memory presence for single server
  driver: config.REDIS_URL ? undefined : undefined,
});

// Register rooms
gameServer.define('lobby', LobbyRoom);
gameServer.define('game', GameRoom);

// Monitor panel (protected in production)
if (config.NODE_ENV !== 'production' || config.ADMIN_MONITOR_ENABLED) {
  app.use('/colyseus', monitor(gameServer));
}

// ============================================
// API Routes
// ============================================

setupAuthRoutes(app);
setupRoutes(app);

// Static files for client build (in production)
if (config.NODE_ENV === 'production') {
  app.use(express.static(config.CLIENT_BUILD_PATH));
  app.get('*', (_req, res) => {
    res.sendFile('index.html', { root: config.CLIENT_BUILD_PATH });
  });
}

// ============================================
// Error Handling
// ============================================

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  logger.error('Unhandled error', { error: err.message, stack: err.stack });
  res.status(500).json({ error: 'Internal server error' });
});

// ============================================
// Startup
// ============================================

async function start() {
  try {
    logger.info(`Starting ${config.SERVER_NAME} v${config.GAME_VERSION}`);

    // Initialize database
    await initializeDatabase();
    logger.info('Database initialized');

    // Load content registry
    await loadContentRegistry();
    logger.info('Content registry loaded');

    // Setup admin console commands
    setupAdminCommands(gameServer);
    logger.info('Admin commands registered');

    // Start Colyseus
    await gameServer.listen(config.SERVER_PORT);
    logger.info(`Game server listening on port ${config.SERVER_PORT}`);

    // Start HTTP server
    httpServer.listen(config.SERVER_PORT, config.SERVER_HOST, () => {
      logger.info(`HTTP server listening on ${config.SERVER_HOST}:${config.SERVER_PORT}`);
      logger.info(`Public URL: ${config.PUBLIC_URL}`);
      logger.info(`Max players: ${config.MAX_PLAYERS}`);
      logger.info(`Tick rate: ${config.TICK_RATE} Hz`);
      logger.info(`Patch rate: ${config.PATCH_RATE} Hz`);
    });

    // Graceful shutdown
    process.on('SIGTERM', () => shutdown(gameServer, httpServer, 'SIGTERM'));
    process.on('SIGINT', () => shutdown(gameServer, httpServer, 'SIGINT'));

  } catch (error) {
    logger.error('Failed to start server', { error });
    process.exit(1);
  }
}

start();
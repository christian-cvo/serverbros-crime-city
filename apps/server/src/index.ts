// Server Entry Point - Express + Colyseus Game Server

import 'dotenv/config';
import express from 'express';
import { createServer } from 'http';
import { isIP } from 'node:net';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { Server as ColyseusServer, Room } from 'colyseus';
import { monitor } from '@colyseus/monitor';

import { config } from './configuration/index.js';
import { logger } from './monitoring/logger.js';
import { statsPayload } from './stats.js';
import { GameRoom, liveGames } from './rooms/GameRoom.js';
import { LobbyRoom } from './rooms/LobbyRoom.js';
import { setupRoutes } from './administration/routes.js';
import { setupAuthRoutes } from './authentication/routes.js';
import { initializeDatabase, closeDatabase } from './database/index.js';

import { setupAdminCommands } from './administration/consoleCommands.js';
import { shutdown } from './monitoring/shutdown.js';

// ============================================
// Application Setup
// ============================================

const app = express();
const httpServer = createServer(app);

// Trust proxy for correct IP detection behind reverse proxy
if (config.TRUST_PROXY) {
  // Wings publishes the host's address as SERVER_IP. Nginx runs there;
  // connections arriving directly at the allocation must not be trusted.
  const host = process.env.SERVER_IP;
  app.set('trust proxy', host && isIP(host) ? ['loopback', host] : ['loopback']);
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

// Rate limiting - skip WebSocket upgrades
const limiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: config.NODE_ENV === 'production' ? 100 : 1000,
  message: { error: 'Too many requests, please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.headers.upgrade === 'websocket',
});
// only the API is rate limited: the client pulls ~120 sprite files on a cold
// cache and a global limiter answered 429 to everything after the first 100,
// which left players on a black canvas
app.use('/api', limiter);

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

// Public server stats for the menu status bar
app.get('/api/v1/stats', (_req, res) => {
  res.status(200).json(statsPayload());
});

// Live room inspection: how many clients sit in which room instance and which
// characters the room believes it is simulating.
app.get('/api/v1/rooms', (_req, res) => {
  const source = liveGames as unknown as Map<string, { roomId: string; sessions: Set<string>; players: Set<string> }>;
  const rooms = Array.from(source.values()).map((r) => ({
    roomId: r.roomId,
    sessions: Array.from(r.sessions),
    players: Array.from(r.players),
  }));
  res.status(200).json({ count: rooms.length, rooms });
});

// TEST ROUTE
app.get('/test', (_req, res) => {
  res.status(200).json({ status: 'test ok', timestamp: Date.now() });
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
  // @ts-ignore - monitor types are incompatible with current Colyseus version
  const monitorApp = monitor(gameServer as any);
  app.use('/colyseus', monitorApp);
}

// ============================================
// API Routes
// ============================================

setupAuthRoutes(app);
setupRoutes(app);

// Static files for client build (in production) - serve public folder
// Always serve static files regardless of NODE_ENV
const clientBuildPath = config.CLIENT_BUILD_PATH || '/app/apps/server/public';
const fs = require('fs');
const path = require('path');
const resolvedPath = path.resolve(clientBuildPath);
const finalPath = fs.existsSync(resolvedPath) ? resolvedPath : '/app/apps/server/public';

console.log(`[Static] Serving client from: ${finalPath}`);
console.log(`[Static] Exists: ${fs.existsSync(finalPath)}`);
console.log(`[Static] Contents: ${fs.readdirSync(finalPath).join(', ')}`);

app.use((req, res, next) => {
  console.log(`[Static] ${req.method} ${req.path}`);
  next();
});

app.use(express.static(finalPath, { index: false }));

app.get('*', (_req, res) => {
  res.sendFile('index.html', { root: finalPath });
});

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

    // GameRoom uses the shared Burgerblock arena, not the legacy city registry.

    // Setup admin console commands
    setupAdminCommands(gameServer);
    logger.info('Admin commands registered');

    // Start Colyseus (this also starts the HTTP server)
    await gameServer.listen(config.SERVER_PORT);
    logger.info(`Game server listening on port ${config.SERVER_PORT}`);
    logger.info(`Public URL: ${config.PUBLIC_URL}`);
    logger.info(`Max players: ${config.MAX_PLAYERS}`);
    logger.info(`Tick rate: ${config.TICK_RATE} Hz`);
    logger.info(`Patch rate: ${config.PATCH_RATE} Hz`);

    // Graceful shutdown
    process.on('SIGTERM', () => shutdown(gameServer, httpServer, 'SIGTERM'));
    process.on('SIGINT', () => shutdown(gameServer, httpServer, 'SIGINT'));

  } catch (error) {
    logger.error('Failed to start server', { error });
    process.exit(1);
  }
}

start();
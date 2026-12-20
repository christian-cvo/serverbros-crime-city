// Administration HTTP Routes

import { Request, Response, Router, Express, NextFunction } from "express";
import { config } from "../configuration/index.js";
import { verifySessionToken } from "../authentication/session.js";
import { getDatabase, schema } from "../database/index.js";
import { createLogger } from "../monitoring/logger.js";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";

const logger = createLogger("admin-routes");
const router = Router();

// A development fallback signing key is not an administrative credential.
export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const token = req.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  const session =
    config.SERVER_PASSWORD && token ? verifySessionToken(token) : null;
  if (!session) {
    res.status(401).json({ error: "Admin session required" });
    return;
  }
  const { users } = schema;
  const user = getDatabase()
    .select({ role: users.role, banned: users.isBanned })
    .from(users)
    .where(sql`${users.id} = ${session.userId}`)
    .get();
  if (!user || user.banned || user.role !== "admin") {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  res.locals.adminId = session.userId;
  next();
}

router.use(requireAdmin);

// Get server status
router.get("/status", async (req: Request, res: Response) => {
  try {
    const db = getDatabase();

    const playerCount = db
      .select({ count: sql`count(*)` })
      .from(schema.characters)
      .get();
    const vehicleCount = db
      .select({ count: sql`count(*)` })
      .from(schema.vehicles)
      .get();
    const gangCount = db
      .select({ count: sql`count(*)` })
      .from(schema.gangs)
      .get();

    res.json({
      status: "running",
      players: playerCount?.count || 0,
      vehicles: vehicleCount?.count || 0,
      gangs: gangCount?.count || 0,
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      timestamp: Date.now(),
    });
  } catch (error) {
    logger.error("Status error", { error });
    res.status(500).json({ error: "Failed to get status" });
  }
});

// Player management
router.get("/players", async (req: Request, res: Response) => {
  try {
    const db = getDatabase();
    const players = db
      .select({
        id: schema.characters.id,
        name: schema.characters.name,
        userId: schema.characters.userId,
        health: schema.characters.health,
        cash: schema.characters.cash,
        bank: schema.characters.bank,
        wantedLevel: schema.characters.wantedLevel,
        gangId: schema.characters.gangId,
        positionX: schema.characters.positionX,
        positionY: schema.characters.positionY,
        lastPlayedAt: schema.characters.lastPlayedAt,
      })
      .from(schema.characters)
      .all();

    res.json({ players });
  } catch (error) {
    logger.error("Players list error", { error });
    res.status(500).json({ error: "Failed to get players" });
  }
});

router.post("/players/:id/kick", async (req: Request, res: Response) => {
  try {
    // In real implementation, find player in game room and kick
    res.json({ success: true, message: "Player kicked" });
  } catch (error) {
    logger.error("Kick error", { error });
    res.status(500).json({ error: "Failed to kick player" });
  }
});

router.post("/players/:id/ban", async (req: Request, res: Response) => {
  try {
    const { reason, duration } = req.body;
    const { id } = req.params;

    const db = getDatabase();
    const character = db
      .select()
      .from(schema.characters)
      .where(sql`${schema.characters.id} = ${id}`)
      .get();
    if (!character) {
      return res.status(404).json({ error: "Character not found" });
    }

    const user = db
      .select()
      .from(schema.users)
      .where(sql`${schema.users.id} = ${character.userId}`)
      .get();
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    const expiresAt = duration ? new Date(Date.now() + duration * 1000) : null;
    db.update(schema.users)
      .set({
        isBanned: true,
        banReason: reason,
        banExpiresAt: expiresAt,
      })
      .where(sql`${schema.users.id} = ${user.id}`)
      .run();

    // Log admin action
    db.insert(schema.adminLogs)
      .values({
        id: randomUUID(),
        adminId: res.locals.adminId,
        action: "ban",
        targetId: user.id,
        targetType: "user",
        reason,
        details: { duration },
        createdAt: new Date(),
      })
      .run();

    res.json({ success: true, message: "Player banned" });
  } catch (error) {
    logger.error("Ban error", { error });
    res.status(500).json({ error: "Failed to ban player" });
  }
});

// Save world
router.post("/save", async (req: Request, res: Response) => {
  try {
    // In real implementation, trigger save in game room
    res.json({ success: true, message: "World saved" });
  } catch (error) {
    logger.error("Save error", { error });
    res.status(500).json({ error: "Failed to save world" });
  }
});

// Backup
router.post("/backup", async (req: Request, res: Response) => {
  try {
    const { backupDatabase } = await import("../database/index.js");
    const backupPath = `./backups/backup-${Date.now()}.db`;
    await backupDatabase(backupPath);
    res.json({ success: true, path: backupPath });
  } catch (error) {
    logger.error("Backup error", { error });
    res.status(500).json({ error: "Failed to create backup" });
  }
});

// Metrics
router.get("/metrics", async (req: Request, res: Response) => {
  try {
    res.json({
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      cpu: process.cpuUsage(),
      eventLoopLag: 0,
      timestamp: Date.now(),
    });
  } catch (error) {
    logger.error("Metrics error", { error });
    res.status(500).json({ error: "Failed to get metrics" });
  }
});

export function setupRoutes(app: Express) {
  app.use("/api/v1/admin", router);
  app.use("/admin", router); // Also mount at /admin for web panel
}

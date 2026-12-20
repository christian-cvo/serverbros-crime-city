// Authentication HTTP Routes

import { Request, Response, Router, Application } from "express";
import { getDatabase, schema } from "../database/index.js";
import { hashPassword, verifyPassword, needsRehash } from "./password.js";
import { generateSessionToken, verifySessionToken } from "./session.js";
import { randomUUID } from "node:crypto";
import { createLogger } from "../monitoring/logger.js";
import { sql } from "drizzle-orm";

const logger = createLogger("auth-routes");
const router = Router();

// Register
router.post("/register", async (req: Request, res: Response) => {
  try {
    const { username, password, email } = req.body;

    if (!username || !password) {
      return res
        .status(400)
        .json({ success: false, error: "Username and password required" });
    }

    if (username.length < 3 || username.length > 32) {
      return res
        .status(400)
        .json({ success: false, error: "Username must be 3-32 characters" });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        error: "Password must be at least 8 characters",
      });
    }

    if (!/^[a-zA-Z0-9_-]+$/.test(username)) {
      return res
        .status(400)
        .json({ success: false, error: "Invalid username format" });
    }

    const db = getDatabase();

    // Check existing
    const existing = db
      .select()
      .from(schema.users)
      .where(sql`${schema.users.username} = ${username}`)
      .get();
    if (existing) {
      return res
        .status(409)
        .json({ success: false, error: "Username already taken" });
    }

    if (email) {
      const existingEmail = db
        .select()
        .from(schema.users)
        .where(sql`${schema.users.email} = ${email}`)
        .get();
      if (existingEmail) {
        return res
          .status(409)
          .json({ success: false, error: "Email already registered" });
      }
    }

    // Create user
    const userId = randomUUID();
    const passwordHash = await hashPassword(password);

    db.insert(schema.users)
      .values({
        id: userId,
        username,
        email: email || null,
        passwordHash,
        role: "player",
      })
      .run();

    const sessionToken = generateSessionToken(userId);

    logger.info("User registered via HTTP", { userId, username });

    res.json({ success: true, playerId: userId, sessionToken });
  } catch (error) {
    logger.error("Registration error", { error });
    res.status(500).json({ success: false, error: "Registration failed" });
  }
});

// Login
router.post("/login", async (req: Request, res: Response) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res
        .status(400)
        .json({ success: false, error: "Username and password required" });
    }

    const db = getDatabase();
    const user = db
      .select()
      .from(schema.users)
      .where(sql`${schema.users.username} = ${username}`)
      .get();

    if (!user) {
      return res
        .status(401)
        .json({ success: false, error: "Invalid credentials" });
    }

    if (user.isBanned) {
      return res.status(403).json({ success: false, error: "Account banned" });
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      return res
        .status(401)
        .json({ success: false, error: "Invalid credentials" });
    }

    // Rehash if needed
    if (await needsRehash(user.passwordHash)) {
      const newHash = await hashPassword(password);
      db.update(schema.users)
        .set({ passwordHash: newHash })
        .where(sql`${schema.users.id} = ${user.id}`)
        .run();
    }

    // Update last login
    db.update(schema.users)
      .set({ lastLoginAt: new Date(), lastIp: req.ip })
      .where(sql`${schema.users.id} = ${user.id}`)
      .run();

    const sessionToken = generateSessionToken(user.id);

    // Get characters
    const characters = db
      .select()
      .from(schema.characters)
      .where(sql`${schema.characters.userId} = ${user.id}`)
      .all();

    res.json({
      success: true,
      playerId: user.id,
      sessionToken,
      characters: characters.map((c) => ({
        id: c.id,
        name: c.name,
        appearance: {
          skinId: c.skinId,
          hairId: c.hairId,
          clothingId: c.clothingId,
        },
        cash: c.cash,
        bank: c.bank,
        gangId: c.gangId,
        lastPlayed: c.lastPlayedAt,
      })),
    });
  } catch (error) {
    logger.error("Login error", { error });
    res.status(500).json({ success: false, error: "Login failed" });
  }
});

// Verify session
router.post("/verify", async (req: Request, res: Response) => {
  try {
    const { sessionToken } = req.body;

    if (!sessionToken) {
      return res.status(400).json({ valid: false });
    }

    const payload = verifySessionToken(sessionToken);
    if (!payload) {
      return res.json({ valid: false });
    }

    const db = getDatabase();
    const user = db
      .select()
      .from(schema.users)
      .where(sql`${schema.users.id} = ${payload.userId}`)
      .get();

    if (!user || user.isBanned) {
      return res.json({ valid: false });
    }

    res.json({ valid: true, userId: payload.userId });
  } catch (error) {
    logger.error("Session verify error", { error });
    res.json({ valid: false });
  }
});

// Logout
router.post("/logout", async (req: Request, res: Response) => {
  // In stateless JWT, logout is client-side
  // For session-based, would invalidate server-side session
  res.json({ success: true });
});

export function setupAuthRoutes(app: Application) {
  app.use("/api/v1/auth", router);
}

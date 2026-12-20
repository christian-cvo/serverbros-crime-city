// Database - SQLite with Drizzle ORM

import { drizzle, BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import Database from "better-sqlite3";
import * as schema from "./schema.js";
import { config } from "../configuration/index.js";
import { createLogger } from "../monitoring/logger.js";
import * as fs from "fs";
import { dirname } from "node:path";

const logger = createLogger("database");

let dbInstance: BetterSQLite3Database<typeof schema> | null = null;
let sqliteInstance: Database.Database | null = null;

export function initializeDatabase(): BetterSQLite3Database<typeof schema> {
  if (dbInstance) return dbInstance;

  const dbPath = config.DATABASE_PATH;
  logger.info(`Opening database at ${dbPath}`);

  // Ensure directory exists
  const dir = dbPath.substring(0, dbPath.lastIndexOf("/"));
  if (dir && !fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  sqliteInstance = new Database(dbPath);

  // Enable WAL mode for better concurrency
  sqliteInstance.pragma("journal_mode = WAL");
  sqliteInstance.pragma("synchronous = NORMAL");
  sqliteInstance.pragma("cache_size = -32768"); // 32MB cache
  sqliteInstance.pragma("temp_store = MEMORY");
  sqliteInstance.pragma("mmap_size = 268435456"); // 256MB mmap

  // Enable foreign keys
  sqliteInstance.pragma("foreign_keys = ON");

  dbInstance = drizzle(sqliteInstance, { schema });

  // Create tables if they don't exist
  createTables();

  logger.info("Database initialized with WAL mode");
  return dbInstance;
}

function createTables() {
  if (!sqliteInstance) return;

  // Create all tables from schema
  const tables = [
    `CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      email TEXT UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'player' CHECK (role IN ('player', 'moderator', 'admin')),
      is_banned INTEGER NOT NULL DEFAULT 0 CHECK (is_banned IN (0, 1)),
      ban_reason TEXT,
      ban_expires_at INTEGER,
      is_muted INTEGER NOT NULL DEFAULT 0 CHECK (is_muted IN (0, 1)),
      mute_expires_at INTEGER,
      last_login_at INTEGER,
      last_ip TEXT,
      created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now')),
      updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
    )`,
    `CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token TEXT NOT NULL UNIQUE,
      ip TEXT,
      user_agent TEXT,
      expires_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
    )`,
    `CREATE TABLE IF NOT EXISTS characters (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      skin_id TEXT NOT NULL DEFAULT 'default',
      hair_id TEXT,
      clothing_id TEXT,
      health INTEGER NOT NULL DEFAULT 100,
      armor INTEGER NOT NULL DEFAULT 0,
      stamina INTEGER NOT NULL DEFAULT 100,
      cash INTEGER NOT NULL DEFAULT 5000,
      bank INTEGER NOT NULL DEFAULT 0,
      experience INTEGER NOT NULL DEFAULT 0,
      level INTEGER NOT NULL DEFAULT 1,
      gang_id TEXT REFERENCES gangs(id) ON DELETE SET NULL,
      gang_rank INTEGER NOT NULL DEFAULT 0,
      wanted_level INTEGER NOT NULL DEFAULT 0,
      position_x REAL NOT NULL DEFAULT 1024,
      position_y REAL NOT NULL DEFAULT 1024,
      rotation REAL NOT NULL DEFAULT 0,
      play_time INTEGER NOT NULL DEFAULT 0,
      last_played_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now')),
      created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now')),
      updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
    )`,
    `CREATE TABLE IF NOT EXISTS gangs (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      tag TEXT NOT NULL UNIQUE CHECK (length(tag) <= 6),
      description TEXT,
      color TEXT NOT NULL,
      secondary_color TEXT NOT NULL,
      leader_id TEXT NOT NULL,
      motd TEXT,
      bank INTEGER NOT NULL DEFAULT 0,
      reputation TEXT NOT NULL DEFAULT '{}',
      created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now')),
      updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
    )`,
    `CREATE TABLE IF NOT EXISTS gang_members (
      id TEXT PRIMARY KEY,
      gang_id TEXT NOT NULL REFERENCES gangs(id) ON DELETE CASCADE,
      character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
      rank INTEGER NOT NULL DEFAULT 0,
      joined_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now')),
      reputation INTEGER NOT NULL DEFAULT 0
    )`,
    `CREATE TABLE IF NOT EXISTS gang_territories (
      id TEXT PRIMARY KEY,
      gang_id TEXT NOT NULL REFERENCES gangs(id) ON DELETE CASCADE,
      name TEXT,
      polygon TEXT NOT NULL,
      strength REAL NOT NULL DEFAULT 0.5,
      captured_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now')),
      updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
    )`,
    `CREATE TABLE IF NOT EXISTS vehicles (
      id TEXT PRIMARY KEY,
      vehicle_type_id TEXT NOT NULL,
      owner_id TEXT REFERENCES characters(id) ON DELETE SET NULL,
      garage_id TEXT,
      health INTEGER NOT NULL DEFAULT 1000,
      fuel REAL NOT NULL DEFAULT 100,
      position_x REAL,
      position_y REAL,
      rotation REAL,
      color_variant TEXT,
      modifications TEXT DEFAULT '{}',
      is_impounded INTEGER NOT NULL DEFAULT 0 CHECK (is_impounded IN (0, 1)),
      impounded_at INTEGER,
      created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now')),
      updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
    )`,
    `CREATE TABLE IF NOT EXISTS garages (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      position_x REAL NOT NULL,
      position_y REAL NOT NULL,
      capacity INTEGER NOT NULL DEFAULT 4,
      price INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
    )`,
    `CREATE TABLE IF NOT EXISTS inventories (
      id TEXT PRIMARY KEY,
      character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
      capacity INTEGER NOT NULL DEFAULT 50,
      max_weight REAL NOT NULL DEFAULT 100
    )`,
    `CREATE TABLE IF NOT EXISTS inventory_items (
      id TEXT PRIMARY KEY,
      inventory_id TEXT NOT NULL REFERENCES inventories(id) ON DELETE CASCADE,
      item_type_id TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      slot INTEGER NOT NULL DEFAULT 0,
      metadata TEXT DEFAULT '{}',
      created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now')),
      updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
    )`,
    `CREATE TABLE IF NOT EXISTS character_missions (
      id TEXT PRIMARY KEY,
      character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
      mission_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'active', 'completed', 'failed', 'abandoned')),
      current_objective INTEGER NOT NULL DEFAULT 0,
      objectives_progress TEXT NOT NULL DEFAULT '[]',
      started_at INTEGER,
      completed_at INTEGER,
      expires_at INTEGER,
      cooldown_until INTEGER
    )`,
    `CREATE TABLE IF NOT EXISTS character_stats (
      character_id TEXT PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
      kills INTEGER NOT NULL DEFAULT 0,
      deaths INTEGER NOT NULL DEFAULT 0,
      vehicles_stolen INTEGER NOT NULL DEFAULT 0,
      vehicles_destroyed INTEGER NOT NULL DEFAULT 0,
      distance_traveled REAL NOT NULL DEFAULT 0,
      money_earned INTEGER NOT NULL DEFAULT 0,
      money_spent INTEGER NOT NULL DEFAULT 0,
      missions_completed INTEGER NOT NULL DEFAULT 0,
      missions_failed INTEGER NOT NULL DEFAULT 0,
      play_time INTEGER NOT NULL DEFAULT 0,
      longest_wanted_survival INTEGER NOT NULL DEFAULT 0,
      highest_wanted_level INTEGER NOT NULL DEFAULT 0
    )`,
    `CREATE TABLE IF NOT EXISTS admin_logs (
      id TEXT PRIMARY KEY,
      admin_id TEXT REFERENCES characters(id) ON DELETE SET NULL,
      action TEXT NOT NULL,
      target_id TEXT,
      target_type TEXT,
      reason TEXT,
      details TEXT,
      created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
    )`,
    `CREATE TABLE IF NOT EXISTS chat_logs (
      id TEXT PRIMARY KEY,
      character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
      channel TEXT NOT NULL CHECK (channel IN ('global', 'local', 'gang', 'whisper', 'system', 'admin')),
      message TEXT NOT NULL,
      target_id TEXT,
      created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
    )`,
    `CREATE TABLE IF NOT EXISTS kill_logs (
      id TEXT PRIMARY KEY,
      killer_id TEXT REFERENCES characters(id) ON DELETE SET NULL,
      victim_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
      weapon_id TEXT,
      position_x REAL,
      position_y REAL,
      is_player_kill INTEGER NOT NULL DEFAULT 1 CHECK (is_player_kill IN (0, 1)),
      created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
    )`,
    `CREATE TABLE IF NOT EXISTS transaction_logs (
      id TEXT PRIMARY KEY,
      from_character_id TEXT REFERENCES characters(id) ON DELETE SET NULL,
      to_character_id TEXT REFERENCES characters(id) ON DELETE SET NULL,
      type TEXT NOT NULL CHECK (type IN ('mission_reward', 'shop_purchase', 'shop_sale', 'player_transfer', 'vehicle_purchase', 'vehicle_sale', 'garage_purchase', 'property_purchase', 'fine', 'bounty', 'gang_deposit', 'gang_withdrawal')),
      amount INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'cash' CHECK (currency IN ('cash', 'bank')),
      description TEXT,
      created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
    )`,
    `CREATE TABLE IF NOT EXISTS server_state (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
    )`,
  ];

  for (const sql of tables) {
    try {
      sqliteInstance.exec(sql);
    } catch (e) {
      logger.warn("Table creation warning", {
        error: e instanceof Error ? e.message : String(e),
      });
    }
  }

  // Create indexes
  const indexes = [
    "CREATE INDEX IF NOT EXISTS users_username_idx ON users(username)",
    "CREATE INDEX IF NOT EXISTS users_email_idx ON users(email)",
    "CREATE INDEX IF NOT EXISTS users_role_idx ON users(role)",
    "CREATE INDEX IF NOT EXISTS sessions_user_id_idx ON sessions(user_id)",
    "CREATE INDEX IF NOT EXISTS sessions_token_idx ON sessions(token)",
    "CREATE INDEX IF NOT EXISTS sessions_expires_at_idx ON sessions(expires_at)",
    "CREATE INDEX IF NOT EXISTS characters_user_id_idx ON characters(user_id)",
    "CREATE INDEX IF NOT EXISTS characters_name_idx ON characters(name)",
    "CREATE INDEX IF NOT EXISTS characters_gang_id_idx ON characters(gang_id)",
    "CREATE INDEX IF NOT EXISTS gangs_name_idx ON gangs(name)",
    "CREATE INDEX IF NOT EXISTS gangs_tag_idx ON gangs(tag)",
    "CREATE INDEX IF NOT EXISTS gangs_leader_id_idx ON gangs(leader_id)",
    "CREATE INDEX IF NOT EXISTS gang_members_gang_id_idx ON gang_members(gang_id)",
    "CREATE INDEX IF NOT EXISTS gang_members_character_id_idx ON gang_members(character_id)",
    "CREATE INDEX IF NOT EXISTS gang_territories_gang_id_idx ON gang_territories(gang_id)",
    "CREATE INDEX IF NOT EXISTS vehicles_owner_id_idx ON vehicles(owner_id)",
    "CREATE INDEX IF NOT EXISTS vehicles_garage_id_idx ON vehicles(garage_id)",
    "CREATE INDEX IF NOT EXISTS vehicles_type_id_idx ON vehicles(vehicle_type_id)",
    "CREATE INDEX IF NOT EXISTS garages_owner_id_idx ON garages(owner_id)",
    "CREATE INDEX IF NOT EXISTS inventories_character_id_idx ON inventories(character_id)",
    "CREATE INDEX IF NOT EXISTS inventory_items_inventory_id_idx ON inventory_items(inventory_id)",
    "CREATE INDEX IF NOT EXISTS character_missions_character_id_idx ON character_missions(character_id)",
    "CREATE INDEX IF NOT EXISTS character_missions_mission_id_idx ON character_missions(mission_id)",
    "CREATE INDEX IF NOT EXISTS character_missions_status_idx ON character_missions(status)",
    "CREATE INDEX IF NOT EXISTS admin_logs_admin_id_idx ON admin_logs(admin_id)",
    "CREATE INDEX IF NOT EXISTS admin_logs_created_at_idx ON admin_logs(created_at)",
    "CREATE INDEX IF NOT EXISTS chat_logs_character_id_idx ON chat_logs(character_id)",
    "CREATE INDEX IF NOT EXISTS chat_logs_channel_idx ON chat_logs(channel)",
    "CREATE INDEX IF NOT EXISTS chat_logs_created_at_idx ON chat_logs(created_at)",
    "CREATE INDEX IF NOT EXISTS kill_logs_killer_id_idx ON kill_logs(killer_id)",
    "CREATE INDEX IF NOT EXISTS kill_logs_victim_id_idx ON kill_logs(victim_id)",
    "CREATE INDEX IF NOT EXISTS kill_logs_created_at_idx ON kill_logs(created_at)",
    "CREATE INDEX IF NOT EXISTS transaction_logs_from_character_id_idx ON transaction_logs(from_character_id)",
    "CREATE INDEX IF NOT EXISTS transaction_logs_to_character_id_idx ON transaction_logs(to_character_id)",
    "CREATE INDEX IF NOT EXISTS transaction_logs_type_idx ON transaction_logs(type)",
    "CREATE INDEX IF NOT EXISTS transaction_logs_created_at_idx ON transaction_logs(created_at)",
  ];

  for (const sql of indexes) {
    try {
      sqliteInstance.exec(sql);
    } catch (e) {
      logger.warn("Index creation warning", {
        error: e instanceof Error ? e.message : String(e),
      });
    }
  }
}

export function getDatabase(): BetterSQLite3Database<typeof schema> {
  if (!dbInstance) {
    throw new Error(
      "Database not initialized. Call initializeDatabase() first.",
    );
  }
  return dbInstance;
}

export function closeDatabase(): void {
  if (sqliteInstance) {
    logger.info("Closing database");
    sqliteInstance.close();
    sqliteInstance = null;
    dbInstance = null;
  }
}

// Transaction helper
export async function withTransaction<T>(
  fn: (tx: BetterSQLite3Database<typeof schema>) => Promise<T>,
): Promise<T> {
  const db = getDatabase();
  return db.transaction(fn);
}

// Backup helper
export async function backupDatabase(backupPath: string): Promise<void> {
  if (!sqliteInstance) throw new Error("Database not initialized");

  await fs.promises.mkdir(dirname(backupPath), { recursive: true });
  await sqliteInstance.backup(backupPath);
  logger.info(`Database backed up to ${backupPath}`);
}

// Integrity check
export function checkIntegrity(): boolean {
  if (!sqliteInstance) throw new Error("Database not initialized");

  const result = sqliteInstance.prepare("PRAGMA integrity_check").get() as {
    integrity_check: string;
  };
  const isOk = result.integrity_check === "ok";
  logger.info(`Database integrity check: ${isOk ? "OK" : "FAILED"}`, {
    result: result.integrity_check,
  });
  return isOk;
}

export { schema };

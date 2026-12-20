// Database Schema - Drizzle ORM

import {
  integer,
  sqliteTable,
  text,
  real,
  index,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

// ============================================
// Users & Authentication
// ============================================

export const users = sqliteTable(
  "users",
  {
    id: text("id").primaryKey(), // UUID
    username: text("username").notNull().unique(),
    email: text("email").unique(),
    passwordHash: text("password_hash").notNull(),
    role: text("role", { enum: ["player", "moderator", "admin"] })
      .notNull()
      .default("player"),
    isBanned: integer("is_banned", { mode: "boolean" })
      .notNull()
      .default(false),
    banReason: text("ban_reason"),
    banExpiresAt: integer("ban_expires_at", { mode: "timestamp" }),
    isMuted: integer("is_muted", { mode: "boolean" }).notNull().default(false),
    muteExpiresAt: integer("mute_expires_at", { mode: "timestamp" }),
    lastLoginAt: integer("last_login_at", { mode: "timestamp" }),
    lastIp: text("last_ip"),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(strftime('%s', 'now'))`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(strftime('%s', 'now'))`),
  },
  (table) => ({
    usernameIdx: uniqueIndex("users_username_idx").on(table.username),
    emailIdx: index("users_email_idx").on(table.email),
    roleIdx: index("users_role_idx").on(table.role),
  }),
);

export const sessions = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey(), // UUID
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    token: text("token").notNull().unique(),
    ip: text("ip"),
    userAgent: text("user_agent"),
    expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(strftime('%s', 'now'))`),
  },
  (table) => ({
    userIdIdx: index("sessions_user_id_idx").on(table.userId),
    tokenIdx: uniqueIndex("sessions_token_idx").on(table.token),
    expiresAtIdx: index("sessions_expires_at_idx").on(table.expiresAt),
  }),
);

// ============================================
// Characters
// ============================================

export const characters = sqliteTable(
  "characters",
  {
    id: text("id").primaryKey(), // UUID (same as userId for first char)
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    skinId: text("skin_id").notNull().default("default"),
    hairId: text("hair_id"),
    clothingId: text("clothing_id"),
    health: integer("health").notNull().default(100),
    armor: integer("armor").notNull().default(0),
    stamina: integer("stamina").notNull().default(100),
    cash: integer("cash").notNull().default(5000),
    bank: integer("bank").notNull().default(0),
    experience: integer("experience").notNull().default(0),
    level: integer("level").notNull().default(1),
    gangId: text("gang_id"),
    gangRank: integer("gang_rank").notNull().default(0),
    wantedLevel: integer("wanted_level").notNull().default(0),
    positionX: real("position_x").notNull().default(1024),
    positionY: real("position_y").notNull().default(1024),
    rotation: real("rotation").notNull().default(0),
    playTime: integer("play_time").notNull().default(0), // seconds
    lastPlayedAt: integer("last_played_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(strftime('%s', 'now'))`),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(strftime('%s', 'now'))`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(strftime('%s', 'now'))`),
  },
  (table) => ({
    userIdIdx: index("characters_user_id_idx").on(table.userId),
    nameIdx: uniqueIndex("characters_name_idx").on(table.name),
    gangIdIdx: index("characters_gang_id_idx").on(table.gangId),
  }),
);

// ============================================
// Gangs
// ============================================

export const gangs = sqliteTable(
  "gangs",
  {
    id: text("id").primaryKey(), // UUID
    name: text("name").notNull().unique(),
    tag: text("tag", { length: 6 }).notNull().unique(),
    description: text("description"),
    color: text("color").notNull(),
    secondaryColor: text("secondary_color").notNull(),
    leaderId: text("leader_id").notNull(),
    motd: text("motd"),
    bank: integer("bank").notNull().default(0),
    reputation: text("reputation", { mode: "json" }).notNull().default("{}"), // Record<string, number>
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(strftime('%s', 'now'))`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(strftime('%s', 'now'))`),
  },
  (table) => ({
    nameIdx: uniqueIndex("gangs_name_idx").on(table.name),
    tagIdx: uniqueIndex("gangs_tag_idx").on(table.tag),
    leaderIdIdx: index("gangs_leader_id_idx").on(table.leaderId),
  }),
);

export const gangMembers = sqliteTable(
  "gang_members",
  {
    id: text("id").primaryKey(),
    gangId: text("gang_id")
      .notNull()
      .references(() => gangs.id, { onDelete: "cascade" }),
    characterId: text("character_id")
      .notNull()
      .references(() => characters.id, { onDelete: "cascade" }),
    rank: integer("rank").notNull().default(0),
    joinedAt: integer("joined_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(strftime('%s', 'now'))`),
    reputation: integer("reputation").notNull().default(0),
  },
  (table) => ({
    gangIdIdx: index("gang_members_gang_id_idx").on(table.gangId),
    characterIdIdx: uniqueIndex("gang_members_character_id_idx").on(
      table.characterId,
    ),
    gangCharacterIdx: uniqueIndex("gang_members_gang_character_idx").on(
      table.gangId,
      table.characterId,
    ),
  }),
);

export const gangTerritories = sqliteTable(
  "gang_territories",
  {
    id: text("id").primaryKey(),
    gangId: text("gang_id")
      .notNull()
      .references(() => gangs.id, { onDelete: "cascade" }),
    name: text("name"),
    polygon: text("polygon", { mode: "json" }).notNull(), // Array of {x, y}
    strength: real("strength").notNull().default(0.5),
    capturedAt: integer("captured_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(strftime('%s', 'now'))`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(strftime('%s', 'now'))`),
  },
  (table) => ({
    gangIdIdx: index("gang_territories_gang_id_idx").on(table.gangId),
  }),
);

// ============================================
// Vehicles
// ============================================

export const vehicles = sqliteTable(
  "vehicles",
  {
    id: text("id").primaryKey(), // UUID
    vehicleTypeId: text("vehicle_type_id").notNull(),
    ownerId: text("owner_id"),
    garageId: text("garage_id"),
    health: integer("health").notNull().default(1000),
    fuel: real("fuel").notNull().default(100),
    positionX: real("position_x"),
    positionY: real("position_y"),
    rotation: real("rotation"),
    colorVariant: text("color_variant"),
    modifications: text("modifications", { mode: "json" }).default("{}"),
    isImpounded: integer("is_impounded", { mode: "boolean" })
      .notNull()
      .default(false),
    impoundedAt: integer("impounded_at", { mode: "timestamp" }),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(strftime('%s', 'now'))`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(strftime('%s', 'now'))`),
  },
  (table) => ({
    ownerIdIdx: index("vehicles_owner_id_idx").on(table.ownerId),
    garageIdIdx: index("vehicles_garage_id_idx").on(table.garageId),
    typeIdIdx: index("vehicles_type_id_idx").on(table.vehicleTypeId),
  }),
);

// ============================================
// Garages
// ============================================

export const garages = sqliteTable(
  "garages",
  {
    id: text("id").primaryKey(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => characters.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    positionX: real("position_x").notNull(),
    positionY: real("position_y").notNull(),
    capacity: integer("capacity").notNull().default(4),
    price: integer("price").notNull().default(0),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(strftime('%s', 'now'))`),
  },
  (table) => ({
    ownerIdIdx: index("garages_owner_id_idx").on(table.ownerId),
  }),
);

// ============================================
// Inventory & Items
// ============================================

export const inventories = sqliteTable(
  "inventories",
  {
    id: text("id").primaryKey(),
    characterId: text("character_id")
      .notNull()
      .references(() => characters.id, { onDelete: "cascade" }),
    capacity: integer("capacity").notNull().default(50),
    maxWeight: real("max_weight").notNull().default(100),
  },
  (table) => ({
    characterIdIdx: uniqueIndex("inventories_character_id_idx").on(
      table.characterId,
    ),
  }),
);

export const inventoryItems = sqliteTable(
  "inventory_items",
  {
    id: text("id").primaryKey(),
    inventoryId: text("inventory_id")
      .notNull()
      .references(() => inventories.id, { onDelete: "cascade" }),
    itemTypeId: text("item_type_id").notNull(),
    quantity: integer("quantity").notNull().default(1),
    slot: integer("slot").notNull().default(0),
    metadata: text("metadata", { mode: "json" }).default("{}"),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(strftime('%s', 'now'))`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(strftime('%s', 'now'))`),
  },
  (table) => ({
    inventoryIdIdx: index("inventory_items_inventory_id_idx").on(
      table.inventoryId,
    ),
    inventorySlotIdx: uniqueIndex("inventory_items_inventory_slot_idx").on(
      table.inventoryId,
      table.slot,
    ),
  }),
);

// ============================================
// Missions
// ============================================

export const characterMissions = sqliteTable(
  "character_missions",
  {
    id: text("id").primaryKey(),
    characterId: text("character_id")
      .notNull()
      .references(() => characters.id, { onDelete: "cascade" }),
    missionId: text("mission_id").notNull(),
    status: text("status", {
      enum: ["available", "active", "completed", "failed", "abandoned"],
    })
      .notNull()
      .default("available"),
    currentObjective: integer("current_objective").notNull().default(0),
    objectivesProgress: text("objectives_progress", { mode: "json" })
      .notNull()
      .default("[]"),
    startedAt: integer("started_at", { mode: "timestamp" }),
    completedAt: integer("completed_at", { mode: "timestamp" }),
    expiresAt: integer("expires_at", { mode: "timestamp" }),
    cooldownUntil: integer("cooldown_until", { mode: "timestamp" }),
  },
  (table) => ({
    characterIdIdx: index("character_missions_character_id_idx").on(
      table.characterId,
    ),
    missionIdIdx: index("character_missions_mission_id_idx").on(
      table.missionId,
    ),
    statusIdx: index("character_missions_status_idx").on(table.status),
    characterMissionIdx: uniqueIndex(
      "character_missions_character_mission_idx",
    ).on(table.characterId, table.missionId),
  }),
);

// ============================================
// Statistics & Logs
// ============================================

export const characterStats = sqliteTable(
  "character_stats",
  {
    characterId: text("character_id")
      .primaryKey()
      .references(() => characters.id, { onDelete: "cascade" }),
    kills: integer("kills").notNull().default(0),
    deaths: integer("deaths").notNull().default(0),
    vehiclesStolen: integer("vehicles_stolen").notNull().default(0),
    vehiclesDestroyed: integer("vehicles_destroyed").notNull().default(0),
    distanceTraveled: real("distance_traveled").notNull().default(0),
    moneyEarned: integer("money_earned").notNull().default(0),
    moneySpent: integer("money_spent").notNull().default(0),
    missionsCompleted: integer("missions_completed").notNull().default(0),
    missionsFailed: integer("missions_failed").notNull().default(0),
    playTime: integer("play_time").notNull().default(0),
    longestWantedSurvival: integer("longest_wanted_survival")
      .notNull()
      .default(0),
    highestWantedLevel: integer("highest_wanted_level").notNull().default(0),
  },
  (table) => ({
    characterIdIdx: uniqueIndex("character_stats_character_id_idx").on(
      table.characterId,
    ),
  }),
);

export const adminLogs = sqliteTable(
  "admin_logs",
  {
    id: text("id").primaryKey(),
    adminId: text("admin_id"),
    action: text("action").notNull(),
    targetId: text("target_id"),
    targetType: text("target_type"),
    reason: text("reason"),
    details: text("details", { mode: "json" }),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(strftime('%s', 'now'))`),
  },
  (table) => ({
    adminIdIdx: index("admin_logs_admin_id_idx").on(table.adminId),
    createdAtIdx: index("admin_logs_created_at_idx").on(table.createdAt),
  }),
);

export const chatLogs = sqliteTable(
  "chat_logs",
  {
    id: text("id").primaryKey(),
    characterId: text("character_id")
      .notNull()
      .references(() => characters.id, { onDelete: "cascade" }),
    channel: text("channel", {
      enum: ["global", "local", "gang", "whisper", "system", "admin"],
    }).notNull(),
    message: text("message").notNull(),
    targetId: text("target_id"),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(strftime('%s', 'now'))`),
  },
  (table) => ({
    characterIdIdx: index("chat_logs_character_id_idx").on(table.characterId),
    channelIdx: index("chat_logs_channel_idx").on(table.channel),
    createdAtIdx: index("chat_logs_created_at_idx").on(table.createdAt),
  }),
);

export const killLogs = sqliteTable(
  "kill_logs",
  {
    id: text("id").primaryKey(),
    killerId: text("killer_id"),
    victimId: text("victim_id")
      .notNull()
      .references(() => characters.id, { onDelete: "cascade" }),
    weaponId: text("weapon_id"),
    positionX: real("position_x"),
    positionY: real("position_y"),
    isPlayerKill: integer("is_player_kill", { mode: "boolean" })
      .notNull()
      .default(true),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(strftime('%s', 'now'))`),
  },
  (table) => ({
    killerIdIdx: index("kill_logs_killer_id_idx").on(table.killerId),
    victimIdIdx: index("kill_logs_victim_id_idx").on(table.victimId),
    createdAtIdx: index("kill_logs_created_at_idx").on(table.createdAt),
  }),
);

export const transactionLogs = sqliteTable(
  "transaction_logs",
  {
    id: text("id").primaryKey(),
    fromCharacterId: text("from_character_id"),
    toCharacterId: text("to_character_id"),
    type: text("type", {
      enum: [
        "mission_reward",
        "shop_purchase",
        "shop_sale",
        "player_transfer",
        "vehicle_purchase",
        "vehicle_sale",
        "garage_purchase",
        "property_purchase",
        "fine",
        "bounty",
        "gang_deposit",
        "gang_withdrawal",
      ],
    }).notNull(),
    amount: integer("amount").notNull(),
    currency: text("currency", { enum: ["cash", "bank"] })
      .notNull()
      .default("cash"),
    description: text("description"),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(strftime('%s', 'now'))`),
  },
  (table) => ({
    fromCharacterIdIdx: index("transaction_logs_from_character_id_idx").on(
      table.fromCharacterId,
    ),
    toCharacterIdIdx: index("transaction_logs_to_character_id_idx").on(
      table.toCharacterId,
    ),
    typeIdx: index("transaction_logs_type_idx").on(table.type),
    createdAtIdx: index("transaction_logs_created_at_idx").on(table.createdAt),
  }),
);

// ============================================
// Server State
// ============================================

export const serverState = sqliteTable("server_state", {
  key: text("key").primaryKey(),
  value: text("value", { mode: "json" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(strftime('%s', 'now'))`),
});

// ============================================
// Type Exports
// ============================================

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;

export type Session = typeof sessions.$inferSelect;
export type NewSession = typeof sessions.$inferInsert;

export type Character = typeof characters.$inferSelect;
export type NewCharacter = typeof characters.$inferInsert;

export type Gang = typeof gangs.$inferSelect;
export type NewGang = typeof gangs.$inferInsert;

export type GangMember = typeof gangMembers.$inferSelect;
export type NewGangMember = typeof gangMembers.$inferInsert;

export type GangTerritory = typeof gangTerritories.$inferSelect;
export type NewGangTerritory = typeof gangTerritories.$inferInsert;

export type Vehicle = typeof vehicles.$inferSelect;
export type NewVehicle = typeof vehicles.$inferInsert;

export type Garage = typeof garages.$inferSelect;
export type NewGarage = typeof garages.$inferInsert;

export type Inventory = typeof inventories.$inferSelect;
export type NewInventory = typeof inventories.$inferInsert;

export type InventoryItem = typeof inventoryItems.$inferSelect;
export type NewInventoryItem = typeof inventoryItems.$inferInsert;

export type CharacterMission = typeof characterMissions.$inferSelect;
export type NewCharacterMission = typeof characterMissions.$inferInsert;

export type CharacterStats = typeof characterStats.$inferSelect;
export type NewCharacterStats = typeof characterStats.$inferInsert;

export type AdminLog = typeof adminLogs.$inferSelect;
export type NewAdminLog = typeof adminLogs.$inferInsert;

export type ChatLog = typeof chatLogs.$inferSelect;
export type NewChatLog = typeof chatLogs.$inferInsert;

export type KillLog = typeof killLogs.$inferSelect;
export type NewKillLog = typeof killLogs.$inferInsert;

export type TransactionLog = typeof transactionLogs.$inferSelect;
export type NewTransactionLog = typeof transactionLogs.$inferInsert;

export type ServerState = typeof serverState.$inferSelect;
export type NewServerState = typeof serverState.$inferInsert;

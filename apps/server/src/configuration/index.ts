// Server Configuration - Environment-based with validation

import { z } from "zod";

const ConfigSchema = z.object({
  // Environment
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  SERVER_NAME: z.string().default("Serverbro's: Crime City"),
  GAME_VERSION: z.string().default("0.1.0"),

  // Network
  SERVER_HOST: z.string().default("0.0.0.0"),
  SERVER_PORT: z.coerce.number().int().positive().default(3000),
  PUBLIC_URL: z.string().url().default("http://localhost:3000"),
  PUBLIC_HOST: z.string().default("localhost"),
  ALLOWED_ORIGINS: z.string().default("http://localhost:3000"),
  TRUST_PROXY: z.preprocess(
    (value) => value === true || value === "1" || value === "true",
    z.boolean(),
  ),

  // Game Settings
  MAX_PLAYERS: z.coerce.number().int().positive().default(32),
  MAX_NPCS: z.coerce.number().int().positive().default(100),
  MAX_VEHICLES: z.coerce.number().int().positive().default(100),
  TICK_RATE: z.coerce.number().int().positive().default(30),
  PATCH_RATE: z.coerce.number().int().positive().default(20),
  MAP_NAME: z.string().default("crime_city"),
  PVP_ENABLED: z.coerce.boolean().default(true),
  REGISTRATION_ENABLED: z.coerce.boolean().default(true),
  SAVE_INTERVAL: z.coerce.number().int().positive().default(300),
  SERVER_PASSWORD: z.string().default(""),
  SERVER_LANGUAGE: z.string().default("de"),
  AUTO_UPDATE: z.coerce.boolean().default(false),
  DAY_NIGHT_CYCLE: z.coerce.boolean().default(true),
  WEATHER_ENABLED: z.coerce.boolean().default(true),

  // Database
  DATABASE_PATH: z.string().default("./data/game.db"),

  // Logging
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),

  // Redis (optional, for multi-server)
  REDIS_URL: z.string().url().optional(),

  // Admin
  ADMIN_MONITOR_ENABLED: z.coerce.boolean().default(false),

  // Client
  CLIENT_BUILD_PATH: z.string().default("../client/dist"),
});

export type Config = z.infer<typeof ConfigSchema>;

let cachedConfig: Config | null = null;

export function loadConfig(): Config {
  if (cachedConfig) return cachedConfig;

  const result = ConfigSchema.safeParse(process.env);
  if (!result.success) {
    console.error("Invalid configuration:", result.error.flatten().fieldErrors);
    process.exit(1);
  }

  cachedConfig = result.data;
  return cachedConfig;
}

export function getConfig(): Config {
  return cachedConfig || loadConfig();
}

export const config = getConfig();

// Helper to get config as plain object for client
export function getPublicConfig() {
  const c = getConfig();
  return {
    serverName: c.SERVER_NAME,
    gameVersion: c.GAME_VERSION,
    maxPlayers: c.MAX_PLAYERS,
    pvpEnabled: c.PVP_ENABLED,
    registrationEnabled: c.REGISTRATION_ENABLED,
    dayNightCycle: c.DAY_NIGHT_CYCLE,
    weatherEnabled: c.WEATHER_ENABLED,
    serverLanguage: c.SERVER_LANGUAGE,
    mapName: c.MAP_NAME,
    publicUrl: c.PUBLIC_URL,
    protocolVersion: 1,
  };
}

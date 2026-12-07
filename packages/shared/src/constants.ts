// Game Constants
export const GAME_CONSTANTS = {
  // Version
  VERSION: '0.1.0',
  PROTOCOL_VERSION: 1,

  // Game Identity
  GAME_NAME: "Serverbro's: Crime City",
  GAME_SLOGAN: 'One city. No rules.',
  GAME_SHORT: 'SCC',

  // Server Limits
  MAX_PLAYERS: 32,
  MAX_NPCS: 100,
  MAX_VEHICLES: 100,

  // Simulation
  TICK_RATE: 30, // Hz
  NETWORK_UPDATE_RATE: 20, // Hz
  FIXED_TIMESTEP: 1 / 30, // seconds

  // World
  WORLD_WIDTH: 8192,
  WORLD_HEIGHT: 8192,
  CHUNK_SIZE: 512,

  // Player
  PLAYER_MAX_HEALTH: 100,
  PLAYER_MAX_ARMOR: 100,
  PLAYER_MAX_STAMINA: 100,
  // iso city spawn: tile (GRID/2+4) on both axes of a 64x64 grid with 44x22 tiles
  SPAWN_X: 0,
  SPAWN_Y: 88,
  PLAYER_WALK_SPEED: 120,
  PLAYER_RUN_SPEED: 200,
  PLAYER_SPRINT_SPEED: 300,

  // Vehicle
  VEHICLE_MAX_HEALTH: 1000,

  // Wanted System
  MAX_WANTED_LEVEL: 6,
  WANTED_DECAY_RATE: 0.5, // per second when not committing crimes

  // Combat
  BASE_MELEE_DAMAGE: 10,
  BASE_MELEE_RANGE: 48,

  // Economy
  STARTING_CASH: 5000,
  STARTING_BANK: 0,

  // Network
  MAX_MESSAGE_SIZE: 65536, // 64KB
  MAX_MESSAGES_PER_TICK: 100,
  RECONNECT_WINDOW_MS: 10000,

  // Interest Management
  INTEREST_RADIUS: 1200, // pixels
  INTEREST_RADIUS_VEHICLE: 2000,

  // Database
  SAVE_INTERVAL_MS: 300000, // 5 minutes
} as const;

export type GameConstants = typeof GAME_CONSTANTS;

// ============================================
// Isometric world geometry (client and server must agree)
// ============================================

export const ISO_WORLD = {
  GRID: 64,
  TILE_W: 44,
  TILE_H: 22,
  /** y offset that keeps the map centred on the origin */
  OFFSET_Y: -(64 * 22) / 2,
} as const;

/** Convert a world position into iso grid coordinates. */
export function isoWorldToTile(x: number, y: number): { gx: number; gy: number } {
  const a = x / (ISO_WORLD.TILE_W / 2);
  const b = (y - ISO_WORLD.OFFSET_Y) / (ISO_WORLD.TILE_H / 2);
  return { gx: Math.round((a + b) / 2), gy: Math.round((b - a) / 2) };
}

/** True when a position falls inside the diamond-shaped city. */
export function isInsideIsoWorld(x: number, y: number): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  if (Math.abs(x) > ISO_WORLD.GRID * ISO_WORLD.TILE_W || Math.abs(y) > ISO_WORLD.GRID * ISO_WORLD.TILE_H) return false;
  const { gx, gy } = isoWorldToTile(x, y);
  return gx >= 0 && gy >= 0 && gx < ISO_WORLD.GRID && gy < ISO_WORLD.GRID;
}

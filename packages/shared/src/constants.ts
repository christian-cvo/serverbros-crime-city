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
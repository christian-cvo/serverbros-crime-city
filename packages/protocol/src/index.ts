// Network Protocol Types - Shared between client and server

import { z } from "zod";

// ============================================
// Base Types
// ============================================

export const EntityIdSchema = z.string().uuid();
export type EntityId = z.infer<typeof EntityIdSchema>;

export const PlayerIdSchema = z.string().uuid();
export type PlayerId = z.infer<typeof PlayerIdSchema>;

export const VehicleIdSchema = z.string().uuid();
export type VehicleId = z.infer<typeof VehicleIdSchema>;

export const NpcIdSchema = z.string().uuid();
export type NpcId = z.infer<typeof NpcIdSchema>;

export const MissionIdSchema = z.string().uuid();
export type MissionId = z.infer<typeof MissionIdSchema>;

export const ItemIdSchema = z.string().uuid();
export type ItemId = z.infer<typeof ItemIdSchema>;

export const GangIdSchema = z.string().uuid();
export type GangId = z.infer<typeof GangIdSchema>;

// ============================================
// Vec2 Schema (for serialization)
// ============================================

export const Vec2Schema = z.object({
  x: z.number(),
  y: z.number(),
});

export type Vec2SchemaType = z.infer<typeof Vec2Schema>;

// ============================================
// Input/Action Types
// ============================================

export const PlayerInputSchema = z.object({
  sequence: z.number().int().nonnegative(),
  timestamp: z.number().int().nonnegative(),
  move: Vec2Schema.nullish(),
  aim: Vec2Schema.nullish(),
  actions: z.object({
    attack: z.boolean(),
    secondary: z.boolean(),
    interact: z.boolean(),
    enterVehicle: z.boolean(),
    sprint: z.boolean(),
    handbrake: z.boolean(),
    horn: z.boolean(),
    lights: z.boolean(),
    reload: z.boolean(),
    nextWeapon: z.boolean(),
    prevWeapon: z.boolean(),
  }),
});

export type PlayerInput = z.infer<typeof PlayerInputSchema>;

// ============================================
// Entity State Types
// ============================================

export const EntityStateSchema = z.object({
  id: EntityIdSchema,
  position: Vec2Schema,
  rotation: z.number(),
  velocity: Vec2Schema,
  angularVelocity: z.number(),
  updatedAt: z.number().int().nonnegative(),
});

export type EntityState = z.infer<typeof EntityStateSchema>;

export const PlayerStateSchema = EntityStateSchema.extend({
  id: PlayerIdSchema,
  username: z.string().min(1).max(32),
  characterName: z.string().min(1).max(32),
  appearance: z.object({
    skinId: z.string(),
    hairId: z.string().optional(),
    clothingId: z.string().optional(),
  }),
  health: z.number().int().min(0).max(100),
  armor: z.number().int().min(0).max(100),
  stamina: z.number().int().min(0).max(100),
  cash: z.number().int().nonnegative(),
  bank: z.number().int().nonnegative(),
  wantedLevel: z.number().int().min(0).max(6),
  gangId: GangIdSchema.nullish(),
  gangRank: z.number().int().nonnegative().optional(),
  reputation: z.record(z.string(), z.number().int()),
  currentVehicleId: VehicleIdSchema.nullish(),
  vehicleSeat: z.number().int().min(0).optional(),
  isInVehicle: z.boolean(),
  animationState: z.string(),
  aimDirection: Vec2Schema,
  lastInputSequence: z.number().int().nonnegative(),
});

export type PlayerState = z.infer<typeof PlayerStateSchema>;

export const VehicleStateSchema = EntityStateSchema.extend({
  id: VehicleIdSchema,
  vehicleTypeId: z.string(),
  ownerId: PlayerIdSchema.nullish(),
  health: z.number().int().min(0).max(1000),
  maxHealth: z.number().int().positive(),
  fuel: z.number().min(0).max(100),
  maxFuel: z.number().positive(),
  seats: z.array(
    z.object({
      playerId: PlayerIdSchema.nullish(),
      isDriver: z.boolean(),
    }),
  ),
  locked: z.boolean(),
  engineRunning: z.boolean(),
  lightsOn: z.boolean(),
  sirenOn: z.boolean(),
  damageState: z.enum([
    "pristine",
    "light",
    "heavy",
    "smoking",
    "burning",
    "wrecked",
    "destroyed",
  ]),
  input: z
    .object({
      throttle: z.number().min(-1).max(1),
      steering: z.number().min(-1).max(1),
      handbrake: z.boolean(),
    })
    .optional(),
});

export type VehicleState = z.infer<typeof VehicleStateSchema>;

export const NpcStateSchema = EntityStateSchema.extend({
  id: NpcIdSchema,
  npcTypeId: z.string(),
  behaviorState: z.string(),
  targetId: EntityIdSchema.nullish(),
  health: z.number().int().min(0).max(100),
  gangId: GangIdSchema.nullish(),
  isAggressive: z.boolean(),
  patrolPoints: z.array(Vec2Schema).optional(),
  currentPatrolIndex: z.number().int().optional(),
});

export type NpcState = z.infer<typeof NpcStateSchema>;

// ============================================
// World/Map Types
// ============================================

export const MapChunkSchema = z.object({
  chunkX: z.number().int(),
  chunkY: z.number().int(),
  tiles: z.string(), // base64 encoded or compressed
  collisions: z.string(),
  entities: z.array(
    z.object({
      type: z.enum(["vehicle", "npc", "pickup", "prop"]),
      data: z.unknown(),
    }),
  ),
});

export type MapChunk = z.infer<typeof MapChunkSchema>;

// ============================================
// Network Messages (Client -> Server)
// ============================================

export const ClientMessageType = z.enum([
  "authenticate",
  "register",
  "character_create",
  "character_select",
  "character_delete",
  "input",
  "chat",
  "command",
  "interact",
  "enter_vehicle",
  "exit_vehicle",
  "switch_vehicle_seat",
  "vehicle_input",
  "inventory_action",
  "mission_action",
  "shop_action",
  "gang_action",
  "admin_action",
  "ping",
  "request_sync",
  "shoot",
]);

export type ClientMessageType = z.infer<typeof ClientMessageType>;

export const ClientAuthenticateSchema = z.object({
  type: z.literal("authenticate"),
  username: z.string().min(3).max(32),
  password: z.string().min(8).max(128),
  protocolVersion: z.number().int().positive(),
});

export const ClientRegisterSchema = z.object({
  type: z.literal("register"),
  username: z.string().min(3).max(32),
  password: z.string().min(8).max(128),
  email: z.string().email().optional(),
  protocolVersion: z.number().int().positive(),
});

export const ClientCharacterCreateSchema = z.object({
  type: z.literal("character_create"),
  name: z.string().min(1).max(32),
  appearance: z.object({
    skinId: z.string(),
    hairId: z.string().optional(),
    clothingId: z.string().optional(),
  }),
});

export const ClientCharacterSelectSchema = z.object({
  type: z.literal("character_select"),
  characterId: PlayerIdSchema,
});

export const ClientCharacterDeleteSchema = z.object({
  type: z.literal("character_delete"),
  characterId: PlayerIdSchema,
  confirmation: z.string().min(1),
});

export const ClientInputSchema = z.object({
  type: z.literal("input"),
  payload: PlayerInputSchema,
});

export const ClientChatSchema = z.object({
  type: z.literal("chat"),
  channel: z.enum(["global", "local", "gang", "whisper", "admin"]),
  message: z.string().min(1).max(500),
  targetId: PlayerIdSchema.optional(),
});

export const ClientCommandSchema = z.object({
  type: z.literal("command"),
  command: z.string().min(1),
  args: z.array(z.string()),
});

export const ClientInteractSchema = z.object({
  type: z.literal("interact"),
  targetId: EntityIdSchema,
  action: z.string(),
});

export const ClientEnterVehicleSchema = z.object({
  type: z.literal("enter_vehicle"),
  vehicleId: VehicleIdSchema,
  preferredSeat: z.number().int().min(0).optional(),
});

export const ClientExitVehicleSchema = z.object({
  type: z.literal("exit_vehicle"),
});

export const ClientSwitchVehicleSeatSchema = z.object({
  type: z.literal("switch_vehicle_seat"),
  seatIndex: z.number().int().min(0),
});

export const ClientVehicleInputSchema = z.object({
  type: z.literal("vehicle_input"),
  vehicleId: VehicleIdSchema,
  throttle: z.number().min(-1).max(1),
  steering: z.number().min(-1).max(1),
  handbrake: z.boolean(),
  horn: z.boolean(),
  lights: z.boolean(),
  siren: z.boolean(),
});

export const ClientInventoryActionSchema = z.object({
  type: z.literal("inventory_action"),
  action: z.enum([
    "use",
    "drop",
    "equip",
    "unequip",
    "split",
    "combine",
    "move",
  ]),
  itemId: ItemIdSchema,
  targetSlot: z.number().int().optional(),
  quantity: z.number().int().positive().optional(),
});

export const ClientMissionActionSchema = z.object({
  type: z.literal("mission_action"),
  action: z.enum([
    "accept",
    "decline",
    "abandon",
    "complete",
    "update_objective",
  ]),
  missionId: MissionIdSchema,
  objectiveIndex: z.number().int().optional(),
  data: z.unknown().optional(),
});

export const ClientShopActionSchema = z.object({
  type: z.literal("shop_action"),
  action: z.enum(["buy", "sell", "browse"]),
  shopId: z.string(),
  itemId: z.string().optional(),
  quantity: z.number().int().positive().optional(),
});

export const ClientGangActionSchema = z.object({
  type: z.literal("gang_action"),
  action: z.enum([
    "create",
    "join",
    "leave",
    "invite",
    "kick",
    "promote",
    "demote",
    "disband",
    "set_motd",
  ]),
  gangId: GangIdSchema.optional(),
  targetPlayerId: PlayerIdSchema.optional(),
  data: z.unknown().optional(),
});

export const ClientAdminActionSchema = z.object({
  type: z.literal("admin_action"),
  action: z.string(),
  targetId: EntityIdSchema.optional(),
  args: z.record(z.string(), z.unknown()).optional(),
});

export const ClientShootSchema = z.object({
  type: z.literal("shoot"),
  sequence: z.number().int().nonnegative(),
  /** aim angle in radians; the server derives the ray from its own position */
  angle: z.number(),
});

export const ClientPingSchema = z.object({
  type: z.literal("ping"),
  timestamp: z.number().int().nonnegative(),
});

export const ClientRequestSyncSchema = z.object({
  type: z.literal("request_sync"),
  fullSync: z.boolean().default(false),
});

export const ClientMessageSchema = z.discriminatedUnion("type", [
  ClientAuthenticateSchema,
  ClientRegisterSchema,
  ClientCharacterCreateSchema,
  ClientCharacterSelectSchema,
  ClientCharacterDeleteSchema,
  ClientInputSchema,
  ClientChatSchema,
  ClientCommandSchema,
  ClientInteractSchema,
  ClientEnterVehicleSchema,
  ClientExitVehicleSchema,
  ClientSwitchVehicleSeatSchema,
  ClientVehicleInputSchema,
  ClientInventoryActionSchema,
  ClientMissionActionSchema,
  ClientShopActionSchema,
  ClientGangActionSchema,
  ClientAdminActionSchema,
  ClientPingSchema,
  ClientRequestSyncSchema,
  ClientShootSchema,
]);

export type ClientMessage = z.infer<typeof ClientMessageSchema>;

// ============================================
// Network Messages (Server -> Client)
// ============================================

export const ServerMessageType = z.enum([
  "welcome",
  "auth_result",
  "register_result",
  "character_list",
  "character_created",
  "character_deleted",
  "spawn",
  "despawn",
  "entity_update",
  "entity_update_batch",
  "player_joined",
  "player_left",
  "chat",
  "notification",
  "mission_update",
  "inventory_update",
  "shop_update",
  "gang_update",
  "wanted_update",
  "world_chunk",
  "time_update",
  "weather_update",
  "admin_result",
  "error",
  "kick",
  "ban",
  "pong",
  "sync_complete",
  "world_snapshot",
  "shot",
  "impact",
  "hit",
  "kill",
]);

export type ServerMessageType = z.infer<typeof ServerMessageType>;

export const ServerWelcomeSchema = z.object({
  type: z.literal("welcome"),
  protocolVersion: z.number().int().positive(),
  serverName: z.string(),
  serverTime: z.number().int().nonnegative(),
  tickRate: z.number().int().positive(),
  maxPlayers: z.number().int().positive(),
  mapName: z.string(),
  mapWidth: z.number().int().positive(),
  mapHeight: z.number().int().positive(),
  chunkSize: z.number().int().positive(),
  playerId: PlayerIdSchema.nullish(),
  // Colyseus session ids look like "b6Dpp4WH1", not like UUIDs
  sessionId: z.string().min(1),
});

export const ServerAuthResultSchema = z.object({
  type: z.literal("auth_result"),
  success: z.boolean(),
  playerId: PlayerIdSchema.optional(),
  sessionToken: z.string().optional(),
  characters: z
    .array(
      z.object({
        id: PlayerIdSchema,
        name: z.string(),
        appearance: z.object({
          skinId: z.string(),
          hairId: z.string().optional(),
          clothingId: z.string().optional(),
        }),
        cash: z.number().int().nonnegative(),
        bank: z.number().int().nonnegative(),
        gangId: GangIdSchema.nullish(),
        lastPlayed: z.number().int().nonnegative(),
      }),
    )
    .optional(),
  error: z.string().optional(),
  requiresCharacterCreation: z.boolean().optional(),
});

export const ServerRegisterResultSchema = z.object({
  type: z.literal("register_result"),
  success: z.boolean(),
  playerId: PlayerIdSchema.optional(),
  error: z.string().optional(),
});

export const ServerCharacterListSchema = z.object({
  type: z.literal("character_list"),
  characters: z.array(
    z.object({
      id: PlayerIdSchema,
      name: z.string(),
      appearance: z.object({
        skinId: z.string(),
        hairId: z.string().optional(),
        clothingId: z.string().optional(),
      }),
      cash: z.number().int().nonnegative(),
      bank: z.number().int().nonnegative(),
      gangId: GangIdSchema.nullish(),
      lastPlayed: z.number().int().nonnegative(),
    }),
  ),
});

export const ServerCharacterCreatedSchema = z.object({
  type: z.literal("character_created"),
  character: z.object({
    id: PlayerIdSchema,
    name: z.string(),
    appearance: z.object({
      skinId: z.string(),
      hairId: z.string().optional(),
      clothingId: z.string().optional(),
    }),
    cash: z.number().int().nonnegative(),
    bank: z.number().int().nonnegative(),
    gangId: GangIdSchema.nullish(),
    lastPlayed: z.number().int().nonnegative(),
  }),
});

export const ServerCharacterDeletedSchema = z.object({
  type: z.literal("character_deleted"),
  characterId: PlayerIdSchema,
});

export const ServerSpawnSchema = z.object({
  type: z.literal("spawn"),
  entity: z.discriminatedUnion("entityType", [
    z.object({ entityType: z.literal("player") }).merge(PlayerStateSchema),
    z.object({ entityType: z.literal("vehicle") }).merge(VehicleStateSchema),
    z.object({ entityType: z.literal("npc") }).merge(NpcStateSchema),
  ]),
});

export const ServerDespawnSchema = z.object({
  type: z.literal("despawn"),
  entityId: EntityIdSchema,
  entityType: z.enum(["player", "vehicle", "npc"]),
  reason: z.enum(["left", "destroyed", "despawned", "kicked", "banned"]),
});

export const ServerEntityUpdateSchema = z.object({
  type: z.literal("entity_update"),
  entityId: EntityIdSchema,
  entityType: z.enum(["player", "vehicle", "npc"]),
  updates: z.record(z.string(), z.unknown()),
  timestamp: z.number().int().nonnegative(),
});

export const ServerEntityUpdateBatchSchema = z.object({
  type: z.literal("entity_update_batch"),
  updates: z.array(ServerEntityUpdateSchema.shape.updates),
  timestamp: z.number().int().nonnegative(),
});

export const ServerPlayerJoinedSchema = z.object({
  type: z.literal("player_joined"),
  player: PlayerStateSchema,
});

export const ServerPlayerLeftSchema = z.object({
  type: z.literal("player_left"),
  playerId: PlayerIdSchema,
  reason: z.enum(["disconnected", "kicked", "banned", "crashed"]),
});

export const ServerChatSchema = z.object({
  type: z.literal("chat"),
  channel: z.enum(["global", "local", "gang", "whisper", "system", "admin"]),
  senderId: PlayerIdSchema.nullish(),
  senderName: z.string().optional(),
  message: z.string(),
  timestamp: z.number().int().nonnegative(),
});

export const ServerNotificationSchema = z.object({
  type: z.literal("notification"),
  level: z.enum(["info", "success", "warning", "error"]),
  title: z.string(),
  message: z.string(),
  duration: z.number().int().positive().optional(),
});

export const ServerMissionUpdateSchema = z.object({
  type: z.literal("mission_update"),
  missionId: MissionIdSchema,
  status: z.enum(["available", "active", "completed", "failed", "abandoned"]),
  objectives: z.array(
    z.object({
      id: z.string(),
      description: z.string(),
      completed: z.boolean(),
      progress: z.number().min(0).max(1).optional(),
    }),
  ),
  rewards: z
    .object({
      cash: z.number().int().optional(),
      experience: z.number().int().optional(),
      items: z
        .array(
          z.object({
            itemId: z.string(),
            quantity: z.number().int().positive(),
          }),
        )
        .optional(),
      reputation: z.record(z.string(), z.number().int()).optional(),
    })
    .optional(),
});

export const ServerInventoryUpdateSchema = z.object({
  type: z.literal("inventory_update"),
  items: z.array(
    z.object({
      id: ItemIdSchema,
      itemTypeId: z.string(),
      quantity: z.number().int().positive(),
      slot: z.number().int().nonnegative(),
      metadata: z.record(z.string(), z.unknown()).optional(),
    }),
  ),
  capacity: z.number().int().positive(),
  weight: z.number().nonnegative(),
  maxWeight: z.number().positive(),
});

export const ServerShopUpdateSchema = z.object({
  type: z.literal("shop_update"),
  shopId: z.string(),
  items: z.array(
    z.object({
      itemTypeId: z.string(),
      price: z.number().int().positive(),
      stock: z.number().int().nonnegative(),
      maxStock: z.number().int().positive().optional(),
    }),
  ),
});

export const ServerGangUpdateSchema = z.object({
  type: z.literal("gang_update"),
  action: z.enum([
    "created",
    "updated",
    "disbanded",
    "member_joined",
    "member_left",
    "member_kicked",
    "member_promoted",
    "member_demoted",
    "territory_changed",
    "reputation_changed",
  ]),
  gang: z
    .object({
      id: GangIdSchema,
      name: z.string(),
      tag: z.string(),
      color: z.string(),
      leaderId: PlayerIdSchema,
      members: z.array(
        z.object({
          playerId: PlayerIdSchema,
          playerName: z.string(),
          rank: z.number().int().nonnegative(),
          joinedAt: z.number().int().nonnegative(),
        }),
      ),
      territories: z.array(z.string()).optional(),
      reputation: z.record(z.string(), z.number().int()).optional(),
      motd: z.string().optional(),
    })
    .optional(),
});

export const ServerWantedUpdateSchema = z.object({
  type: z.literal("wanted_update"),
  playerId: PlayerIdSchema,
  level: z.number().int().min(0).max(6),
  decayTimer: z.number().int().nonnegative().optional(),
  crimes: z
    .array(
      z.object({
        type: z.string(),
        severity: z.number().int().positive(),
        timestamp: z.number().int().nonnegative(),
        position: Vec2Schema,
      }),
    )
    .optional(),
});

export const ServerWorldChunkSchema = z.object({
  type: z.literal("world_chunk"),
  chunkX: z.number().int(),
  chunkY: z.number().int(),
  data: z.string(), // compressed
  isFull: z.boolean(),
});

export const ServerTimeUpdateSchema = z.object({
  type: z.literal("time_update"),
  hour: z.number().int().min(0).max(23),
  minute: z.number().int().min(0).max(59),
  day: z.number().int().positive(),
  timeScale: z.number().positive(),
  isDay: z.boolean(),
});

export const ServerWeatherUpdateSchema = z.object({
  type: z.literal("weather_update"),
  weather: z.enum(["clear", "cloudy", "rain", "storm", "fog", "snow"]),
  intensity: z.number().min(0).max(1),
  transitionDuration: z.number().int().nonnegative(),
});

export const ServerAdminResultSchema = z.object({
  type: z.literal("admin_result"),
  command: z.string(),
  success: z.boolean(),
  output: z.string().optional(),
  error: z.string().optional(),
});

export const ServerErrorSchema = z.object({
  type: z.literal("error"),
  code: z.string(),
  message: z.string(),
  recoverable: z.boolean().default(true),
  details: z.unknown().optional(),
});

export const ServerKickSchema = z.object({
  type: z.literal("kick"),
  reason: z.string(),
  byAdmin: z.boolean(),
});

export const ServerBanSchema = z.object({
  type: z.literal("ban"),
  reason: z.string(),
  duration: z.number().int().nonnegative(), // 0 = permanent
  byAdmin: z.boolean(),
});

export const ServerPongSchema = z.object({
  type: z.literal("pong"),
  clientTimestamp: z.number().int().nonnegative(),
  serverTimestamp: z.number().int().nonnegative(),
});

export const ServerSyncCompleteSchema = z.object({
  type: z.literal("sync_complete"),
  playerId: PlayerIdSchema,
  serverTime: z.number().int().nonnegative(),
});

// ------------------------------------------------------------
// World snapshot: the authoritative player list pushed ~10x per second.
// Colyseus' schema patches are the primary channel, but a plain message
// guarantees every client sees every player even when a nested MapSchema
// fails to decode on the client.
// ------------------------------------------------------------
export const SnapshotPlayerSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  model: z.string(),
  x: z.number(),
  y: z.number(),
  /** aim angle in radians */
  aim: z.number(),
  animation: z.string(),
  hp: z.number().default(100),
  armor: z.number().default(0),
  dead: z.boolean().default(false),
  wanted: z.number().default(0),
});

export const ServerWorldSnapshotSchema = z.object({
  type: z.literal("world_snapshot"),
  serverTime: z.number(),
  players: z.array(SnapshotPlayerSchema),
});

export const ServerShotSchema = z.object({
  type: z.literal("shot"),
  shooterId: z.string(),
  x0: z.number(),
  y0: z.number(),
  x1: z.number(),
  y1: z.number(),
  hitId: z.string().nullable(),
});

/** a bullet ended: hit a player, a wall, or ran out of range */
export const ServerImpactSchema = z.object({
  type: z.literal("impact"),
  x: z.number(),
  y: z.number(),
  hitId: z.string().nullable(),
});

/** only sent to the shooter: confirmed damage for the hit marker */
export const ServerHitSchema = z.object({
  type: z.literal("hit"),
  victimId: z.string(),
  damage: z.number(),
  headshot: z.boolean(),
});

export const ServerKillSchema = z.object({
  type: z.literal("kill"),
  killerId: z.string(),
  victimId: z.string(),
  victimName: z.string(),
});

export const ServerMessageSchema = z.discriminatedUnion("type", [
  ServerWelcomeSchema,
  ServerAuthResultSchema,
  ServerRegisterResultSchema,
  ServerCharacterListSchema,
  ServerCharacterCreatedSchema,
  ServerCharacterDeletedSchema,
  ServerSpawnSchema,
  ServerDespawnSchema,
  ServerEntityUpdateSchema,
  ServerEntityUpdateBatchSchema,
  ServerPlayerJoinedSchema,
  ServerPlayerLeftSchema,
  ServerChatSchema,
  ServerNotificationSchema,
  ServerMissionUpdateSchema,
  ServerInventoryUpdateSchema,
  ServerShopUpdateSchema,
  ServerGangUpdateSchema,
  ServerWantedUpdateSchema,
  ServerWorldChunkSchema,
  ServerTimeUpdateSchema,
  ServerWeatherUpdateSchema,
  ServerAdminResultSchema,
  ServerErrorSchema,
  ServerKickSchema,
  ServerBanSchema,
  ServerPongSchema,
  ServerSyncCompleteSchema,
  ServerWorldSnapshotSchema,
  ServerShotSchema,
  ServerImpactSchema,
  ServerHitSchema,
  ServerKillSchema,
]);

export type ServerMessage = z.infer<typeof ServerMessageSchema>;

// ============================================
// Union Types for Validation
// ============================================

export const AnyClientMessageSchema = ClientMessageSchema;
export const AnyServerMessageSchema = ServerMessageSchema;

export type AnyClientMessage = ClientMessage;
export type AnyServerMessage = ServerMessage;

// ============================================
// Helper Functions
// ============================================

// Colyseus' decoder turns large integers (e.g. Date.now() timestamps) into BigInt.
// Zod expects plain numbers, so normalise BigInt values before validation.
function normalizeBigInts(value: unknown): unknown {
  if (typeof value === "bigint") return Number(value);
  if (Array.isArray(value)) return value.map(normalizeBigInts);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      out[key] = normalizeBigInts(val);
    }
    return out;
  }
  return value;
}

export function validateClientMessage(
  data: unknown,
):
  | { success: true; data: ClientMessage }
  | { success: false; error: z.ZodError } {
  const result = ClientMessageSchema.safeParse(normalizeBigInts(data));
  if (result.success) return { success: true, data: result.data };
  return { success: false, error: result.error };
}

export function validateServerMessage(
  data: unknown,
):
  | { success: true; data: ServerMessage }
  | { success: false; error: z.ZodError } {
  const result = ServerMessageSchema.safeParse(data);
  if (result.success) return { success: true, data: result.data };
  return { success: false, error: result.error };
}

export function createClientMessage<T extends ClientMessage>(message: T): T {
  return message;
}

export function createServerMessage<T extends ServerMessage>(message: T): T {
  return message;
}

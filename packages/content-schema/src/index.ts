// Content Schema - Data-driven game content definitions with Zod validation

import { z } from "zod";

// ============================================
// Base Schemas
// ============================================

export const Vec2Schema = z.object({
  x: z.number(),
  y: z.number(),
});

export const ColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export const IdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-z0-9_-]+$/);

// ============================================
// Vehicle Content
// ============================================

export const VehicleConfigSchema = z.object({
  id: IdSchema,
  name: z.string().min(1).max(64),
  category: z.enum([
    "compact",
    "sedan",
    "wagon",
    "sports",
    "suv",
    "van",
    "truck",
    "bus",
    "motorcycle",
    "taxi",
    "police",
    "ambulance",
    "fire",
    "gang",
    "armored",
  ]),
  description: z.string().max(500).optional(),

  // Visual
  spriteSheet: z.string(),
  spriteFrameWidth: z.number().int().positive(),
  spriteFrameHeight: z.number().int().positive(),
  spriteFrames: z.number().int().positive().default(1),
  shadowSprite: z.string().optional(),
  colorVariants: z.array(ColorSchema).default(["#FFFFFF"]),

  // Physics
  physics: z.object({
    mass: z.number().positive(),
    maxSpeed: z.number().positive(),
    acceleration: z.number().positive(),
    braking: z.number().positive(),
    handling: z.number().min(0).max(1),
    wheelbase: z.number().positive(),
    trackWidth: z.number().positive(),
    centerOfMass: Vec2Schema.default({ x: 0, y: 0 }),
    dragCoefficient: z.number().positive().default(0.32),
    rollingResistance: z.number().nonnegative().default(0.015),
    maxSteerAngle: z
      .number()
      .positive()
      .default(Math.PI / 3.5),
    handbrakeForceMultiplier: z.number().positive().default(3.0),
  }),

  // Gameplay
  health: z.number().int().positive().default(1000),
  seats: z.number().int().min(1).max(8).default(2),
  seatOffsets: z.array(Vec2Schema).optional(),
  price: z.number().int().nonnegative().default(0),
  unlockRequirement: z
    .object({
      gangReputation: z.record(z.string(), z.number().int()).optional(),
      missionId: z.string().optional(),
      level: z.number().int().nonnegative().optional(),
    })
    .optional(),

  // Features
  hasSiren: z.boolean().default(false),
  hasLightbar: z.boolean().default(false),
  canBeStolen: z.boolean().default(true),
  fuelCapacity: z.number().positive().default(100),
  fuelConsumption: z.number().nonnegative().default(1.0),

  // Audio
  engineSound: z.string(),
  hornSound: z.string().optional(),
  sirenSound: z.string().optional(),

  // Damage
  damageMultiplier: z.number().positive().default(1.0),
  explosionRadius: z.number().positive().default(150),
  explosionDamage: z.number().int().positive().default(200),
});

export type VehicleConfig = z.infer<typeof VehicleConfigSchema>;

// ============================================
// Weapon Content
// ============================================

export const WeaponConfigSchema = z.object({
  id: IdSchema,
  name: z.string().min(1).max(64),
  category: z.enum([
    "melee",
    "pistol",
    "smg",
    "shotgun",
    "rifle",
    "heavy",
    "explosive",
    "thrown",
  ]),
  description: z.string().max(500).optional(),

  // Visual
  sprite: z.string(),
  iconSprite: z.string(),
  muzzleFlashSprite: z.string().optional(),
  projectileSprite: z.string().optional(),

  // Gameplay
  damage: z.number().int().positive(),
  range: z.number().positive(),
  fireRate: z.number().positive(), // rounds per second
  reloadTime: z.number().nonnegative(), // seconds
  magazineSize: z.number().int().positive(),
  maxAmmo: z.number().int().nonnegative().default(999),
  spread: z.number().nonnegative().default(0), // degrees
  recoil: z.number().nonnegative().default(0),
  knockback: z.number().nonnegative().default(0),

  // Ammo
  ammoType: z.string(),
  ammoPerPickup: z.number().int().nonnegative().default(30),

  // Pricing
  price: z.number().int().nonnegative().default(0),
  ammoPrice: z.number().int().nonnegative().default(0),

  // Requirements
  unlockRequirement: z
    .object({
      gangReputation: z.record(z.string(), z.number().int()).optional(),
      missionId: z.string().optional(),
      level: z.number().int().nonnegative().optional(),
    })
    .optional(),

  // Audio
  fireSound: z.string(),
  reloadSound: z.string().optional(),
  dryFireSound: z.string().optional(),

  // Effects
  muzzleFlashScale: z.number().positive().default(1.0),
  screenShake: z.number().nonnegative().default(0),
  tracerColor: ColorSchema.optional(),
  tracerChance: z.number().min(0).max(1).default(0),
});

export type WeaponConfig = z.infer<typeof WeaponConfigSchema>;

// ============================================
// Item Content
// ============================================

export const ItemConfigSchema = z.object({
  id: IdSchema,
  name: z.string().min(1).max(64),
  category: z.enum([
    "consumable",
    "material",
    "key",
    "weapon",
    "ammo",
    "armor",
    "vehicle_part",
    "currency",
    "quest",
  ]),
  description: z.string().max(500).optional(),

  // Visual
  sprite: z.string(),
  iconSprite: z.string(),
  rarity: z
    .enum(["common", "uncommon", "rare", "epic", "legendary"])
    .default("common"),

  // Stacking
  maxStack: z.number().int().positive().default(1),
  weight: z.number().nonnegative().default(0),

  // Usage
  consumable: z
    .object({
      effect: z.enum([
        "health",
        "armor",
        "stamina",
        "wanted_reduction",
        "repair",
        "fuel",
        "custom",
      ]),
      value: z.number(),
      duration: z.number().nonnegative().optional(), // for temporary effects
      cooldown: z.number().nonnegative().default(0),
    })
    .optional(),

  // Pricing
  buyPrice: z.number().int().nonnegative().default(0),
  sellPrice: z.number().int().nonnegative().default(0),

  // Restrictions
  tradable: z.boolean().default(true),
  droppable: z.boolean().default(true),
  destroyOnUse: z.boolean().default(false),
});

export type ItemConfig = z.infer<typeof ItemConfigSchema>;

// ============================================
// NPC Content
// ============================================

export const NpcConfigSchema = z.object({
  id: IdSchema,
  name: z.string().min(1).max(64),
  category: z.enum([
    "civilian",
    "driver",
    "police",
    "gang",
    "medic",
    "firefighter",
    "trader",
    "mission_giver",
  ]),
  description: z.string().max(500).optional(),

  // Visual
  spriteSheet: z.string(),
  spriteFrameWidth: z.number().int().positive(),
  spriteFrameHeight: z.number().int().positive(),
  animations: z.record(
    z.string(),
    z.object({
      frames: z.array(z.number().int().nonnegative()),
      frameRate: z.number().positive(),
      loop: z.boolean().default(true),
    }),
  ),
  colorVariants: z.array(ColorSchema).default(["#FFFFFF"]),

  // Stats
  health: z.number().int().positive().default(100),
  armor: z.number().int().nonnegative().default(0),
  walkSpeed: z.number().positive().default(80),
  runSpeed: z.number().positive().default(150),

  // Behavior
  behavior: z.object({
    type: z.enum([
      "wander",
      "patrol",
      "guard",
      "follow",
      "flee",
      "attack",
      "drive",
      "trade",
      "mission_giver",
    ]),
    params: z.record(z.string(), z.unknown()).default({}),
    aggressionRadius: z.number().nonnegative().default(0),
    fleeHealthThreshold: z.number().min(0).max(1).default(0.2),
    patrolPoints: z.array(Vec2Schema).optional(),
  }),

  // Combat
  weaponId: z.string().optional(),
  meleeDamage: z.number().int().nonnegative().default(10),
  attackRange: z.number().positive().default(50),
  attackCooldown: z.number().positive().default(1.0),
  accuracy: z.number().min(0).max(1).default(0.7),

  // Faction
  gangId: z.string().optional(),
  reputation: z.record(z.string(), z.number().int()).default({}),

  // Drops
  lootTable: z
    .array(
      z.object({
        itemId: z.string(),
        chance: z.number().min(0).max(1),
        minQuantity: z.number().int().positive().default(1),
        maxQuantity: z.number().int().positive().default(1),
      }),
    )
    .default([]),

  // Audio
  footstepSounds: z.array(z.string()).default([]),
  voiceLines: z.record(z.string(), z.array(z.string())).default({}),

  // Spawning
  spawnWeight: z.number().positive().default(1.0),
  maxAlive: z.number().int().positive().default(10),
  spawnConditions: z
    .object({
      timeOfDay: z.enum(["any", "day", "night"]).default("any"),
      weather: z.array(z.string()).optional(),
      wantedLevelMin: z.number().int().min(0).max(6).optional(),
      gangTerritory: z.string().optional(),
    })
    .optional(),
});

export type NpcConfig = z.infer<typeof NpcConfigSchema>;

// ============================================
// Gang Content
// ============================================

export const GangConfigSchema = z.object({
  id: IdSchema,
  name: z.string().min(1).max(64),
  tag: z.string().min(2).max(6).toUpperCase(),
  description: z.string().max(1000).optional(),

  // Visual
  color: ColorSchema,
  secondaryColor: ColorSchema,
  logo: z.string(),
  bannerSprite: z.string().optional(),

  // Territory
  territoryColor: ColorSchema,
  territoryPattern: z.string().optional(),

  // Vehicles
  vehicleIds: z.array(z.string()).default([]),
  vehicleColorVariants: z.array(ColorSchema).default([]),

  // NPCs
  npcIds: z.array(z.string()).default([]),
  npcColorVariants: z.array(ColorSchema).default([]),

  // Relations
  relations: z
    .record(z.string(), z.enum(["allied", "neutral", "hostile", "war"]))
    .default({}),

  // Ranks
  ranks: z
    .array(
      z.object({
        id: z.number().int().nonnegative(),
        name: z.string(),
        permissions: z.array(z.string()).default([]),
        color: ColorSchema.optional(),
      }),
    )
    .min(1),

  // Missions
  missionIds: z.array(z.string()).default([]),

  // Rewards
  reputationRewards: z.object({
    missionComplete: z.number().int().default(100),
    territoryCapture: z.number().int().default(500),
    playerKill: z.number().int().default(50),
    npcKill: z.number().int().default(10),
  }),

  // Spawning
  spawnZones: z
    .array(
      z.object({
        center: Vec2Schema,
        radius: z.number().positive(),
        weight: z.number().positive().default(1.0),
      }),
    )
    .default([]),
});

export type GangConfig = z.infer<typeof GangConfigSchema>;

// ============================================
// Mission Content
// ============================================

export const MissionObjectiveSchema = z.object({
  id: z.string(),
  type: z.enum([
    "goto",
    "kill",
    "deliver",
    "collect",
    "destroy",
    "escort",
    "survive",
    "steal_vehicle",
    "race",
    "assassinate",
    "defend",
    "hack",
    "photograph",
  ]),
  description: z.string(),
  targetId: z.string().optional(),
  targetCount: z.number().int().positive().default(1),
  position: Vec2Schema.optional(),
  radius: z.number().positive().optional(),
  timeLimit: z.number().positive().optional(),
  optional: z.boolean().default(false),
  hidden: z.boolean().default(false),
});

export const MissionRewardSchema = z.object({
  cash: z.number().int().default(0),
  experience: z.number().int().default(0),
  items: z
    .array(
      z.object({
        itemId: z.string(),
        quantity: z.number().int().positive(),
      }),
    )
    .default([]),
  reputation: z.record(z.string(), z.number().int()).default({}),
  unlocks: z.array(z.string()).default([]),
});

export const MissionConfigSchema = z.object({
  id: IdSchema,
  name: z.string().min(1).max(128),
  description: z.string().max(2000),

  // Giver
  giverType: z.enum(["phone", "npc", "gang", "email", "radio"]),
  giverId: z.string().optional(),
  giverPosition: Vec2Schema.optional(),

  // Requirements
  minLevel: z.number().int().nonnegative().default(0),
  requiredMissions: z.array(z.string()).default([]),
  requiredGangReputation: z.record(z.string(), z.number().int()).default({}),
  requiredItems: z
    .array(
      z.object({
        itemId: z.string(),
        quantity: z.number().int().positive(),
      }),
    )
    .default([]),
  cooldown: z.number().int().nonnegative().default(0), // seconds, 0 = repeatable

  // Structure
  objectives: z.array(MissionObjectiveSchema).min(1),
  failConditions: z
    .array(
      z.object({
        type: z.enum([
          "player_death",
          "target_death",
          "target_lost",
          "time_expired",
          "vehicle_destroyed",
          "wanted_level",
          "area_left",
        ]),
        params: z.record(z.string(), z.unknown()).default({}),
      }),
    )
    .default([]),

  // Rewards
  rewards: MissionRewardSchema,
  failurePenalty: z
    .object({
      cash: z.number().int().default(0),
      reputation: z.record(z.string(), z.number().int()).default({}),
    })
    .optional(),

  // Multiplayer
  minPlayers: z.number().int().positive().default(1),
  maxPlayers: z.number().int().positive().default(4),
  sharedObjectives: z.boolean().default(true),
  sharedRewards: z.boolean().default(true),

  // Difficulty
  difficulty: z
    .enum(["trivial", "easy", "medium", "hard", "very_hard", "impossible"])
    .default("medium"),
  recommendedPlayers: z.number().int().positive().default(1),

  // Location
  startPosition: Vec2Schema.optional(),
  area: z
    .object({
      center: Vec2Schema,
      radius: z.number().positive(),
    })
    .optional(),
});

export type MissionConfig = z.infer<typeof MissionConfigSchema>;

// ============================================
// Shop Content
// ============================================

export const ShopConfigSchema = z.object({
  id: IdSchema,
  name: z.string().min(1).max(64),
  category: z.enum([
    "general",
    "weapon",
    "vehicle",
    "clothing",
    "food",
    "medical",
    "black_market",
    "garage",
  ]),
  description: z.string().max(500).optional(),

  // Visual
  sprite: z.string(),
  iconSprite: z.string(),

  // Inventory
  items: z
    .array(
      z.object({
        itemId: z.string(),
        price: z.number().int().positive(),
        stock: z.number().int().nonnegative().default(-1), // -1 = infinite
        maxStock: z.number().int().positive().optional(),
        restockInterval: z.number().int().nonnegative().default(3600), // seconds
        requiredReputation: z.record(z.string(), z.number().int()).default({}),
        requiredLevel: z.number().int().nonnegative().default(0),
      }),
    )
    .default([]),

  // Buyback
  buybackMultiplier: z.number().min(0).max(1).default(0.5),

  // Location
  position: Vec2Schema,
  interiorMap: z.string().optional(),

  // Hours
  openHour: z.number().int().min(0).max(23).default(0),
  closeHour: z.number().int().min(0).max(24).default(24),
  alwaysOpen: z.boolean().default(true),
});

export type ShopConfig = z.infer<typeof ShopConfigSchema>;

// ============================================
// Map/World Content
// ============================================

export const MapConfigSchema = z.object({
  id: IdSchema,
  name: z.string().min(1).max(64),
  description: z.string().max(1000).optional(),

  // Dimensions
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  chunkSize: z.number().int().positive().default(512),

  // Layers
  layers: z
    .array(
      z.object({
        name: z.string(),
        type: z.enum([
          "terrain",
          "roads",
          "sidewalks",
          "markings",
          "buildings",
          "facades",
          "roofs",
          "shadows",
          "decoration",
          "collision",
          "spawns",
          "traffic_routes",
          "pedestrian_routes",
          "gang_territories",
          "missions",
          "interactions",
          "lighting",
          "water",
          "height",
        ]),
        visible: z.boolean().default(true),
        opacity: z.number().min(0).max(1).default(1),
        tileset: z.string().optional(),
      }),
    )
    .default([]),

  // Spawns
  playerSpawns: z
    .array(
      z.object({
        position: Vec2Schema,
        rotation: z.number().default(0),
        team: z.string().optional(),
      }),
    )
    .min(1),

  vehicleSpawns: z
    .array(
      z.object({
        position: Vec2Schema,
        rotation: z.number().default(0),
        vehicleIds: z.array(z.string()),
        weight: z.number().positive().default(1.0),
      }),
    )
    .default([]),

  npcSpawns: z
    .array(
      z.object({
        position: Vec2Schema,
        npcIds: z.array(z.string()),
        radius: z.number().positive().default(100),
        maxCount: z.number().int().positive().default(5),
        respawnTime: z.number().positive().default(60),
      }),
    )
    .default([]),

  // Gang Territories
  gangTerritories: z
    .array(
      z.object({
        gangId: z.string(),
        polygon: z.array(Vec2Schema).min(3),
        strength: z.number().min(0).max(1).default(0.5),
      }),
    )
    .default([]),

  // Traffic
  trafficRoutes: z
    .array(
      z.object({
        id: z.string(),
        waypoints: z.array(Vec2Schema).min(2),
        speedLimit: z.number().positive().default(50),
        lanes: z.number().int().positive().default(1),
        oneWay: z.boolean().default(false),
        vehicleTypes: z.array(z.string()).default([]),
        spawnRate: z.number().positive().default(1.0),
      }),
    )
    .default([]),

  // Time/Weather
  timeScale: z.number().positive().default(60), // 1 game minute = X real seconds
  dayNightCycle: z.boolean().default(true),
  weatherEnabled: z.boolean().default(true),
  defaultWeather: z
    .enum(["clear", "cloudy", "rain", "storm", "fog", "snow"])
    .default("clear"),

  // Audio
  ambientSound: z.string().optional(),
  musicTracks: z.array(z.string()).default([]),
});

export type MapConfig = z.infer<typeof MapConfigSchema>;

// ============================================
// Building Content
// ============================================

export const BuildingConfigSchema = z.object({
  id: IdSchema,
  name: z.string().min(1).max(64),
  category: z.enum([
    "residential",
    "commercial",
    "industrial",
    "government",
    "landmark",
    "garage",
    "shop",
    "warehouse",
  ]),

  // Visual
  footprint: z.object({
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    floors: z.number().int().positive().default(1),
  }),

  sprites: z.object({
    floor: z.string(),
    facade: z.string().optional(),
    roof: z.string().optional(),
    shadow: z.string().optional(),
  }),

  // Gameplay
  enterable: z.boolean().default(false),
  interiorMap: z.string().optional(),
  collisionMask: z.string().optional(), // bitmap or polygon

  // Features
  hasGarage: z.boolean().default(false),
  garageCapacity: z.number().int().nonnegative().default(0),
  isShop: z.boolean().default(false),
  shopId: z.string().optional(),
  isMissionGiver: z.boolean().default(false),
  missionIds: z.array(z.string()).default([]),

  // Ownership
  purchasable: z.boolean().default(false),
  price: z.number().int().nonnegative().default(0),
  rentIncome: z.number().int().nonnegative().default(0),

  // Gang
  capturable: z.boolean().default(false),
  captureTime: z.number().positive().default(300), // seconds

  // Destruction
  destructible: z.boolean().default(false),
  health: z.number().int().positive().default(10000),
  destructionStages: z.number().int().positive().default(4),
});

export type BuildingConfig = z.infer<typeof BuildingConfigSchema>;

// ============================================
// Content Registry
// ============================================

export const ContentRegistrySchema = z.object({
  version: z.string(),
  vehicles: z.array(VehicleConfigSchema),
  weapons: z.array(WeaponConfigSchema),
  items: z.array(ItemConfigSchema),
  npcs: z.array(NpcConfigSchema),
  gangs: z.array(GangConfigSchema),
  missions: z.array(MissionConfigSchema),
  shops: z.array(ShopConfigSchema),
  maps: z.array(MapConfigSchema),
  buildings: z.array(BuildingConfigSchema),
});

export type ContentRegistry = z.infer<typeof ContentRegistrySchema>;

// ============================================
// Validation Helpers
// ============================================

export function validateVehicleConfig(
  data: unknown,
):
  | { success: true; data: VehicleConfig }
  | { success: false; error: z.ZodError } {
  const result = VehicleConfigSchema.safeParse(data);
  return result.success
    ? { success: true, data: result.data }
    : { success: false, error: result.error };
}

export function validateWeaponConfig(
  data: unknown,
):
  | { success: true; data: WeaponConfig }
  | { success: false; error: z.ZodError } {
  const result = WeaponConfigSchema.safeParse(data);
  return result.success
    ? { success: true, data: result.data }
    : { success: false, error: result.error };
}

export function validateItemConfig(
  data: unknown,
): { success: true; data: ItemConfig } | { success: false; error: z.ZodError } {
  const result = ItemConfigSchema.safeParse(data);
  return result.success
    ? { success: true, data: result.data }
    : { success: false, error: result.error };
}

export function validateNpcConfig(
  data: unknown,
): { success: true; data: NpcConfig } | { success: false; error: z.ZodError } {
  const result = NpcConfigSchema.safeParse(data);
  return result.success
    ? { success: true, data: result.data }
    : { success: false, error: result.error };
}

export function validateGangConfig(
  data: unknown,
): { success: true; data: GangConfig } | { success: false; error: z.ZodError } {
  const result = GangConfigSchema.safeParse(data);
  return result.success
    ? { success: true, data: result.data }
    : { success: false, error: result.error };
}

export function validateMissionConfig(
  data: unknown,
):
  | { success: true; data: MissionConfig }
  | { success: false; error: z.ZodError } {
  const result = MissionConfigSchema.safeParse(data);
  return result.success
    ? { success: true, data: result.data }
    : { success: false, error: result.error };
}

export function validateShopConfig(
  data: unknown,
): { success: true; data: ShopConfig } | { success: false; error: z.ZodError } {
  const result = ShopConfigSchema.safeParse(data);
  return result.success
    ? { success: true, data: result.data }
    : { success: false, error: result.error };
}

export function validateMapConfig(
  data: unknown,
): { success: true; data: MapConfig } | { success: false; error: z.ZodError } {
  const result = MapConfigSchema.safeParse(data);
  return result.success
    ? { success: true, data: result.data }
    : { success: false, error: result.error };
}

export function validateBuildingConfig(
  data: unknown,
):
  | { success: true; data: BuildingConfig }
  | { success: false; error: z.ZodError } {
  const result = BuildingConfigSchema.safeParse(data);
  return result.success
    ? { success: true, data: result.data }
    : { success: false, error: result.error };
}

export function validateContentRegistry(
  data: unknown,
):
  | { success: true; data: ContentRegistry }
  | { success: false; error: z.ZodError } {
  const result = ContentRegistrySchema.safeParse(data);
  return result.success
    ? { success: true, data: result.data }
    : { success: false, error: result.error };
}

// ============================================
// Default Content Examples
// ============================================

export function createDefaultVehicles(): VehicleConfig[] {
  return [
    {
      id: "streetrunner",
      name: "Streetrunner",
      category: "sports",
      description: "A lightweight sports car with excellent handling.",
      spriteSheet: "vehicles/streetrunner.png",
      spriteFrameWidth: 128,
      spriteFrameHeight: 64,
      spriteFrames: 1,
      colorVariants: [
        "#FF0000",
        "#0000FF",
        "#FFFF00",
        "#00FF00",
        "#FFFFFF",
        "#000000",
      ],
      physics: {
        mass: 1100,
        maxSpeed: 220,
        acceleration: 9.5,
        braking: 10.0,
        handling: 0.92,
        wheelbase: 2.4,
        trackWidth: 1.55,
        centerOfMass: { x: 0, y: -0.1 },
        dragCoefficient: 0.28,
        rollingResistance: 0.012,
        maxSteerAngle: Math.PI / 3.2,
        handbrakeForceMultiplier: 3.5,
      },
      health: 800,
      seats: 2,
      seatOffsets: [
        { x: -0.6, y: -0.3 },
        { x: 0.6, y: -0.3 },
      ],
      price: 45000,
      hasSiren: false,
      hasLightbar: false,
      canBeStolen: true,
      fuelCapacity: 60,
      fuelConsumption: 1.2,
      engineSound: "vehicles/engine_sports.wav",
      hornSound: "vehicles/horn_sports.wav",
      damageMultiplier: 1.1,
      explosionRadius: 120,
      explosionDamage: 180,
    },
    {
      id: "hauler",
      name: "Hauler",
      category: "truck",
      description: "Heavy delivery truck. Slow but durable.",
      spriteSheet: "vehicles/hauler.png",
      spriteFrameWidth: 128,
      spriteFrameHeight: 96,
      spriteFrames: 1,
      colorVariants: ["#FFFFFF", "#CCCCCC", "#888888", "#FFAA00"],
      physics: {
        mass: 4500,
        maxSpeed: 130,
        acceleration: 3.5,
        braking: 7.0,
        handling: 0.45,
        wheelbase: 4.2,
        trackWidth: 2.1,
        centerOfMass: { x: 0, y: 0.2 },
        dragCoefficient: 0.55,
        rollingResistance: 0.02,
        maxSteerAngle: Math.PI / 4.5,
        handbrakeForceMultiplier: 2.0,
      },
      health: 2500,
      seats: 2,
      seatOffsets: [
        { x: -0.9, y: -0.8 },
        { x: 0.9, y: -0.8 },
      ],
      price: 28000,
      hasSiren: false,
      hasLightbar: false,
      canBeStolen: true,
      fuelCapacity: 150,
      fuelConsumption: 2.5,
      engineSound: "vehicles/engine_truck.wav",
      hornSound: "vehicles/horn_truck.wav",
      damageMultiplier: 0.7,
      explosionRadius: 200,
      explosionDamage: 300,
    },
    {
      id: "interceptor",
      name: "Interceptor",
      category: "police",
      description: "Police pursuit vehicle. Fast and durable.",
      spriteSheet: "vehicles/interceptor.png",
      spriteFrameWidth: 128,
      spriteFrameHeight: 64,
      spriteFrames: 1,
      colorVariants: ["#0000AA", "#FFFFFF"],
      physics: {
        mass: 1400,
        maxSpeed: 210,
        acceleration: 8.5,
        braking: 9.5,
        handling: 0.88,
        wheelbase: 2.7,
        trackWidth: 1.6,
        centerOfMass: { x: 0, y: -0.05 },
        dragCoefficient: 0.3,
        rollingResistance: 0.013,
        maxSteerAngle: Math.PI / 3.3,
        handbrakeForceMultiplier: 3.0,
      },
      health: 1200,
      seats: 4,
      seatOffsets: [
        { x: -0.7, y: -0.4 },
        { x: 0.7, y: -0.4 },
        { x: -0.7, y: 0.5 },
        { x: 0.7, y: 0.5 },
      ],
      price: 0,
      hasSiren: true,
      hasLightbar: true,
      canBeStolen: true,
      fuelCapacity: 80,
      fuelConsumption: 1.1,
      engineSound: "vehicles/engine_police.wav",
      hornSound: "vehicles/horn_police.wav",
      sirenSound: "vehicles/siren_police.wav",
      damageMultiplier: 0.9,
      explosionRadius: 140,
      explosionDamage: 200,
    },
  ];
}

export function createDefaultWeapons(): WeaponConfig[] {
  return [
    {
      id: "fists",
      name: "Fists",
      category: "melee",
      description: "Your bare hands. Always available.",
      sprite: "weapons/fists.png",
      iconSprite: "ui/icons/fists.png",
      damage: 10,
      range: 48,
      fireRate: 1.5,
      reloadTime: 0,
      magazineSize: 1,
      maxAmmo: 999,
      spread: 0,
      recoil: 0,
      knockback: 50,
      ammoType: "none",
      ammoPerPickup: 0,
      price: 0,
      ammoPrice: 0,
      fireSound: "weapons/punch.wav",
      dryFireSound: "weapons/punch_miss.wav",
      muzzleFlashScale: 1.0,
      screenShake: 0,
      tracerChance: 0,
    },
    {
      id: "pistol_9mm",
      name: "9mm Pistol",
      category: "pistol",
      description: "Standard issue semi-automatic pistol.",
      sprite: "weapons/pistol_9mm.png",
      iconSprite: "ui/icons/pistol_9mm.png",
      muzzleFlashSprite: "effects/muzzle_pistol.png",
      projectileSprite: "projectiles/bullet_9mm.png",
      damage: 25,
      range: 300,
      fireRate: 8,
      reloadTime: 2.0,
      magazineSize: 15,
      maxAmmo: 150,
      spread: 2,
      recoil: 15,
      knockback: 100,
      ammoType: "ammo_9mm",
      ammoPerPickup: 30,
      price: 500,
      ammoPrice: 50,
      fireSound: "weapons/pistol_9mm.wav",
      reloadSound: "weapons/reload_pistol.wav",
      dryFireSound: "weapons/dryfire_pistol.wav",
      muzzleFlashScale: 0.8,
      screenShake: 2,
      tracerColor: "#FFFF00",
      tracerChance: 0.3,
    },
    {
      id: "smg_mp5",
      name: "MP5",
      category: "smg",
      description: "Compact submachine gun. High rate of fire.",
      sprite: "weapons/smg_mp5.png",
      iconSprite: "ui/icons/smg_mp5.png",
      muzzleFlashSprite: "effects/muzzle_smg.png",
      projectileSprite: "projectiles/bullet_9mm.png",
      damage: 20,
      range: 250,
      fireRate: 15,
      reloadTime: 2.5,
      magazineSize: 30,
      maxAmmo: 300,
      spread: 5,
      recoil: 8,
      knockback: 50,
      ammoType: "ammo_9mm",
      ammoPerPickup: 60,
      price: 2500,
      ammoPrice: 50,
      fireSound: "weapons/smg_mp5.wav",
      reloadSound: "weapons/reload_smg.wav",
      dryFireSound: "weapons/dryfire_smg.wav",
      muzzleFlashScale: 1.0,
      screenShake: 3,
      tracerColor: "#FFFF00",
      tracerChance: 0.5,
    },
    {
      id: "shotgun_pump",
      name: "Pump Shotgun",
      category: "shotgun",
      description: "Devastating at close range. 8 pellets per shot.",
      sprite: "weapons/shotgun_pump.png",
      iconSprite: "ui/icons/shotgun_pump.png",
      muzzleFlashSprite: "effects/muzzle_shotgun.png",
      projectileSprite: "projectiles/pellet.png",
      damage: 12, // per pellet
      range: 120,
      fireRate: 1.2,
      reloadTime: 3.5,
      magazineSize: 8,
      maxAmmo: 80,
      spread: 15,
      recoil: 40,
      knockback: 300,
      ammoType: "ammo_12ga",
      ammoPerPickup: 16,
      price: 1800,
      ammoPrice: 80,
      fireSound: "weapons/shotgun_pump.wav",
      reloadSound: "weapons/reload_shotgun.wav",
      dryFireSound: "weapons/dryfire_shotgun.wav",
      muzzleFlashScale: 1.5,
      screenShake: 8,
      tracerColor: "#FFAA00",
      tracerChance: 0.8,
    },
    {
      id: "rifle_ak",
      name: "AK-47",
      category: "rifle",
      description: "Reliable assault rifle. High damage, moderate recoil.",
      sprite: "weapons/rifle_ak.png",
      iconSprite: "ui/icons/rifle_ak.png",
      muzzleFlashSprite: "effects/muzzle_rifle.png",
      projectileSprite: "projectiles/bullet_762.png",
      damage: 35,
      range: 400,
      fireRate: 10,
      reloadTime: 2.8,
      magazineSize: 30,
      maxAmmo: 300,
      spread: 3,
      recoil: 20,
      knockback: 150,
      ammoType: "ammo_762",
      ammoPerPickup: 60,
      price: 4000,
      ammoPrice: 100,
      fireSound: "weapons/rifle_ak.wav",
      reloadSound: "weapons/reload_rifle.wav",
      dryFireSound: "weapons/dryfire_rifle.wav",
      muzzleFlashScale: 1.2,
      screenShake: 5,
      tracerColor: "#FF8800",
      tracerChance: 0.4,
    },
  ];
}

export function createDefaultItems(): ItemConfig[] {
  return [
    {
      id: "health_pack_small",
      name: "Small Health Pack",
      category: "consumable",
      description: "Restores 25 health.",
      sprite: "items/health_small.png",
      iconSprite: "ui/icons/health_small.png",
      rarity: "common",
      maxStack: 10,
      weight: 0.2,
      consumable: {
        effect: "health",
        value: 25,
        cooldown: 2,
      },
      buyPrice: 50,
      sellPrice: 20,
      tradable: true,
      droppable: true,
      destroyOnUse: true,
    },
    {
      id: "health_pack_large",
      name: "Large Health Pack",
      category: "consumable",
      description: "Restores 75 health.",
      sprite: "items/health_large.png",
      iconSprite: "ui/icons/health_large.png",
      rarity: "uncommon",
      maxStack: 5,
      weight: 0.5,
      consumable: {
        effect: "health",
        value: 75,
        cooldown: 5,
      },
      buyPrice: 200,
      sellPrice: 80,
      tradable: true,
      droppable: true,
      destroyOnUse: true,
    },
    {
      id: "armor_vest",
      name: "Body Armor",
      category: "armor",
      description: "Provides 50 armor points.",
      sprite: "items/armor_vest.png",
      iconSprite: "ui/icons/armor_vest.png",
      rarity: "uncommon",
      maxStack: 3,
      weight: 2.0,
      consumable: {
        effect: "armor",
        value: 50,
        cooldown: 10,
      },
      buyPrice: 500,
      sellPrice: 200,
      tradable: true,
      droppable: true,
      destroyOnUse: true,
    },
    {
      id: "ammo_9mm",
      name: "9mm Ammo Box",
      category: "ammo",
      description: "30 rounds of 9mm ammunition.",
      sprite: "items/ammo_9mm.png",
      iconSprite: "ui/icons/ammo_9mm.png",
      rarity: "common",
      maxStack: 5,
      weight: 0.3,
      buyPrice: 50,
      sellPrice: 20,
      tradable: true,
      droppable: true,
      destroyOnUse: false,
    },
    {
      id: "ammo_12ga",
      name: "12 Gauge Shells",
      category: "ammo",
      description: "16 shells of 12 gauge ammunition.",
      sprite: "items/ammo_12ga.png",
      iconSprite: "ui/icons/ammo_12ga.png",
      rarity: "common",
      maxStack: 5,
      weight: 0.5,
      buyPrice: 80,
      sellPrice: 30,
      tradable: true,
      droppable: true,
      destroyOnUse: false,
    },
    {
      id: "ammo_762",
      name: "7.62mm Ammo Box",
      category: "ammo",
      description: "60 rounds of 7.62mm ammunition.",
      sprite: "items/ammo_762.png",
      iconSprite: "ui/icons/ammo_762.png",
      rarity: "common",
      maxStack: 5,
      weight: 0.8,
      buyPrice: 100,
      sellPrice: 40,
      tradable: true,
      droppable: true,
      destroyOnUse: false,
    },
  ];
}

export function createDefaultGangs(): GangConfig[] {
  return [
    {
      id: "syndicate",
      name: "The Syndicate",
      tag: "SYN",
      description:
        "Organized crime syndicate controlling the downtown district. Ruthless and professional.",
      color: "#8B0000",
      secondaryColor: "#FFD700",
      logo: "gangs/syndicate_logo.png",
      bannerSprite: "gangs/syndicate_banner.png",
      territoryColor: "#8B0000",
      vehicleIds: ["streetrunner", "hauler"],
      vehicleColorVariants: ["#8B0000", "#000000"],
      npcIds: ["gangster_syndicate"],
      npcColorVariants: ["#8B0000"],
      relations: {
        vipers: "hostile",
        triads: "neutral",
      },
      ranks: [
        { id: 0, name: "Associate", permissions: [], color: "#AAAAAA" },
        { id: 1, name: "Soldier", permissions: ["invite"], color: "#8B0000" },
        {
          id: 2,
          name: "Capo",
          permissions: ["invite", "kick", "promote", "territory"],
          color: "#CC0000",
        },
        {
          id: 3,
          name: "Underboss",
          permissions: [
            "invite",
            "kick",
            "promote",
            "demote",
            "territory",
            "motd",
          ],
          color: "#FF0000",
        },
        {
          id: 4,
          name: "Don",
          permissions: [
            "invite",
            "kick",
            "promote",
            "demote",
            "disband",
            "territory",
            "motd",
            "settings",
          ],
          color: "#FFD700",
        },
      ],
      missionIds: ["syndicate_1", "syndicate_2", "syndicate_3"],
      reputationRewards: {
        missionComplete: 150,
        territoryCapture: 750,
        playerKill: 75,
        npcKill: 15,
      },
      spawnZones: [
        { center: { x: 1000, y: 1000 }, radius: 500, weight: 1.0 },
        { center: { x: 1500, y: 1200 }, radius: 400, weight: 0.8 },
      ],
    },
    {
      id: "vipers",
      name: "The Vipers",
      tag: "VIP",
      description:
        "Street gang controlling the industrial sector. Aggressive and territorial.",
      color: "#006400",
      secondaryColor: "#FFFF00",
      logo: "gangs/vipers_logo.png",
      bannerSprite: "gangs/vipers_banner.png",
      territoryColor: "#006400",
      vehicleIds: ["interceptor", "hauler"],
      vehicleColorVariants: ["#006400", "#00FF00"],
      npcIds: ["gangster_vipers"],
      npcColorVariants: ["#006400", "#00FF00"],
      relations: {
        syndicate: "hostile",
        triads: "hostile",
      },
      ranks: [
        { id: 0, name: "Prospect", permissions: [], color: "#444444" },
        { id: 1, name: "Member", permissions: ["invite"], color: "#00AA00" },
        {
          id: 2,
          name: "Lieutenant",
          permissions: ["invite", "kick", "promote", "territory"],
          color: "#00CC00",
        },
        {
          id: 3,
          name: "Vice President",
          permissions: [
            "invite",
            "kick",
            "promote",
            "demote",
            "territory",
            "motd",
          ],
          color: "#00FF00",
        },
        {
          id: 4,
          name: "President",
          permissions: [
            "invite",
            "kick",
            "promote",
            "demote",
            "disband",
            "territory",
            "motd",
            "settings",
          ],
          color: "#FFFF00",
        },
      ],
      missionIds: ["vipers_1", "vipers_2", "vipers_3"],
      reputationRewards: {
        missionComplete: 150,
        territoryCapture: 750,
        playerKill: 75,
        npcKill: 15,
      },
      spawnZones: [
        { center: { x: 3000, y: 2000 }, radius: 600, weight: 1.0 },
        { center: { x: 3500, y: 2500 }, radius: 500, weight: 0.8 },
      ],
    },
    {
      id: "triads",
      name: "Golden Dragon Triad",
      tag: "GDT",
      description:
        "Ancient organization controlling the harbor district. Disciplined and secretive.",
      color: "#FF0000",
      secondaryColor: "#000000",
      logo: "gangs/triads_logo.png",
      bannerSprite: "gangs/triads_banner.png",
      territoryColor: "#FF0000",
      vehicleIds: ["streetrunner", "interceptor"],
      vehicleColorVariants: ["#FF0000", "#000000", "#FFD700"],
      npcIds: ["gangster_triads"],
      npcColorVariants: ["#FF0000", "#000000"],
      relations: {
        syndicate: "neutral",
        vipers: "hostile",
      },
      ranks: [
        { id: 0, name: "Hangaround", permissions: [], color: "#888888" },
        { id: 1, name: "49er", permissions: ["invite"], color: "#AA0000" },
        {
          id: 2,
          name: "Red Pole",
          permissions: ["invite", "kick", "promote", "territory"],
          color: "#CC0000",
        },
        {
          id: 3,
          name: "White Paper Fan",
          permissions: [
            "invite",
            "kick",
            "promote",
            "demote",
            "territory",
            "motd",
          ],
          color: "#FF0000",
        },
        {
          id: 4,
          name: "Dragon Head",
          permissions: [
            "invite",
            "kick",
            "promote",
            "demote",
            "disband",
            "territory",
            "motd",
            "settings",
          ],
          color: "#FFD700",
        },
      ],
      missionIds: ["triads_1", "triads_2", "triads_3"],
      reputationRewards: {
        missionComplete: 150,
        territoryCapture: 750,
        playerKill: 75,
        npcKill: 15,
      },
      spawnZones: [
        { center: { x: 5000, y: 500 }, radius: 500, weight: 1.0 },
        { center: { x: 5500, y: 800 }, radius: 400, weight: 0.8 },
      ],
    },
  ];
}

export function createDefaultMissions(): MissionConfig[] {
  return [
    {
      id: "tutorial_1",
      name: "Welcome to Crime City",
      description: "Learn the basics of movement, combat, and vehicle theft.",
      giverType: "phone",
      giverId: "tutorial_contact",
      minLevel: 0,
      requiredMissions: [],
      requiredGangReputation: {},
      requiredItems: [],
      cooldown: 0,
      objectives: [
        {
          id: "move",
          type: "goto",
          description: "Move to the marked location",
          targetCount: 1,
          position: { x: 1100, y: 1100 },
          radius: 50,
          optional: false,
          hidden: false,
        },
        {
          id: "steal_car",
          type: "steal_vehicle",
          description: "Steal a parked vehicle",
          targetCount: 1,
          optional: false,
          hidden: false,
        },
        {
          id: "drive",
          type: "goto",
          description: "Drive to the garage",
          targetCount: 1,
          position: { x: 1300, y: 1300 },
          radius: 100,
          optional: false,
          hidden: false,
        },
      ],
      failConditions: [],
      rewards: {
        cash: 1000,
        experience: 500,
        items: [],
        reputation: {},
        unlocks: ["basic_weapons_shop"],
      },
      failurePenalty: { cash: 0, reputation: {} },
      minPlayers: 1,
      maxPlayers: 1,
      sharedObjectives: true,
      sharedRewards: true,
      difficulty: "trivial",
      recommendedPlayers: 1,
    },
    {
      id: "syndicate_1",
      name: "Protection Money",
      description:
        "Collect protection money from businesses in Syndicate territory.",
      giverType: "gang",
      giverId: "syndicate",
      minLevel: 5,
      requiredMissions: ["tutorial_1"],
      requiredGangReputation: { syndicate: 100 },
      requiredItems: [],
      cooldown: 3600,
      objectives: [
        {
          id: "collect_1",
          type: "collect",
          description: "Collect from Tony's Diner",
          targetCount: 1,
          position: { x: 1150, y: 1150 },
          radius: 30,
          optional: false,
          hidden: false,
        },
        {
          id: "collect_2",
          type: "collect",
          description: "Collect from Luigi's Auto",
          targetCount: 1,
          position: { x: 1250, y: 1050 },
          radius: 30,
          optional: false,
          hidden: false,
        },
        {
          id: "collect_3",
          type: "collect",
          description: "Collect from Mario's Bar",
          targetCount: 1,
          position: { x: 1050, y: 1250 },
          radius: 30,
          optional: false,
          hidden: false,
        },
        {
          id: "return",
          type: "deliver",
          description: "Return to the Syndicate HQ",
          targetCount: 1,
          position: { x: 1000, y: 1000 },
          radius: 50,
          optional: false,
          hidden: false,
        },
      ],
      failConditions: [
        { type: "player_death", params: {} },
        { type: "wanted_level", params: { level: 4 } },
      ],
      rewards: {
        cash: 5000,
        experience: 2000,
        items: [{ itemId: "health_pack_large", quantity: 2 }],
        reputation: { syndicate: 500 },
        unlocks: [],
      },
      failurePenalty: { cash: 500, reputation: { syndicate: -200 } },
      minPlayers: 1,
      maxPlayers: 2,
      sharedObjectives: true,
      sharedRewards: true,
      difficulty: "easy",
      recommendedPlayers: 1,
    },
  ];
}

export function createDefaultShops(): ShopConfig[] {
  return [
    {
      id: "gun_shop_basic",
      name: "Ammu-Nation",
      category: "weapon",
      description: "Your one-stop shop for personal defense.",
      sprite: "shops/gun_shop.png",
      iconSprite: "ui/icons/gun_shop.png",
      items: [
        {
          itemId: "pistol_9mm",
          price: 500,
          stock: 10,
          restockInterval: 1800,
          requiredReputation: {},
          requiredLevel: 0,
        },
        {
          itemId: "smg_mp5",
          price: 2500,
          stock: 5,
          restockInterval: 3600,
          requiredLevel: 10,
          requiredReputation: {},
        },
        {
          itemId: "shotgun_pump",
          price: 1800,
          stock: 5,
          restockInterval: 3600,
          requiredLevel: 8,
          requiredReputation: {},
        },
        {
          itemId: "rifle_ak",
          price: 4000,
          stock: 3,
          restockInterval: 7200,
          requiredLevel: 20,
          requiredReputation: {},
        },
        {
          itemId: "ammo_9mm",
          price: 50,
          stock: 50,
          restockInterval: 600,
          requiredReputation: {},
          requiredLevel: 0,
        },
        {
          itemId: "ammo_12ga",
          price: 80,
          stock: 30,
          restockInterval: 600,
          requiredReputation: {},
          requiredLevel: 0,
        },
        {
          itemId: "ammo_762",
          price: 100,
          stock: 20,
          restockInterval: 600,
          requiredLevel: 15,
          requiredReputation: {},
        },
        {
          itemId: "armor_vest",
          price: 500,
          stock: 10,
          restockInterval: 1800,
          requiredReputation: {},
          requiredLevel: 0,
        },
      ],
      buybackMultiplier: 0.4,
      position: { x: 1200, y: 1200 },
      openHour: 8,
      closeHour: 22,
      alwaysOpen: false,
    },
    {
      id: "vehicle_shop_civilian",
      name: "Auto Expo",
      category: "vehicle",
      description: "New and used vehicles for the discerning driver.",
      sprite: "shops/vehicle_shop.png",
      iconSprite: "ui/icons/vehicle_shop.png",
      items: [
        {
          itemId: "streetrunner",
          price: 45000,
          stock: 2,
          restockInterval: 7200,
          requiredLevel: 15,
          requiredReputation: {},
        },
        {
          itemId: "hauler",
          price: 28000,
          stock: 3,
          restockInterval: 7200,
          requiredLevel: 10,
          requiredReputation: {},
        },
      ],
      buybackMultiplier: 0.6,
      position: { x: 2000, y: 2000 },
      openHour: 9,
      closeHour: 19,
      alwaysOpen: false,
    },
    {
      id: "general_store",
      name: "24/7 Convenience",
      category: "general",
      description: "Open all night. Snacks, drinks, and essentials.",
      sprite: "shops/convenience.png",
      iconSprite: "ui/icons/convenience.png",
      items: [
        {
          itemId: "health_pack_small",
          price: 50,
          stock: 20,
          restockInterval: 300,
          requiredReputation: {},
          requiredLevel: 0,
        },
        {
          itemId: "health_pack_large",
          price: 200,
          stock: 10,
          restockInterval: 600,
          requiredReputation: {},
          requiredLevel: 0,
        },
      ],
      buybackMultiplier: 0.5,
      position: { x: 1100, y: 1100 },
      openHour: 0,
      closeHour: 24,
      alwaysOpen: true,
    },
  ];
}

export function createDefaultMap(): MapConfig {
  return {
    id: "crime_city",
    name: "Crime City",
    description: "A sprawling metropolis of crime and opportunity.",
    width: 8192,
    height: 8192,
    chunkSize: 512,
    layers: [
      {
        name: "terrain",
        type: "terrain",
        visible: true,
        opacity: 1,
        tileset: "tilesets/terrain.tsx",
      },
      {
        name: "water",
        type: "water",
        visible: true,
        opacity: 1,
        tileset: "tilesets/water.tsx",
      },
      {
        name: "roads",
        type: "roads",
        visible: true,
        opacity: 1,
        tileset: "tilesets/roads.tsx",
      },
      {
        name: "sidewalks",
        type: "sidewalks",
        visible: true,
        opacity: 1,
        tileset: "tilesets/sidewalks.tsx",
      },
      {
        name: "markings",
        type: "markings",
        visible: true,
        opacity: 1,
        tileset: "tilesets/markings.tsx",
      },
      {
        name: "buildings",
        type: "buildings",
        visible: true,
        opacity: 1,
        tileset: "tilesets/buildings.tsx",
      },
      {
        name: "facades",
        type: "facades",
        visible: true,
        opacity: 1,
        tileset: "tilesets/facades.tsx",
      },
      {
        name: "roofs",
        type: "roofs",
        visible: true,
        opacity: 1,
        tileset: "tilesets/roofs.tsx",
      },
      {
        name: "shadows",
        type: "shadows",
        visible: true,
        opacity: 0.5,
        tileset: "tilesets/shadows.tsx",
      },
      {
        name: "decoration",
        type: "decoration",
        visible: true,
        opacity: 1,
        tileset: "tilesets/decoration.tsx",
      },
      { name: "collision", type: "collision", visible: false, opacity: 0.3 },
      { name: "spawns", type: "spawns", visible: false, opacity: 1 },
      {
        name: "traffic_routes",
        type: "traffic_routes",
        visible: false,
        opacity: 1,
      },
      {
        name: "pedestrian_routes",
        type: "pedestrian_routes",
        visible: false,
        opacity: 1,
      },
      {
        name: "gang_territories",
        type: "gang_territories",
        visible: false,
        opacity: 1,
      },
      { name: "missions", type: "missions", visible: false, opacity: 1 },
      {
        name: "interactions",
        type: "interactions",
        visible: false,
        opacity: 1,
      },
      { name: "lighting", type: "lighting", visible: true, opacity: 1 },
      { name: "height", type: "height", visible: false, opacity: 1 },
    ],
    playerSpawns: [
      { position: { x: 1024, y: 1024 }, rotation: 0 },
      { position: { x: 2048, y: 1024 }, rotation: 0 },
      { position: { x: 3072, y: 1024 }, rotation: 0 },
      { position: { x: 4096, y: 1024 }, rotation: 0 },
      { position: { x: 5120, y: 1024 }, rotation: 0 },
    ],
    vehicleSpawns: [
      {
        position: { x: 1100, y: 1100 },
        rotation: 0,
        vehicleIds: ["streetrunner", "hauler"],
        weight: 1.0,
      },
      {
        position: { x: 1500, y: 1500 },
        rotation: Math.PI / 2,
        vehicleIds: ["streetrunner"],
        weight: 0.8,
      },
      {
        position: { x: 3000, y: 2000 },
        rotation: Math.PI,
        vehicleIds: ["interceptor", "hauler"],
        weight: 1.0,
      },
      {
        position: { x: 5000, y: 500 },
        rotation: -Math.PI / 2,
        vehicleIds: ["streetrunner", "interceptor"],
        weight: 1.0,
      },
    ],
    npcSpawns: [
      {
        position: { x: 1200, y: 1200 },
        npcIds: ["civilian_1", "civilian_2"],
        radius: 200,
        maxCount: 10,
        respawnTime: 30,
      },
      {
        position: { x: 3000, y: 2000 },
        npcIds: ["gangster_vipers"],
        radius: 300,
        maxCount: 8,
        respawnTime: 60,
      },
      {
        position: { x: 5000, y: 500 },
        npcIds: ["gangster_triads"],
        radius: 300,
        maxCount: 8,
        respawnTime: 60,
      },
    ],
    gangTerritories: [
      {
        gangId: "syndicate",
        polygon: [
          { x: 800, y: 800 },
          { x: 1800, y: 800 },
          { x: 1800, y: 1800 },
          { x: 800, y: 1800 },
        ],
        strength: 0.8,
      },
      {
        gangId: "vipers",
        polygon: [
          { x: 2800, y: 1800 },
          { x: 3800, y: 1800 },
          { x: 3800, y: 2800 },
          { x: 2800, y: 2800 },
        ],
        strength: 0.7,
      },
      {
        gangId: "triads",
        polygon: [
          { x: 4800, y: 300 },
          { x: 5800, y: 300 },
          { x: 5800, y: 1300 },
          { x: 4800, y: 1300 },
        ],
        strength: 0.9,
      },
    ],
    trafficRoutes: [
      {
        id: "main_st_ns",
        waypoints: [
          { x: 1000, y: 0 },
          { x: 1000, y: 8192 },
        ],
        speedLimit: 60,
        lanes: 2,
        oneWay: false,
        vehicleTypes: ["streetrunner", "hauler"],
        spawnRate: 0.5,
      },
      {
        id: "main_st_ew",
        waypoints: [
          { x: 0, y: 1000 },
          { x: 8192, y: 1000 },
        ],
        speedLimit: 60,
        lanes: 2,
        oneWay: false,
        vehicleTypes: ["streetrunner", "hauler"],
        spawnRate: 0.5,
      },
      {
        id: "highway_ns",
        waypoints: [
          { x: 4096, y: 0 },
          { x: 4096, y: 8192 },
        ],
        speedLimit: 120,
        lanes: 3,
        oneWay: false,
        vehicleTypes: ["streetrunner", "interceptor"],
        spawnRate: 0.3,
      },
      {
        id: "industrial_loop",
        waypoints: [
          { x: 2800, y: 1800 },
          { x: 3800, y: 1800 },
          { x: 3800, y: 2800 },
          { x: 2800, y: 2800 },
        ],
        speedLimit: 40,
        lanes: 1,
        oneWay: true,
        vehicleTypes: ["hauler"],
        spawnRate: 0.2,
      },
    ],
    timeScale: 60,
    dayNightCycle: true,
    weatherEnabled: true,
    defaultWeather: "clear",
    ambientSound: "ambient/city_day.wav",
    musicTracks: ["music/city_1.ogg", "music/city_2.ogg", "music/city_3.ogg"],
  };
}

export function createDefaultBuildings(): BuildingConfig[] {
  return [
    {
      id: "residential_small",
      name: "Apartment Building",
      category: "residential",
      footprint: { width: 64, height: 64, floors: 3 },
      sprites: {
        floor: "buildings/residential_floor.png",
        facade: "buildings/residential_facade.png",
        roof: "buildings/residential_roof.png",
        shadow: "buildings/residential_shadow.png",
      },
      enterable: true,
      interiorMap: "interiors/apartment.tmx",
      collisionMask: "",
      hasGarage: false,
      garageCapacity: 0,
      isShop: false,
      shopId: "",
      isMissionGiver: false,
      missionIds: [],
      purchasable: true,
      price: 50000,
      rentIncome: 500,
      capturable: false,
      captureTime: 300,
      destructible: false,
      health: 10000,
      destructionStages: 4,
    },
    {
      id: "commercial_office",
      name: "Office Tower",
      category: "commercial",
      footprint: { width: 96, height: 96, floors: 10 },
      sprites: {
        floor: "buildings/office_floor.png",
        facade: "buildings/office_facade.png",
        roof: "buildings/office_roof.png",
        shadow: "buildings/office_shadow.png",
      },
      enterable: true,
      interiorMap: "interiors/office.tmx",
      collisionMask: "",
      hasGarage: false,
      garageCapacity: 0,
      isShop: false,
      shopId: "",
      isMissionGiver: false,
      missionIds: [],
      purchasable: true,
      price: 500000,
      rentIncome: 5000,
      capturable: true,
      captureTime: 600,
      destructible: false,
      health: 10000,
      destructionStages: 4,
    },
    {
      id: "warehouse",
      name: "Warehouse",
      category: "warehouse",
      footprint: { width: 128, height: 128, floors: 1 },
      sprites: {
        floor: "buildings/warehouse_floor.png",
        facade: "buildings/warehouse_facade.png",
        roof: "buildings/warehouse_roof.png",
        shadow: "buildings/warehouse_shadow.png",
      },
      enterable: true,
      interiorMap: "interiors/warehouse.tmx",
      collisionMask: "",
      hasGarage: true,
      garageCapacity: 4,
      isShop: false,
      shopId: "",
      isMissionGiver: false,
      missionIds: [],
      purchasable: true,
      price: 150000,
      rentIncome: 2000,
      capturable: true,
      captureTime: 300,
      destructible: true,
      health: 5000,
      destructionStages: 3,
    },
    {
      id: "police_station",
      name: "Police Station",
      category: "government",
      footprint: { width: 128, height: 96, floors: 2 },
      sprites: {
        floor: "buildings/police_floor.png",
        facade: "buildings/police_facade.png",
        roof: "buildings/police_roof.png",
        shadow: "buildings/police_shadow.png",
      },
      enterable: true,
      interiorMap: "interiors/police.tmx",
      collisionMask: "",
      hasGarage: false,
      garageCapacity: 0,
      isShop: false,
      shopId: "",
      isMissionGiver: true,
      missionIds: ["police_1", "police_2"],
      purchasable: false,
      price: 0,
      rentIncome: 0,
      capturable: false,
      captureTime: 300,
      destructible: false,
      health: 10000,
      destructionStages: 4,
    },
    {
      id: "hospital",
      name: "City Hospital",
      category: "government",
      footprint: { width: 128, height: 128, floors: 3 },
      sprites: {
        floor: "buildings/hospital_floor.png",
        facade: "buildings/hospital_facade.png",
        roof: "buildings/hospital_roof.png",
        shadow: "buildings/hospital_shadow.png",
      },
      enterable: true,
      interiorMap: "interiors/hospital.tmx",
      collisionMask: "",
      hasGarage: false,
      garageCapacity: 0,
      isShop: false,
      shopId: "",
      isMissionGiver: false,
      missionIds: [],
      purchasable: false,
      price: 0,
      rentIncome: 0,
      capturable: false,
      captureTime: 300,
      destructible: false,
      health: 10000,
      destructionStages: 4,
    },
  ];
}

export function createFullContentRegistry(): ContentRegistry {
  return {
    version: "0.1.0",
    vehicles: createDefaultVehicles(),
    weapons: createDefaultWeapons(),
    items: createDefaultItems(),
    npcs: [],
    gangs: createDefaultGangs(),
    missions: createDefaultMissions(),
    shops: createDefaultShops(),
    maps: [createDefaultMap()],
    buildings: createDefaultBuildings(),
  };
}

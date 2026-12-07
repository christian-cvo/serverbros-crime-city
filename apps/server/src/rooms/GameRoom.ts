// Game Room - Main gameplay simulation room (Colyseus state-based)

import { Room, Client } from 'colyseus';
import { Schema, MapSchema, type } from '@colyseus/schema';
import { createLogger } from '../monitoring/logger.js';
import { getDatabase, schema } from '../database/index.js';
import { config } from '../configuration/index.js';
import { validateClientMessage, createServerMessage, PlayerInput } from '@serverbros/protocol';
import { simulateCharacter, simulateVehicle, createVehicleState, createDefaultVehicleConfig, VehiclePhysicsState, CharacterPhysicsState, PhysicsWorld, createPhysicsWorld, physicsWorldAddBody, physicsWorldRemoveBody, physicsWorldStep, COLLISION_GROUPS, COLLISION_MASKS, createBoxBody, vec2, AABB, aabbFromCenterSize } from '@serverbros/physics';
import { GAME_CONSTANTS, isBlockedTile, isInsideIsoWorld, isWallBetweenWorld, isoWorldToTile } from '@serverbros/shared';
import { registerSession, unregisterSession } from '../stats.js';
import { v4 as uuidv4 } from 'uuid';
import { sql } from 'drizzle-orm';

const logger = createLogger('game-room');

// Combat tuning (server authoritative)
const PISTOL_DAMAGE = 18;
const PISTOL_COOLDOWN_MS = 110;
const PISTOL_MAG = 12;
const RELOAD_MS = 1300;
const SHOT_RANGE = 850;
const HIT_RADIUS = 22;
const RESPAWN_MS = 4500;
const BULLET_SPEED = 1500; // px/s
const HEADSHOT_RADIUS = 9;
const HEADSHOT_MULTIPLIER = 2;
const BULLET_SUBSTEP = 10; // px per collision probe

interface Bullet {
  id: number;
  ownerId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  travelled: number;
  damage: number;
}

/** Rooms that are currently alive, for /api/v1/rooms. */
export const liveGames = new Map<string, { roomId: string; sessions: Set<string>; players: Set<string> }>();

// ============================================
// Colyseus State Schema
// ============================================

class NetworkVec2 extends Schema {
  @type('number') x: number = 0;
  @type('number') y: number = 0;
}

class NetworkPlayer extends Schema {
  @type('string') id: string = '';
  @type('string') username: string = '';
  @type('string') characterName: string = '';
  @type('string') skinId: string = 'default';
  @type('number') health: number = 100;
  @type('number') armor: number = 0;
  @type('number') stamina: number = 100;
  @type('number') cash: number = 0;
  @type('number') bank: number = 0;
  @type('number') wantedLevel: number = 0;
  @type('string') gangId: string = '';
  @type('number') gangRank: number = 0;
  @type('boolean') isInVehicle: boolean = false;
  @type('string') currentVehicleId: string = '';
  @type('number') vehicleSeat: number = 0;
  @type('string') animationState: string = 'idle';
  @type(NetworkVec2) position = new NetworkVec2();
  @type(NetworkVec2) velocity = new NetworkVec2();
  @type('number') rotation: number = 0;
  @type('number') angularVelocity: number = 0;
  @type(NetworkVec2) aimDirection = new NetworkVec2();
  @type('boolean') dead: boolean = false;
  @type('number') lastInputSequence: number = 0;
  @type('number') ping: number = 0;
}

class NetworkVehicle extends Schema {
  @type('string') id: string = '';
  @type('string') vehicleTypeId: string = '';
  @type('string') ownerId: string = '';
  @type('number') health: number = 1000;
  @type('number') fuel: number = 100;
  @type('number') maxHealth: number = 1000;
  @type('number') maxFuel: number = 100;
  @type('boolean') locked: boolean = false;
  @type('boolean') engineRunning: boolean = false;
  @type('boolean') lightsOn: boolean = false;
  @type('boolean') sirenOn: boolean = false;
  @type('string') damageState: string = 'pristine';
  @type(NetworkVec2) position = new NetworkVec2();
  @type(NetworkVec2) velocity = new NetworkVec2();
  @type('number') rotation: number = 0;
  @type('number') angularVelocity: number = 0;
  @type('number') steerAngle: number = 0;
}

class NetworkNpc extends Schema {
  @type('string') id: string = '';
  @type('string') npcTypeId: string = '';
  @type('string') behaviorState: string = 'idle';
  @type('number') health: number = 100;
  @type('string') gangId: string = '';
  @type('boolean') isAggressive: boolean = false;
  @type(NetworkVec2) position = new NetworkVec2();
  @type(NetworkVec2) velocity = new NetworkVec2();
  @type('number') rotation: number = 0;
}

class GameState extends Schema {
  @type({ map: NetworkPlayer }) players = new MapSchema<NetworkPlayer>();
  @type({ map: NetworkVehicle }) vehicles = new MapSchema<NetworkVehicle>();
  @type({ map: NetworkNpc }) npcs = new MapSchema<NetworkNpc>();
  @type('number') serverTime: number = Date.now();
  @type('number') tickNumber: number = 0;
  @type('number') timeOfDay: number = 12;
  @type('string') weather: string = 'clear';
}

export class GameRoom extends Room<GameState> {
  private db = getDatabase();
  private physicsWorld: PhysicsWorld = createPhysicsWorld();
  private playerPhysics = new Map<string, CharacterPhysicsState>();
  private vehiclePhysics = new Map<string, VehiclePhysicsState>();
  private playerInputs = new Map<string, PlayerInput[]>();
  private clientPlayers = new Map<string, string>(); // sessionId -> characterId
  private lastSnapshotAt = 0;
  private combat = new Map<string, { lastShotAt: number; ammo: number; reloadUntil: number }>();
  private deathAt = new Map<string, number>();
  private bullets: Bullet[] = [];
  private nextBulletId = 1;
  private lastTickTime = 0;
  private tickAccumulator = 0;
  private frameCount = 0;

  private interestRadius = GAME_CONSTANTS.INTEREST_RADIUS;
  private vehicleInterestRadius = GAME_CONSTANTS.INTEREST_RADIUS_VEHICLE;

  onCreate(options: any) {
    logger.info('Game room created', { options });

    liveGames.set(this.roomId, { roomId: this.roomId, sessions: new Set(), players: new Set() });

    this.setState(new GameState());
    this.state.timeOfDay = 12;
    this.state.weather = 'clear';

    this.addWorldBoundaries();

    this.setSimulationInterval((dt) => this.gameLoop(dt), 1000 / config.TICK_RATE);

    this.onMessage('*', (client: Client, type: string | number, message: any) => this.handleMessage(client, type as string, message));
  }

  onJoin(client: Client, options: any) {
    registerSession(client.sessionId);
    liveGames.get(this.roomId)?.sessions.add(client.sessionId);
    logger.debug('Client joined game room', { sessionId: client.sessionId, options });

    if (options.characterId) {
      this.spawnPlayer(client, options.characterId);
    }
  }

  onLeave(client: Client, consented: boolean) {
    unregisterSession(client.sessionId);
    liveGames.get(this.roomId)?.sessions.delete(client.sessionId);
    logger.debug('Client left game room', { sessionId: client.sessionId, consented });
    this.despawnPlayer(client);
  }

  onDispose() {
    liveGames.delete(this.roomId);
    logger.info('Game room disposed');
    this.saveAllPlayers();
  }

  private gameLoop(dtMs: number) {
    const fixedDt = 1 / config.TICK_RATE;
    // setSimulationInterval hands us MILLISECONDS; feeding them to a
    // seconds-based accumulator ran the simulation ~1000x too fast (players
    // travelled 200,000 px/s and the position overflowed the world)
    this.tickAccumulator += Math.min(dtMs / 1000, 0.25);

    let steps = 0;
    while (this.tickAccumulator >= fixedDt && steps < 4) {
      this.fixedUpdate(fixedDt);
      this.tickAccumulator -= fixedDt;
      steps += 1;
    }
    if (steps === 4) this.tickAccumulator = 0;

    this.state.serverTime = Date.now();
    this.state.tickNumber++;
    this.frameCount++;

    // 10 Hz authoritative player list: mirrors the schema, but as a plain
    // message so a client never misses a player because of a schema patch
    if (this.state.serverTime - this.lastSnapshotAt >= 100) {
      this.lastSnapshotAt = this.state.serverTime;
      this.broadcastSnapshot();
    }
  }

  private broadcastSnapshot() {
    const players: Array<{ id: string; name: string; model: string; x: number; y: number; aim: number; animation: string; hp: number; armor: number; dead: boolean; wanted: number }> = [];
    for (const [id, p] of this.state.players) {
      players.push({
        id,
        name: p.characterName || p.username || 'Spieler',
        model: p.skinId || 'default',
        x: Math.round(p.position.x * 100) / 100,
        y: Math.round(p.position.y * 100) / 100,
        aim: p.rotation,
        animation: p.animationState,
        hp: p.health,
        armor: p.armor,
        dead: p.dead,
        wanted: p.wantedLevel,
      });
    }
    this.broadcast('world_snapshot', { serverTime: this.state.serverTime, players });
  }

  private fixedUpdate(dt: number) {
    physicsWorldStep(this.physicsWorld, dt);

    for (const [playerId, physics] of this.playerPhysics) {
      const player = this.state.players.get(playerId);
      if (!player || player.isInVehicle || player.dead) continue;

      const input = this.getLatestInput(playerId);
      if (input) {
        physics.moveInput = input.move ? { x: input.move.x, y: input.move.y } : { x: 0, y: 0 };
        physics.isSprinting = input.actions?.sprint || false;
      }

      const newPhysics = simulateCharacter(physics, dt);

      // buildings block their footprint tiles - enforced here, not only in the
      // client, so a modified client cannot walk through a house
      const walkable = (x: number, y: number): boolean => {
        const tile = isoWorldToTile(x, y);
        return !isBlockedTile(tile.gx, tile.gy);
      };
      if (!walkable(newPhysics.position.x, newPhysics.position.y)) {
        const slideX = walkable(newPhysics.position.x, physics.position.y);
        const slideY = walkable(physics.position.x, newPhysics.position.y);
        if (slideX) {
          newPhysics.position.y = physics.position.y;
          newPhysics.velocity.y = 0;
        } else if (slideY) {
          newPhysics.position.x = physics.position.x;
          newPhysics.velocity.x = 0;
        } else {
          newPhysics.position = { x: physics.position.x, y: physics.position.y };
          newPhysics.velocity = { x: 0, y: 0 };
        }
      }

      const body = this.physicsWorld.bodies.get(`player_${playerId}`);
      if (body) {
        body.position = newPhysics.position;
        body.velocity = newPhysics.velocity;
      }

      player.position.x = newPhysics.position.x;
      player.position.y = newPhysics.position.y;
      player.velocity.x = newPhysics.velocity.x;
      player.velocity.y = newPhysics.velocity.y;
      player.animationState = this.getAnimationState(newPhysics);

      this.playerPhysics.set(playerId, newPhysics);
    }

    for (const [vehicleId, physics] of this.vehiclePhysics) {
      const vehicle = this.state.vehicles.get(vehicleId);
      if (!vehicle) continue;

      const driverSeat = this.getDriverSeat(vehicleId);
      if (driverSeat) {
        const input = this.getLatestInput(driverSeat);
        if (input) {
          physics.throttle = input.actions?.attack ? 1 : (input.move?.y || 0);
          physics.brake = input.actions?.secondary ? 1 : 0;
          physics.handbrake = input.actions?.handbrake || false;
          physics.steerAngle = input.move?.x || 0;
        }
      }

      const newPhysics = simulateVehicle(physics, dt);

      const body = this.physicsWorld.bodies.get(`vehicle_${vehicleId}`);
      if (body) {
        body.position = newPhysics.position;
        body.velocity = newPhysics.velocity;
        body.rotation = newPhysics.rotation;
        body.angularVelocity = newPhysics.angularVelocity;
      }

      vehicle.position.x = newPhysics.position.x;
      vehicle.position.y = newPhysics.position.y;
      vehicle.velocity.x = newPhysics.velocity.x;
      vehicle.velocity.y = newPhysics.velocity.y;
      vehicle.rotation = newPhysics.rotation;
      vehicle.angularVelocity = newPhysics.angularVelocity;
      vehicle.steerAngle = newPhysics.steerAngle;

      this.vehiclePhysics.set(vehicleId, newPhysics);
    }

    this.updateBullets(dt);
    this.updateNpcs(dt);
    this.updateTimeOfDay(dt);
    this.updateRespawns();
  }

  private updateRespawns() {
    const now = Date.now();
    for (const [id, player] of this.state.players) {
      if (!player.dead) continue;
      const diedAt = this.deathAt.get(id) ?? now;
      if (now - diedAt < RESPAWN_MS) continue;

      player.dead = false;
      player.health = 100;
      player.armor = 0;
      player.position.x = GAME_CONSTANTS.SPAWN_X + (Math.random() * 40 - 20);
      player.position.y = GAME_CONSTANTS.SPAWN_Y + (Math.random() * 40 - 20);

      const physics = this.playerPhysics.get(id);
      if (physics) {
        physics.position = { x: player.position.x, y: player.position.y };
        physics.velocity = { x: 0, y: 0 };
      }
      const body = this.physicsWorld.bodies.get(`player_${id}`);
      if (body) {
        body.position = { x: player.position.x, y: player.position.y };
        body.velocity = { x: 0, y: 0 };
      }
      this.combat.set(id, { lastShotAt: 0, ammo: PISTOL_MAG, reloadUntil: 0 });
      this.deathAt.delete(id);
      logger.info('Player respawned', { characterId: id });
    }
  }

  /**
   * Authoritative projectiles: the client only reports the aim angle. The
   * server spawns a bullet, travels it with the simulation and resolves the
   * hit (including wall cover) a few frames later.
   */
  private handleShoot(client: Client, angle: number) {
    const characterId = this.clientPlayers.get(client.sessionId);
    if (!characterId) return;

    const shooter = this.state.players.get(characterId);
    if (!shooter || shooter.dead) return;

    const now = Date.now();
    const state = this.combat.get(characterId) ?? { lastShotAt: 0, ammo: PISTOL_MAG, reloadUntil: 0 };

    if (state.reloadUntil > now) return;
    if (now - state.lastShotAt < PISTOL_COOLDOWN_MS) return;

    if (state.ammo <= 0) {
      state.reloadUntil = now + RELOAD_MS;
      state.ammo = PISTOL_MAG;
      this.combat.set(characterId, state);
      return;
    }

    state.lastShotAt = now;
    state.ammo -= 1;
    this.combat.set(characterId, state);

    const ox = shooter.position.x;
    const oy = shooter.position.y;
    const dirX = Math.cos(angle);
    const dirY = Math.sin(angle);

    this.bullets.push({
      id: this.nextBulletId++,
      ownerId: characterId,
      x: ox,
      y: oy,
      vx: dirX * BULLET_SPEED,
      vy: dirY * BULLET_SPEED,
      travelled: 0,
      damage: PISTOL_DAMAGE,
    });

    // visual tracer stops at the first wall so nobody draws through a house
    let endX = ox + dirX * SHOT_RANGE;
    let endY = oy + dirY * SHOT_RANGE;
    for (let d = 20; d <= SHOT_RANGE; d += 14) {
      const tx = ox + dirX * d;
      const ty = oy + dirY * d;
      const tile = isoWorldToTile(tx, ty);
      if (isBlockedTile(tile.gx, tile.gy)) {
        endX = tx;
        endY = ty;
        break;
      }
    }

    this.broadcast('shot', { shooterId: characterId, x0: ox, y0: oy, x1: endX, y1: endY, hitId: null });
  }

  private updateBullets(dt: number) {
    for (let i = this.bullets.length - 1; i >= 0; i -= 1) {
      const bullet = this.bullets[i];
      const speed = Math.hypot(bullet.vx, bullet.vy);
      const travel = speed * dt;

      // 1500 px/s at 30 Hz is 50 px per tick - larger than the 22 px hit radius,
      // so step in <=10 px slices or bullets tunnel straight through a player
      const subSteps = Math.max(1, Math.ceil(travel / BULLET_SUBSTEP));
      const subDt = dt / subSteps;
      let finished = false;

      for (let step = 0; step < subSteps && !finished; step += 1) {
        const nextX = bullet.x + bullet.vx * subDt;
        const nextY = bullet.y + bullet.vy * subDt;

        if (isWallBetweenWorld(bullet.x, bullet.y, nextX, nextY)) {
          this.broadcast('impact', { x: nextX, y: nextY, hitId: null });
          finished = true;
          break;
        }

        const target = this.findBulletTarget(bullet, nextX, nextY);
        if (target) {
          this.resolveBulletHit(bullet, target.victimId, target.headshot);
          this.broadcast('impact', { x: nextX, y: nextY, hitId: target.victimId });
          finished = true;
          break;
        }

        bullet.x = nextX;
        bullet.y = nextY;
        bullet.travelled += speed * subDt;

        if (bullet.travelled >= SHOT_RANGE) {
          this.broadcast('impact', { x: bullet.x, y: bullet.y, hitId: null });
          finished = true;
          break;
        }
      }

      if (finished) this.bullets.splice(i, 1);
    }
  }

  private findBulletTarget(bullet: Bullet, x: number, y: number): { victimId: string; headshot: boolean } | null {
    const dirLength = Math.hypot(bullet.vx, bullet.vy) || 1;
    const ux = bullet.vx / dirLength;
    const uy = bullet.vy / dirLength;

    for (const [otherId, other] of this.state.players) {
      if (otherId === bullet.ownerId || other.dead) continue;
      const dx = other.position.x - x;
      const dy = other.position.y - y;
      if (Math.hypot(dx, dy) > HIT_RADIUS) continue;
      // a bullet that passes through the centre counts as a headshot
      const perpendicular = Math.abs(-dx * uy + dy * ux);
      return { victimId: otherId, headshot: perpendicular < HEADSHOT_RADIUS };
    }
    return null;
  }

  private resolveBulletHit(bullet: Bullet, victimId: string, headshot: boolean) {
    const victim = this.state.players.get(victimId);
    if (!victim) return;

    let damage = bullet.damage * (headshot ? HEADSHOT_MULTIPLIER : 1);
    if (victim.armor > 0) {
      const absorbed = Math.min(victim.armor, damage * 0.6);
      victim.armor = Math.max(0, Math.round(victim.armor - absorbed));
      damage -= absorbed;
    }
    damage = Math.max(1, Math.round(damage));
    victim.health = Math.max(0, victim.health - damage);

    for (const c of this.clients) {
      if (this.clientPlayers.get(c.sessionId) !== bullet.ownerId) continue;
      c.send('hit', { victimId, damage, headshot });
      break;
    }

    if (victim.health <= 0) {
      victim.dead = true;
      this.deathAt.set(victimId, Date.now());
      const shooter = this.state.players.get(bullet.ownerId);
      if (shooter) shooter.wantedLevel = Math.min(5, shooter.wantedLevel + 1);
      this.broadcast('kill', {
        killerId: bullet.ownerId,
        victimId,
        victimName: victim.characterName || victim.username || 'Spieler',
      });
      logger.info('Player killed', { killer: bullet.ownerId, victim: victimId, headshot });
    }
  }

  private async spawnPlayer(client: Client, characterId: string) {
    try {
      const character = this.db.select().from(schema.characters).where(sql`${schema.characters.id} = ${characterId}`).get();
      if (!character) {
        logger.error('Character not found', { characterId });
        return;
      }

      const user = this.db.select().from(schema.users).where(sql`${schema.users.id} = ${character.userId}`).get();
      if (!user) {
        logger.error('User not found for character', { characterId, userId: character.userId });
        return;
      }

      const player = new NetworkPlayer();
      player.id = characterId;
      player.username = user.username;
      player.characterName = character.name;
      player.skinId = character.skinId;
      player.health = character.health;
      player.armor = character.armor;
      player.stamina = character.stamina;
      player.cash = character.cash;
      player.bank = character.bank;
      player.wantedLevel = character.wantedLevel;
      player.gangId = character.gangId || '';
      player.gangRank = character.gangRank;
      // the map changed twice; stored coordinates from older builds (or from a
      // bad schema decode) can be millions - clamp them back into the world
      const atOrigin = character.positionX === 0 && character.positionY === 0;
      const spawnTile = isoWorldToTile(character.positionX, character.positionY);
      const inWall = isBlockedTile(spawnTile.gx, spawnTile.gy);
      const badPos = atOrigin || inWall || !isInsideIsoWorld(character.positionX, character.positionY);
      player.position.x = badPos ? GAME_CONSTANTS.SPAWN_X : character.positionX;
      player.position.y = badPos ? GAME_CONSTANTS.SPAWN_Y : character.positionY;
      player.rotation = character.rotation;
      player.aimDirection.x = Math.cos(character.rotation);
      player.aimDirection.y = Math.sin(character.rotation);
      player.lastInputSequence = 0;

      this.state.players.set(characterId, player);
      this.clientPlayers.set(client.sessionId, characterId);
      liveGames.get(this.roomId)?.players.add(characterId);

      const physics: CharacterPhysicsState = {
        position: { x: player.position.x, y: player.position.y },
        velocity: { x: 0, y: 0 },
        onGround: true,
        moveInput: { x: 0, y: 0 },
        isSprinting: false,
        maxSpeed: GAME_CONSTANTS.PLAYER_WALK_SPEED,
      };
      this.playerPhysics.set(characterId, physics);

      const body = createBoxBody(`player_${characterId}`, 'dynamic', { x: player.position.x, y: player.position.y }, 16, 16, 80);
      body.collisionGroup = COLLISION_GROUPS.PLAYER;
      body.collisionMask = COLLISION_MASKS.PLAYER;
      body.userData = { characterId };
      physicsWorldAddBody(this.physicsWorld, body, aabbFromCenterSize(body.position, { x: 16, y: 16 }));

      // Send welcome message directly to client
      client.send('welcome', createServerMessage({
        type: 'welcome',
        protocolVersion: 1,
        serverName: config.SERVER_NAME,
        serverTime: Date.now(),
        tickRate: config.TICK_RATE,
        maxPlayers: config.MAX_PLAYERS,
        mapName: config.MAP_NAME,
        mapWidth: GAME_CONSTANTS.WORLD_WIDTH,
        mapHeight: GAME_CONSTANTS.WORLD_HEIGHT,
        chunkSize: GAME_CONSTANTS.CHUNK_SIZE,
        playerId: characterId,
        sessionId: client.sessionId,
      }));

      client.send('sync_complete', createServerMessage({
        type: 'sync_complete',
        playerId: characterId,
        serverTime: Date.now(),
      }));

      logger.info('Player spawned', { characterId, username: user.username });

    } catch (error) {
      logger.error('Failed to spawn player', { error, characterId });
    }
  }

  private despawnPlayer(client: Client) {
    const characterId = this.clientPlayers.get(client.sessionId);
    if (!characterId) return;

    this.savePlayer(characterId);

    this.state.players.delete(characterId);
    this.playerPhysics.delete(characterId);
    this.playerInputs.delete(characterId);
    const body = this.physicsWorld.bodies.get(`player_${characterId}`);
    if (body) {
      physicsWorldRemoveBody(this.physicsWorld, `player_${characterId}`, aabbFromCenterSize(body.position, { x: 16, y: 16 }));
    }

    this.clientPlayers.delete(client.sessionId);
    liveGames.get(this.roomId)?.players.delete(characterId);

    logger.info('Player despawned', { characterId, sessionId: client.sessionId });
  }

  private saveAllPlayers() {
    for (const [id, player] of this.state.players) {
      this.savePlayer(id);
    }
  }

  private savePlayer(characterId: string) {
    const player = this.state.players.get(characterId);
    const physics = this.playerPhysics.get(characterId);
    if (!player || !physics) return;

    const saveX = isInsideIsoWorld(player.position.x, player.position.y) ? player.position.x : GAME_CONSTANTS.SPAWN_X;
    const saveY = isInsideIsoWorld(player.position.x, player.position.y) ? player.position.y : GAME_CONSTANTS.SPAWN_Y;
    this.db.update(schema.characters).set({
      positionX: saveX,
      positionY: saveY,
      rotation: player.rotation,
      health: player.health,
      armor: player.armor,
      stamina: player.stamina,
      cash: player.cash,
      bank: player.bank,
      wantedLevel: player.wantedLevel,
      updatedAt: new Date(),
    }).where(sql`${schema.characters.id} = ${characterId}`).run();
  }

  private spawnVehicle(vehicleTypeId: string, position: { x: number; y: number }, rotation = 0, ownerId?: string) {
    const vehicleId = uuidv4();
    const vConfig = createDefaultVehicleConfig();

    const vehicle = new NetworkVehicle();
    vehicle.id = vehicleId;
    vehicle.vehicleTypeId = vehicleTypeId;
    vehicle.ownerId = ownerId || '';
    vehicle.health = vConfig.maxSpeed * 5;
    vehicle.maxHealth = vehicle.health;
    vehicle.fuel = 100;
    vehicle.maxFuel = 100;
    vehicle.position.x = position.x;
    vehicle.position.y = position.y;
    vehicle.rotation = rotation;

    this.state.vehicles.set(vehicleId, vehicle);

    const physics = createVehicleState(vConfig, position, rotation);
    this.vehiclePhysics.set(vehicleId, physics);

    const body = createBoxBody(`vehicle_${vehicleId}`, 'dynamic', position, vConfig.trackWidth * 0.5, vConfig.wheelbase * 0.5, vConfig.mass / (vConfig.trackWidth * vConfig.wheelbase));
    body.collisionGroup = COLLISION_GROUPS.VEHICLE;
    body.collisionMask = COLLISION_MASKS.VEHICLE;
    body.userData = { vehicleId, vehicleTypeId };
    physicsWorldAddBody(this.physicsWorld, body, aabbFromCenterSize(body.position, { x: vConfig.trackWidth * 0.5, y: vConfig.wheelbase * 0.5 }));

    return vehicleId;
  }

  private despawnVehicle(vehicleId: string) {
    const vehicle = this.state.vehicles.get(vehicleId);
    if (!vehicle) return;

    const body = this.physicsWorld.bodies.get(`vehicle_${vehicleId}`);
    if (body) {
      physicsWorldRemoveBody(this.physicsWorld, vehicleId, aabbFromCenterSize(body.position, { x: 16, y: 16 }));
    }

    this.vehiclePhysics.delete(vehicleId);
    this.state.vehicles.delete(vehicleId);
  }

  private spawnNpc(npcTypeId: string, position: { x: number; y: number }) {
    const npcId = uuidv4();
    const npc = new NetworkNpc();
    npc.id = npcId;
    npc.npcTypeId = npcTypeId;
    npc.position.x = position.x;
    npc.position.y = position.y;
    npc.health = 100;

    this.state.npcs.set(npcId, npc);
    return npcId;
  }

  private updateNpcs(dt: number) {
    for (const [id, npc] of this.state.npcs) {
      if (Math.random() < 0.01) {
        npc.velocity.x = (Math.random() - 0.5) * 50;
        npc.velocity.y = (Math.random() - 0.5) * 50;
      }

      npc.position.x += npc.velocity.x * dt;
      npc.position.y += npc.velocity.y * dt;
      npc.velocity.x *= 0.95;
      npc.velocity.y *= 0.95;
    }
  }

  private addWorldBoundaries() {
    const halfWidth = GAME_CONSTANTS.WORLD_WIDTH / 2;
    const halfHeight = GAME_CONSTANTS.WORLD_HEIGHT / 2;
    const thickness = 100;

    const walls = [
      { x: 0, y: -halfHeight - thickness/2, w: GAME_CONSTANTS.WORLD_WIDTH, h: thickness },
      { x: 0, y: halfHeight + thickness/2, w: GAME_CONSTANTS.WORLD_WIDTH, h: thickness },
      { x: -halfWidth - thickness/2, y: 0, w: thickness, h: GAME_CONSTANTS.WORLD_HEIGHT },
      { x: halfWidth + thickness/2, y: 0, w: thickness, h: GAME_CONSTANTS.WORLD_HEIGHT },
    ];

    for (const wall of walls) {
      const body = createBoxBody(`wall_${wall.x}_${wall.y}`, 'static', { x: wall.x, y: wall.y }, wall.w / 2, wall.h / 2, 0);
      body.collisionGroup = COLLISION_GROUPS.WORLD;
      body.collisionMask = COLLISION_MASKS.PLAYER | COLLISION_MASKS.VEHICLE | COLLISION_MASKS.NPC;
      physicsWorldAddBody(this.physicsWorld, body, aabbFromCenterSize(body.position, { x: wall.w / 2, y: wall.h / 2 }));
    }
  }

  private updateTimeOfDay(dt: number) {
    if (!config.DAY_NIGHT_CYCLE) return;

    const dayLengthMs = 24 * 60 * 60 * 1000 / config.TICK_RATE;
    this.state.timeOfDay = (this.state.timeOfDay + dt / dayLengthMs * 24) % 24;

    if (this.state.tickNumber % (config.TICK_RATE * 60) === 0) {
      // Time updates are automatic via state sync
    }
  }

  private handleMessage(client: Client, type: string, message: any) {
    const validated = validateClientMessage({ type, ...message });
    if (!validated.success) {
      logger.warn('Invalid client message', { sessionId: client.sessionId, type, error: validated.error });
      return;
    }

    const msg = validated.data;

    switch (msg.type) {
      case 'input':
        this.handleInput(client, msg.payload);
        break;
      case 'shoot':
        this.handleShoot(client, msg.angle);
        break;
      case 'chat':
        this.handleChat(client, msg.channel, msg.message, msg.targetId);
        break;
      case 'interact':
        this.handleInteract(client, msg.targetId, msg.action);
        break;
      case 'enter_vehicle':
        this.handleEnterVehicle(client, msg.vehicleId, msg.preferredSeat);
        break;
      case 'exit_vehicle':
        this.handleExitVehicle(client);
        break;
      case 'vehicle_input':
        this.handleVehicleInput(client, msg.vehicleId, msg);
        break;
      case 'inventory_action':
        this.handleInventoryAction(client, msg.action, msg.itemId, msg.targetSlot, msg.quantity);
        break;
      case 'mission_action':
        this.handleMissionAction(client, msg.action, msg.missionId, msg.objectiveIndex, msg.data);
        break;
      case 'ping':
        client.send('pong', createServerMessage({
          type: 'pong',
          clientTimestamp: msg.timestamp,
          serverTimestamp: Date.now(),
        }));
        break;
      default:
        logger.debug('Unhandled game message', { type: msg.type });
    }
  }

  private handleInput(client: Client, input: PlayerInput) {
    // route by session: the old loop took the first player in the map and
    // applied every client's input to them, so only one player ever moved
    const characterId = this.clientPlayers.get(client.sessionId);
    if (!characterId) return;

    const player = this.state.players.get(characterId);
    if (!player) return;

    player.lastInputSequence = input.sequence;

    if (!this.playerInputs.has(characterId)) {
      this.playerInputs.set(characterId, []);
    }
    const inputs = this.playerInputs.get(characterId)!;
    inputs.push(input);
    if (inputs.length > 60) inputs.shift();

    if (input.aim) {
      player.aimDirection.x = input.aim.x;
      player.aimDirection.y = input.aim.y;
      player.rotation = Math.atan2(input.aim.y, input.aim.x);
    }
  }

  private getLatestInput(playerId: string): PlayerInput | null {
    const inputs = this.playerInputs.get(playerId);
    if (!inputs || inputs.length === 0) return null;
    const latest = inputs[inputs.length - 1];
    // stale inputs are how a throttled background tab keeps walking forever:
    // the server treats anything older than 400ms as "no movement"
    if (Date.now() - latest.timestamp > 400) return null;
    return latest;
  }

  private getDriverSeat(vehicleId: string): string | null {
    for (const [id, player] of this.state.players) {
      if (player.isInVehicle && player.currentVehicleId === vehicleId && player.vehicleSeat === 0) {
        return id;
      }
    }
    return null;
  }

  private handleChat(client: Client, channel: string, message: string, targetId?: string) {
    let senderId = '';
    let senderName = '';
    for (const [id, player] of this.state.players) {
      senderId = id;
      senderName = player.characterName;
      break;
    }

    // Broadcast chat via direct message
    this.broadcast('chat', createServerMessage({
      type: 'chat',
      channel: channel as any,
      senderId: senderId || null,
      senderName,
      message,
      timestamp: Date.now(),
    }));

    if (senderId) {
      this.db.insert(schema.chatLogs).values({
        id: uuidv4(),
        characterId: senderId,
        channel: channel as any,
        message,
        targetId: targetId || null,
        createdAt: new Date(),
      }).run();
    }
  }

  private handleInteract(client: Client, targetId: string, action: string) {
    logger.debug('Interaction', { targetId, action });
  }

  private handleEnterVehicle(client: Client, vehicleId: string, preferredSeat?: number) {
    const vehicle = this.state.vehicles.get(vehicleId);
    if (!vehicle) return;

    let playerId = '';
    for (const [id, player] of this.state.players) {
      playerId = id;
      break;
    }

    if (!playerId) return;
    const player = this.state.players.get(playerId)!;

    const seat = preferredSeat ?? 0;
    if (seat === 0 && vehicle.ownerId && vehicle.ownerId !== playerId) {
      if (vehicle.locked) {
        client.send('notification', createServerMessage({
          type: 'notification',
          level: 'warning',
          title: 'Vehicle Locked',
          message: 'This vehicle is locked.',
          duration: 3000,
        }));
        return;
      }
    }

    player.isInVehicle = true;
    player.currentVehicleId = vehicleId;
    player.vehicleSeat = seat;

    const playerBody = this.physicsWorld.bodies.get(`player_${playerId}`);
    if (playerBody) {
      physicsWorldRemoveBody(this.physicsWorld, playerId, aabbFromCenterSize(playerBody.position, { x: 16, y: 16 }));
    }

    logger.debug('Player entered vehicle', { playerId, vehicleId, seat });
  }

  private handleExitVehicle(client: Client) {
    let playerId = '';
    for (const [id, player] of this.state.players) {
      if (player.isInVehicle) {
        playerId = id;
        break;
      }
    }

    if (!playerId) return;
    const player = this.state.players.get(playerId)!;
    const vehicleId = player.currentVehicleId;

    player.isInVehicle = false;
    player.currentVehicleId = '';
    player.vehicleSeat = 0;

    const vehicle = this.state.vehicles.get(vehicleId);
    if (vehicle) {
      const exitPos = { x: vehicle.position.x + Math.cos(vehicle.rotation) * 2, y: vehicle.position.y + Math.sin(vehicle.rotation) * 2 };

      const body = createBoxBody(`player_${playerId}`, 'dynamic', exitPos, 16, 16, 80);
      body.collisionGroup = COLLISION_GROUPS.PLAYER;
      body.collisionMask = COLLISION_MASKS.PLAYER;
      body.userData = { characterId: playerId };
      physicsWorldAddBody(this.physicsWorld, body, aabbFromCenterSize(body.position, { x: 16, y: 16 }));

      const physics = this.playerPhysics.get(playerId);
      if (physics) {
        physics.position = exitPos;
        physics.velocity = { x: 0, y: 0 };
      }

      player.position.x = exitPos.x;
      player.position.y = exitPos.y;
    }

    logger.debug('Player exited vehicle', { playerId, vehicleId });
  }

  private handleVehicleInput(client: Client, vehicleId: string, input: any) {
    const vehicle = this.state.vehicles.get(vehicleId);
    if (!vehicle) return;

    const driverId = this.getDriverSeat(vehicleId);
    if (!driverId) return;

    const physics = this.vehiclePhysics.get(vehicleId);
    if (physics) {
      physics.throttle = input.throttle;
      physics.brake = input.brake;
      physics.handbrake = input.handbrake;
      physics.steerAngle = input.steering;
    }
  }

  private handleInventoryAction(client: Client, action: string, itemId: string, targetSlot?: number, quantity?: number) {
    logger.debug('Inventory action', { action, itemId, targetSlot, quantity });
  }

  private handleMissionAction(client: Client, action: string, missionId: string, objectiveIndex?: number, data?: any) {
    logger.debug('Mission action', { action, missionId, objectiveIndex, data });
  }

  private getAnimationState(physics: CharacterPhysicsState): string {
    const speed = Math.hypot(physics.velocity.x, physics.velocity.y);
    if (speed < 0.5) return 'idle';
    if (physics.isSprinting) return 'sprint';
    if (speed > physics.maxSpeed * 0.7) return 'run';
    return 'walk';
  }
}
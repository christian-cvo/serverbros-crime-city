// Game Room - Main gameplay simulation room

import { Room, Client } from 'colyseus';
import { Schema, MapSchema, ArraySchema, type } from '@colyseus/schema';
import { createLogger } from '../monitoring/logger.js';
import { getDatabase, schema } from '../database/index.js';
import { config } from '../configuration/index.js';
import { validateClientMessage, ClientMessage, ServerMessage, createServerMessage, PlayerInput } from '@serverbros/protocol';
import { simulateCharacter, simulateVehicle, createVehicleState, createDefaultVehicleConfig, VehiclePhysicsState, CharacterPhysicsState, PhysicsWorld, createPhysicsWorld, physicsWorldAddBody, physicsWorldRemoveBody, physicsWorldStep, COLLISION_GROUPS, COLLISION_MASKS, createBoxBody, vec2, AABB, aabbFromCenterSize } from '@serverbros/physics';
import { GAME_CONSTANTS } from '@serverbros/shared';
import { v4 as uuidv4 } from 'uuid';

const logger = createLogger('game-room');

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
  @type('number') timeOfDay: number = 12; // 0-24
  @type('string') weather: string = 'clear';
}

export class GameRoom extends Room<GameState> {
  private db = getDatabase();
  private physicsWorld: PhysicsWorld;
  private playerPhysics = new Map<string, CharacterPhysicsState>();
  private vehiclePhysics = new Map<string, VehiclePhysicsState>();
  private playerInputs = new Map<string, PlayerInput[]>();
  private lastTickTime = 0;
  private tickAccumulator = 0;
  private frameCount = 0;

  // Interest management
  private interestRadius = GAME_CONSTANTS.INTEREST_RADIUS;
  private vehicleInterestRadius = GAME_CONSTANTS.INTEREST_RADIUS_VEHICLE;

  onCreate(options: any) {
    logger.info('Game room created', { options });

    this.setState(new GameState());
    this.state.timeOfDay = 12;
    this.state.weather = 'clear';

    // Initialize physics world
    this.physicsWorld = createPhysicsWorld();

    // Add static world boundaries
    this.addWorldBoundaries();

    // Set tick rate
    this.setSimulationInterval((dt) => this.gameLoop(dt), 1000 / config.TICK_RATE);

    // Handle messages
    this.onMessage('*', (client, type, message) => this.handleMessage(client, type, message));
  }

  onJoin(client: Client, options: any) {
    logger.debug('Client joined game room', { sessionId: client.sessionId, options });

    // Character should be passed via options or auth
    if (options.characterId) {
      this.spawnPlayer(client, options.characterId);
    }
  }

  onLeave(client: Client, consented: boolean) {
    logger.debug('Client left game room', { sessionId: client.sessionId, consented });
    this.despawnPlayer(client);
  }

  onDispose() {
    logger.info('Game room disposed');
    this.saveAllPlayers();
  }

  // ============================================
  // Game Loop
  // ============================================

  private gameLoop(dt: number) {
    const fixedDt = 1 / config.TICK_RATE;
    this.tickAccumulator += dt;

    while (this.tickAccumulator >= fixedDt) {
      this.fixedUpdate(fixedDt);
      this.tickAccumulator -= fixedDt;
    }

    // Interpolation alpha for rendering
    const interpolationAlpha = this.tickAccumulator / fixedDt;

    // Send state updates to clients
    this.broadcastState(interpolationAlpha);

    this.state.tickNumber++;
    this.frameCount++;
  }

  private fixedUpdate(dt: number) {
    // Step physics
    physicsWorldStep(this.physicsWorld, dt);

    // Update player physics
    for (const [playerId, physics] of this.playerPhysics) {
      const player = this.state.players.get(playerId);
      if (!player || player.isInVehicle) continue;

      const input = this.getLatestInput(playerId);
      if (input) {
        physics.moveInput = input.move ? { x: input.move.x, y: input.move.y } : { x: 0, y: 0 };
        physics.isSprinting = input.actions?.sprint || false;
      }

      const newPhysics = simulateCharacter(physics, dt);

      // Update physics body
      const body = this.physicsWorld.bodies.get(`player_${playerId}`);
      if (body) {
        body.position = newPhysics.position;
        body.velocity = newPhysics.velocity;
      }

      // Update network state
      player.position.x = newPhysics.position.x;
      player.position.y = newPhysics.position.y;
      player.velocity.x = newPhysics.velocity.x;
      player.velocity.y = newPhysics.velocity.y;
      player.animationState = this.getAnimationState(newPhysics);

      this.playerPhysics.set(playerId, newPhysics);
    }

    // Update vehicle physics
    for (const [vehicleId, physics] of this.vehiclePhysics) {
      const vehicle = this.state.vehicles.get(vehicleId);
      if (!vehicle) continue;

      // Get driver input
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

      // Update physics body
      const body = this.physicsWorld.bodies.get(`vehicle_${vehicleId}`);
      if (body) {
        body.position = newPhysics.position;
        body.velocity = newPhysics.velocity;
        body.rotation = newPhysics.rotation;
        body.angularVelocity = newPhysics.angularVelocity;
      }

      // Update network state
      vehicle.position.x = newPhysics.position.x;
      vehicle.position.y = newPhysics.position.y;
      vehicle.velocity.x = newPhysics.velocity.x;
      vehicle.velocity.y = newPhysics.velocity.y;
      vehicle.rotation = newPhysics.rotation;
      vehicle.angularVelocity = newPhysics.angularVelocity;
      vehicle.steerAngle = newPhysics.steerAngle;

      this.vehiclePhysics.set(vehicleId, newPhysics);
    }

    // Update NPCs (simplified)
    this.updateNpcs(dt);

    // Update time of day
    this.updateTimeOfDay(dt);
  }

  private broadcastState(interpolationAlpha: number) {
    // For now, broadcast full state to all clients
    // In production, use interest management
    this.broadcast(createServerMessage({
      type: 'entity_update_batch',
      updates: this.getEntityUpdates(),
      timestamp: Date.now(),
    }));
  }

  private getEntityUpdates() {
    const updates = [];

    for (const [id, player] of this.state.players) {
      updates.push({
        entityId: id,
        entityType: 'player',
        updates: {
          position: { x: player.position.x, y: player.position.y },
          velocity: { x: player.velocity.x, y: player.velocity.y },
          rotation: player.rotation,
          health: player.health,
          armor: player.armor,
          stamina: player.stamina,
          cash: player.cash,
          animationState: player.animationState,
          aimDirection: { x: player.aimDirection.x, y: player.aimDirection.y },
        },
        timestamp: Date.now(),
      });
    }

    for (const [id, vehicle] of this.state.vehicles) {
      updates.push({
        entityId: id,
        entityType: 'vehicle',
        updates: {
          position: { x: vehicle.position.x, y: vehicle.position.y },
          velocity: { x: vehicle.velocity.x, y: vehicle.velocity.y },
          rotation: vehicle.rotation,
          angularVelocity: vehicle.angularVelocity,
          steerAngle: vehicle.steerAngle,
          health: vehicle.health,
          fuel: vehicle.fuel,
          engineRunning: vehicle.engineRunning,
          lightsOn: vehicle.lightsOn,
          sirenOn: vehicle.sirenOn,
        },
        timestamp: Date.now(),
      });
    }

    return updates;
  }

  // ============================================
  // Player Management
  // ============================================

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

      // Create network player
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
      player.position.x = character.positionX;
      player.position.y = character.positionY;
      player.rotation = character.rotation;
      player.aimDirection.x = Math.cos(character.rotation);
      player.aimDirection.y = Math.sin(character.rotation);
      player.lastInputSequence = 0;

      this.state.players.set(characterId, player);

      // Create physics state
      const physics: CharacterPhysicsState = {
        position: { x: character.positionX, y: character.positionY },
        velocity: { x: 0, y: 0 },
        onGround: true,
        moveInput: { x: 0, y: 0 },
        isSprinting: false,
        maxSpeed: GAME_CONSTANTS.PLAYER_WALK_SPEED,
      };
      this.playerPhysics.set(characterId, physics);

      // Add physics body
      const body = createBoxBody(`player_${characterId}`, 'dynamic', { x: character.positionX, y: character.positionY }, 16, 16, 80);
      body.collisionGroup = COLLISION_GROUPS.PLAYER;
      body.collisionMask = COLLISION_MASKS.PLAYER;
      body.userData = { characterId };
      physicsWorldAddBody(this.physicsWorld, body, aabbFromCenterSize(body.position, { x: 16, y: 16 }));

      // Send spawn to all clients
      this.broadcast(createServerMessage({
        type: 'player_joined',
        player: {
          id: characterId,
          username: user.username,
          characterName: character.name,
          appearance: { skinId: character.skinId, hairId: character.hairId, clothingId: character.clothingId },
          health: character.health,
          armor: character.armor,
          stamina: character.stamina,
          cash: character.cash,
          bank: character.bank,
          wantedLevel: character.wantedLevel,
          gangId: character.gangId,
          gangRank: character.gangRank,
          reputation: {},
          currentVehicleId: null,
          vehicleSeat: 0,
          isInVehicle: false,
          animationState: 'idle',
          aimDirection: { x: player.aimDirection.x, y: player.aimDirection.y },
          lastInputSequence: 0,
          position: { x: character.positionX, y: character.positionY },
          rotation: character.rotation,
          velocity: { x: 0, y: 0 },
          angularVelocity: 0,
          updatedAt: Date.now(),
        },
      }));

      // Send welcome to joining client
      client.send(JSON.stringify(createServerMessage({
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
      })));

      // Send sync complete
      client.send(JSON.stringify(createServerMessage({
        type: 'sync_complete',
        playerId: characterId,
        serverTime: Date.now(),
      })));

      logger.info('Player spawned', { characterId, username: user.username });

    } catch (error) {
      logger.error('Failed to spawn player', { error, characterId });
    }
  }

  private despawnPlayer(client: Client) {
    // Find player by session
    for (const [id, player] of this.state.players) {
      // In real implementation, track client->player mapping
      // For now, skip - would need proper association
    }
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

    this.db.update(schema.characters).set({
      positionX: player.position.x,
      positionY: player.position.y,
      rotation: player.rotation,
      health: player.health,
      armor: player.armor,
      stamina: player.stamina,
      cash: player.cash,
      bank: player.bank,
      wantedLevel: player.wantedLevel,
      updatedAt: Date.now(),
    }).where(sql`${schema.characters.id} = ${characterId}`).run();
  }

  // ============================================
  // Vehicle Management
  // ============================================

  private spawnVehicle(vehicleTypeId: string, position: { x: number; y: number }, rotation = 0, ownerId?: string) {
    const vehicleId = uuidv4();
    const config = createDefaultVehicleConfig(); // In real impl, load from content registry

    const vehicle = new NetworkVehicle();
    vehicle.id = vehicleId;
    vehicle.vehicleTypeId = vehicleTypeId;
    vehicle.ownerId = ownerId || '';
    vehicle.health = config.maxSpeed * 5; // Rough health based on tier
    vehicle.maxHealth = vehicle.health;
    vehicle.fuel = 100;
    vehicle.maxFuel = 100;
    vehicle.position.x = position.x;
    vehicle.position.y = position.y;
    vehicle.rotation = rotation;

    this.state.vehicles.set(vehicleId, vehicle);

    // Physics
    const physics = createVehicleState(config, position, rotation);
    this.vehiclePhysics.set(vehicleId, physics);

    // Physics body
    const body = createBoxBody(`vehicle_${vehicleId}`, 'dynamic', position, config.trackWidth * 0.5, config.wheelbase * 0.5, config.mass / (config.trackWidth * config.wheelbase));
    body.collisionGroup = COLLISION_GROUPS.VEHICLE;
    body.collisionMask = COLLISION_MASKS.VEHICLE;
    body.userData = { vehicleId, vehicleTypeId };
    physicsWorldAddBody(this.physicsWorld, body, aabbFromCenterSize(body.position, { x: config.trackWidth * 0.5, y: config.wheelbase * 0.5 }));

    // Broadcast spawn
    this.broadcast(createServerMessage({
      type: 'spawn',
      entity: {
        entityType: 'vehicle',
        id: vehicleId,
        vehicleTypeId,
        ownerId: ownerId || null,
        health: vehicle.health,
        maxHealth: vehicle.maxHealth,
        fuel: vehicle.fuel,
        maxFuel: vehicle.maxFuel,
        seats: [],
        locked: false,
        engineRunning: false,
        lightsOn: false,
        sirenOn: false,
        damageState: 'pristine',
        position: { x: position.x, y: position.y },
        rotation,
        velocity: { x: 0, y: 0 },
        angularVelocity: 0,
        updatedAt: Date.now(),
      },
    }));

    return vehicleId;
  }

  private despawnVehicle(vehicleId: string) {
    const vehicle = this.state.vehicles.get(vehicleId);
    if (!vehicle) return;

    // Remove physics body
    const body = this.physicsWorld.bodies.get(`vehicle_${vehicleId}`);
    if (body) {
      physicsWorldRemoveBody(this.physicsWorld, vehicleId, aabbFromCenterSize(body.position, { x: 16, y: 16 }));
    }

    this.vehiclePhysics.delete(vehicleId);
    this.state.vehicles.delete(vehicleId);

    this.broadcast(createServerMessage({
      type: 'despawn',
      entityId: vehicleId,
      entityType: 'vehicle',
      reason: 'despawned',
    }));
  }

  // ============================================
  // NPC Management
  // ============================================

  private spawnNpc(npcTypeId: string, position: { x: number; y: number }) {
    // Simplified NPC spawn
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
    // Simplified NPC update - wander behavior
    for (const [id, npc] of this.state.npcs) {
      // Random wander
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

  // ============================================
  // World Boundaries
  // ============================================

  private addWorldBoundaries() {
    const halfWidth = GAME_CONSTANTS.WORLD_WIDTH / 2;
    const halfHeight = GAME_CONSTANTS.WORLD_HEIGHT / 2;
    const thickness = 100;

    // Four walls
    const walls = [
      { x: 0, y: -halfHeight - thickness/2, w: GAME_CONSTANTS.WORLD_WIDTH, h: thickness }, // Top
      { x: 0, y: halfHeight + thickness/2, w: GAME_CONSTANTS.WORLD_WIDTH, h: thickness },  // Bottom
      { x: -halfWidth - thickness/2, y: 0, w: thickness, h: GAME_CONSTANTS.WORLD_HEIGHT }, // Left
      { x: halfWidth + thickness/2, y: 0, w: thickness, h: GAME_CONSTANTS.WORLD_HEIGHT },  // Right
    ];

    for (const wall of walls) {
      const body = createBoxBody(`wall_${wall.x}_${wall.y}`, 'static', { x: wall.x, y: wall.y }, wall.w / 2, wall.h / 2, 0);
      body.collisionGroup = COLLISION_GROUPS.WORLD;
      body.collisionMask = COLLISION_MASKS.PLAYER | COLLISION_MASKS.VEHICLE | COLLISION_MASKS.NPC;
      physicsWorldAddBody(this.physicsWorld, body, aabbFromCenterSize(body.position, { x: wall.w / 2, y: wall.h / 2 }));
    }
  }

  // ============================================
  // Time & Weather
  // ============================================

  private updateTimeOfDay(dt: number) {
    if (!config.DAY_NIGHT_CYCLE) return;

    const dayLengthMs = 24 * 60 * 60 * 1000 / config.TICK_RATE; // 24 hours in game time per real day
    this.state.timeOfDay = (this.state.timeOfDay + dt / dayLengthMs * 24) % 24;

    // Broadcast time update periodically
    if (this.state.tickNumber % (config.TICK_RATE * 60) === 0) { // Every minute
      this.broadcast(createServerMessage({
        type: 'time_update',
        hour: Math.floor(this.state.timeOfDay),
        minute: Math.floor((this.state.timeOfDay % 1) * 60),
        day: Math.floor(this.state.tickNumber / (config.TICK_RATE * 60 * 60 * 24)),
        timeScale: config.TICK_RATE,
        isDay: this.state.timeOfDay >= 6 && this.state.timeOfDay < 20,
      }));
    }
  }

  // ============================================
  // Message Handling
  // ============================================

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
        this.send(client, createServerMessage({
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
    // Find player for this client
    // In real implementation, maintain client->player mapping
    for (const [id, player] of this.state.players) {
      // Simplified: assume first player for this client
      player.lastInputSequence = input.sequence;

      // Store input for physics processing
      if (!this.playerInputs.has(id)) {
        this.playerInputs.set(id, []);
      }
      const inputs = this.playerInputs.get(id)!;
      inputs.push(input);
      if (inputs.length > 60) inputs.shift(); // Keep last 60 inputs (2 seconds at 30Hz)

      // Update aim direction
      if (input.aim) {
        player.aimDirection.x = input.aim.x;
        player.aimDirection.y = input.aim.y;
      }
      break;
    }
  }

  private getLatestInput(playerId: string): PlayerInput | null {
    const inputs = this.playerInputs.get(playerId);
    return inputs && inputs.length > 0 ? inputs[inputs.length - 1] : null;
  }

  private getDriverSeat(vehicleId: string): string | null {
    // Find player driving this vehicle
    for (const [id, player] of this.state.players) {
      if (player.isInVehicle && player.currentVehicleId === vehicleId && player.vehicleSeat === 0) {
        return id;
      }
    }
    return null;
  }

  private handleChat(client: Client, channel: string, message: string, targetId?: string) {
    // Find sender
    let senderId = '';
    let senderName = '';
    for (const [id, player] of this.state.players) {
      // Simplified association
      senderId = id;
      senderName = player.characterName;
      break;
    }

    this.broadcast(createServerMessage({
      type: 'chat',
      channel: channel as any,
      senderId: senderId || null,
      senderName,
      message,
      timestamp: Date.now(),
    }));

    // Log chat
    if (senderId) {
      this.db.insert(schema.chatLogs).values({
        id: uuidv4(),
        characterId: senderId,
        channel: channel as any,
        message,
        targetId: targetId || null,
        createdAt: Date.now(),
      }).run();
    }
  }

  private handleInteract(client: Client, targetId: string, action: string) {
    // Simplified interaction
    logger.debug('Interaction', { targetId, action });
  }

  private handleEnterVehicle(client: Client, vehicleId: string, preferredSeat?: number) {
    const vehicle = this.state.vehicles.get(vehicleId);
    if (!vehicle) return;

    // Find player
    let playerId = '';
    for (const [id, player] of this.state.players) {
      playerId = id;
      break;
    }

    if (!playerId) return;
    const player = this.state.players.get(playerId)!;

    // Check seat availability
    const seat = preferredSeat ?? 0;
    if (seat === 0 && vehicle.ownerId && vehicle.ownerId !== playerId) {
      // Check if locked
      if (vehicle.locked) {
        this.send(client, createServerMessage({
          type: 'notification',
          level: 'warning',
          title: 'Vehicle Locked',
          message: 'This vehicle is locked.',
          duration: 3000,
        }));
        return;
      }
    }

    // Enter vehicle
    player.isInVehicle = true;
    player.currentVehicleId = vehicleId;
    player.vehicleSeat = seat;

    // Remove player physics body
    const playerBody = this.physicsWorld.bodies.get(`player_${playerId}`);
    if (playerBody) {
      physicsWorldRemoveBody(this.physicsWorld, playerId, aabbFromCenterSize(playerBody.position, { x: 16, y: 16 }));
    }

    // Update vehicle seats
    // In real impl, update vehicle.seats array

    logger.debug('Player entered vehicle', { playerId, vehicleId, seat });
  }

  private handleExitVehicle(client: Client) {
    // Find player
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

    // Exit vehicle
    player.isInVehicle = false;
    player.currentVehicleId = '';
    player.vehicleSeat = 0;

    // Re-add player physics body at vehicle position
    const vehicle = this.state.vehicles.get(vehicleId);
    if (vehicle) {
      const exitPos = { x: vehicle.position.x + Math.cos(vehicle.rotation) * 2, y: vehicle.position.y + Math.sin(vehicle.rotation) * 2 };

      const body = createBoxBody(`player_${playerId}`, 'dynamic', exitPos, 16, 16, 80);
      body.collisionGroup = COLLISION_GROUPS.PLAYER;
      body.collisionMask = COLLISION_MASKS.PLAYER;
      body.userData = { characterId: playerId };
      physicsWorldAddBody(this.physicsWorld, body, aabbFromCenterSize(body.position, { x: 16, y: 16 }));

      // Update physics state
      const physics = this.playerPhysics.get(playerId);
      if (physics) {
        physics.position = exitPos;
        physics.velocity = { x: 0, y: 0 };
      }

      player.position = exitPos;
    }

    logger.debug('Player exited vehicle', { playerId, vehicleId });
  }

  private handleVehicleInput(client: Client, vehicleId: string, input: any) {
    const vehicle = this.state.vehicles.get(vehicleId);
    if (!vehicle) return;

    // Find driver
    const driverId = this.getDriverSeat(vehicleId);
    if (!driverId) return;

    // Store input for physics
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

// Import sql for drizzle
import { sql } from 'drizzle-orm';
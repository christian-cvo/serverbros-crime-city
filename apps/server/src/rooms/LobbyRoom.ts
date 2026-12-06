// Lobby Room - Handles authentication, character selection, and matchmaking

import { Room, Client } from 'colyseus';
import { Schema, MapSchema, ArraySchema, type } from '@colyseus/schema';
import { v4 as uuidv4 } from 'uuid';
import { createLogger } from '../monitoring/logger.js';
import { getDatabase, schema } from '../database/index.js';
import { config } from '../configuration/index.js';
import { validateClientMessage, ClientMessage, ServerMessage, createServerMessage } from '@serverbros/protocol';
import { verifyPassword, hashPassword } from '../authentication/password.js';
import { generateSessionToken, verifySessionToken } from '../authentication/session.js';

const logger = createLogger('lobby-room');

// ============================================
// Colyseus State Schema
// ============================================

class PlayerInfo extends Schema {
  @type('string') id: string = '';
  @type('string') name: string = '';
  @type('number') level: number = 1;
  @type('string') skinId: string = 'default';
  @type('number') cash: number = 0;
  @type('number') bank: number = 0;
  @type('string') gangId: string = '';
  @type('number') lastPlayed: number = 0;
}

class LobbyState extends Schema {
  @type({ map: PlayerInfo }) characters = new MapSchema<PlayerInfo>();
  @type('string') sessionToken: string = '';
  @type('number') serverTime: number = Date.now();
  @type('number') maxPlayers: number = config.MAX_PLAYERS;
  @type('number') currentPlayers: number = 0;
  @type('string') serverName: string = config.SERVER_NAME;
  @type('string') gameVersion: string = config.GAME_VERSION;
}

export class LobbyRoom extends Room<LobbyState> {
  private db = getDatabase();
  private authenticatedClients = new Map<Client, { userId: string; characterId?: string }>();

  onCreate(options: any) {
    logger.info('Lobby room created', { options });

    this.setState(new LobbyState());
    this.state.maxPlayers = config.MAX_PLAYERS;
    this.state.serverName = config.SERVER_NAME;
    this.state.gameVersion = config.GAME_VERSION;

    // Handle messages
    this.onMessage('*', (client, type, message) => this.handleMessage(client, type, message));
  }

  onJoin(client: Client, options: any) {
    logger.debug('Client joined lobby', { sessionId: client.sessionId, options });

    // Check for existing session token
    if (options.sessionToken) {
      const verified = verifySessionToken(options.sessionToken);
      if (verified) {
        this.authenticatedClients.set(client, { userId: verified.userId });
        this.loadCharacters(client, verified.userId);
        return;
      }
    }

    // Check for username/password auth
    if (options.username && options.password) {
      this.authenticateWithCredentials(client, options.username, options.password);
      return;
    }

    // Anonymous connection - wait for auth message
    logger.debug('Client waiting for authentication', { sessionId: client.sessionId });
  }

  onLeave(client: Client, consented: boolean) {
    logger.debug('Client left lobby', { sessionId: client.sessionId, consented });
    this.authenticatedClients.delete(client);
  }

  onDispose() {
    logger.info('Lobby room disposed');
  }

  // ============================================
  // Message Handling
  // ============================================

  private handleMessage(client: Client, type: string, message: any) {
    const validated = validateClientMessage({ type, ...message });
    if (!validated.success) {
      logger.warn('Invalid client message', { sessionId: client.sessionId, type, error: validated.error });
      this.sendError(client, 'INVALID_MESSAGE', 'Invalid message format');
      return;
    }

    const msg = validated.data;

    switch (msg.type) {
      case 'authenticate':
        this.authenticateWithCredentials(client, msg.username, msg.password);
        break;
      case 'register':
        this.register(client, msg.username, msg.password, msg.email);
        break;
      case 'character_create':
        this.createCharacter(client, msg.name, msg.appearance);
        break;
      case 'character_select':
        this.selectCharacter(client, msg.characterId);
        break;
      case 'character_delete':
        this.deleteCharacter(client, msg.characterId, msg.confirmation);
        break;
      case 'ping':
        this.send(client, createServerMessage({ type: 'pong', clientTimestamp: msg.timestamp, serverTimestamp: Date.now() }));
        break;
      default:
        logger.warn('Unhandled message type in lobby', { type: msg.type });
    }
  }

  // ============================================
  // Authentication
  // ============================================

  private async authenticateWithCredentials(client: Client, username: string, password: string) {
    try {
      const user = this.db.select().from(schema.users).where(sql`${schema.users.username} = ${username}`).get();

      if (!user) {
        this.sendAuthResult(client, false, 'Invalid username or password');
        return;
      }

      if (user.isBanned) {
        const banExpires = user.banExpiresAt ? new Date(user.banExpiresAt).toLocaleString() : 'permanent';
        this.sendAuthResult(client, false, `Account banned${user.banReason ? `: ${user.banReason}` : ''} (expires: ${banExpires})`);
        return;
      }

      const valid = await verifyPassword(password, user.passwordHash);
      if (!valid) {
        this.sendAuthResult(client, false, 'Invalid username or password');
        return;
      }

      // Update last login
      this.db.update(schema.users).set({ lastLoginAt: Date.now(), lastIp: client.remoteAddress }).where(sql`${schema.users.id} = ${user.id}`).run();

      const sessionToken = generateSessionToken(user.id);
      this.authenticatedClients.set(client, { userId: user.id });
      this.loadCharacters(client, user.id, sessionToken);

    } catch (error) {
      logger.error('Authentication error', { error, username });
      this.sendAuthResult(client, false, 'Authentication failed');
    }
  }

  private async register(client: Client, username: string, password: string, email?: string) {
    try {
      // Validate
      if (username.length < 3 || username.length > 32) {
        this.sendRegisterResult(client, false, 'Username must be 3-32 characters');
        return;
      }
      if (password.length < 8) {
        this.sendRegisterResult(client, false, 'Password must be at least 8 characters');
        return;
      }
      if (!/^[a-zA-Z0-9_-]+$/.test(username)) {
        this.sendRegisterResult(client, false, 'Username can only contain letters, numbers, underscore, and hyphen');
        return;
      }

      if (!config.REGISTRATION_ENABLED) {
        this.sendRegisterResult(client, false, 'Registration is currently disabled');
        return;
      }

      // Check existing
      const existing = this.db.select().from(schema.users).where(sql`${schema.users.username} = ${username}`).get();
      if (existing) {
        this.sendRegisterResult(client, false, 'Username already taken');
        return;
      }

      if (email) {
        const existingEmail = this.db.select().from(schema.users).where(sql`${schema.users.email} = ${email}`).get();
        if (existingEmail) {
          this.sendRegisterResult(client, false, 'Email already registered');
          return;
        }
      }

      // Create user
      const userId = uuidv4();
      const passwordHash = await hashPassword(password);

      this.db.insert(schema.users).values({
        id: userId,
        username,
        email: email || null,
        passwordHash,
        role: 'player',
      }).run();

      const sessionToken = generateSessionToken(userId);
      this.authenticatedClients.set(client, { userId });

      this.sendRegisterResult(client, true, undefined, userId);
      this.loadCharacters(client, userId, sessionToken);

      logger.info('New user registered', { userId, username });

    } catch (error) {
      logger.error('Registration error', { error, username });
      this.sendRegisterResult(client, false, 'Registration failed');
    }
  }

  // ============================================
  // Character Management
  // ============================================

  private loadCharacters(client: Client, userId: string, sessionToken?: string) {
    const chars = this.db.select().from(schema.characters).where(sql`${schema.characters.userId} = ${userId}`).all();

    this.state.characters.clear();
    for (const char of chars) {
      const info = new PlayerInfo();
      info.id = char.id;
      info.name = char.name;
      info.level = char.level;
      info.skinId = char.skinId;
      info.cash = char.cash;
      info.bank = char.bank;
      info.gangId = char.gangId || '';
      info.lastPlayed = char.lastPlayedAt;
      this.state.characters.set(char.id, info);
    }

    this.send(client, createServerMessage({
      type: 'character_list',
      characters: chars.map(c => ({
        id: c.id,
        name: c.name,
        appearance: { skinId: c.skinId, hairId: c.hairId, clothingId: c.clothingId },
        cash: c.cash,
        bank: c.bank,
        gangId: c.gangId,
        lastPlayed: c.lastPlayedAt,
      })),
    }));

    if (sessionToken) {
      this.send(client, createServerMessage({
        type: 'auth_result',
        success: true,
        playerId: userId,
        sessionToken,
        characters: chars.map(c => ({
          id: c.id,
          name: c.name,
          appearance: { skinId: c.skinId, hairId: c.hairId, clothingId: c.clothingId },
          cash: c.cash,
          bank: c.bank,
          gangId: c.gangId,
          lastPlayed: c.lastPlayedAt,
        })),
      }));
    }
  }

  private createCharacter(client: Client, name: string, appearance: any) {
    const auth = this.authenticatedClients.get(client);
    if (!auth) {
      this.sendError(client, 'NOT_AUTHENTICATED', 'Please authenticate first');
      return;
    }

    // Validate
    if (name.length < 1 || name.length > 32) {
      this.sendError(client, 'INVALID_NAME', 'Character name must be 1-32 characters');
      return;
    }
    if (!/^[a-zA-Z0-9\s_-]+$/.test(name)) {
      this.sendError(client, 'INVALID_NAME', 'Character name contains invalid characters');
      return;
    }

    // Check name uniqueness
    const existing = this.db.select().from(schema.characters).where(sql`${schema.characters.name} = ${name}`).get();
    if (existing) {
      this.sendError(client, 'NAME_TAKEN', 'Character name already taken');
      return;
    }

    // Check character limit
    const count = this.db.select({ count: sql`count(*)` }).from(schema.characters).where(sql`${schema.characters.userId} = ${auth.userId}`).get();
    if (count && count.count >= 5) {
      this.sendError(client, 'CHARACTER_LIMIT', 'Maximum 5 characters per account');
      return;
    }

    // Create character
    const characterId = uuidv4();
    const now = Date.now();

    this.db.insert(schema.characters).values({
      id: characterId,
      userId: auth.userId,
      name,
      skinId: appearance.skinId || 'default',
      hairId: appearance.hairId || null,
      clothingId: appearance.clothingId || null,
      cash: config.STARTING_CASH,
      bank: config.STARTING_BANK,
      positionX: 1024,
      positionY: 1024,
      createdAt: now,
      updatedAt: now,
    }).run();

    // Create inventory
    const inventoryId = uuidv4();
    this.db.insert(schema.inventories).values({
      id: inventoryId,
      characterId,
      capacity: 50,
      maxWeight: 100,
    }).run();

    // Create stats
    this.db.insert(schema.characterStats).values({
      characterId,
    }).run();

    // Add starter items
    this.db.insert(schema.inventoryItems).values([
      { id: uuidv4(), inventoryId, itemTypeId: 'health_pack_small', quantity: 3, slot: 0 },
      { id: uuidv4(), inventoryId, itemTypeId: 'ammo_9mm', quantity: 1, slot: 1 },
    ]).run();

    logger.info('Character created', { characterId, name, userId: auth.userId });

    this.send(client, createServerMessage({
      type: 'character_created',
      character: {
        id: characterId,
        name,
        appearance: { skinId: appearance.skinId || 'default', hairId: appearance.hairId, clothingId: appearance.clothingId },
        cash: config.STARTING_CASH,
        bank: config.STARTING_BANK,
        gangId: null,
        lastPlayed: now,
      },
    }));

    this.loadCharacters(client, auth.userId);
  }

  private selectCharacter(client: Client, characterId: string) {
    const auth = this.authenticatedClients.get(client);
    if (!auth) {
      this.sendError(client, 'NOT_AUTHENTICATED', 'Please authenticate first');
      return;
    }

    const character = this.db.select().from(schema.characters).where(sql`${schema.characters.id} = ${characterId} AND ${schema.characters.userId} = ${auth.userId}`).get();
    if (!character) {
      this.sendError(client, 'CHARACTER_NOT_FOUND', 'Character not found');
      return;
    }

    // Update last played
    this.db.update(schema.characters).set({ lastPlayedAt: Date.now() }).where(sql`${schema.characters.id} = ${characterId}`).run();

    auth.characterId = characterId;

    // Move to game room
    this.send(client, createServerMessage({
      type: 'spawn',
      entity: {
        entityType: 'player',
        id: character.id,
        username: (this.db.select().from(schema.users).where(sql`${schema.users.id} = ${auth.userId}`).get() || { username: 'Unknown' }).username,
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
        aimDirection: { x: 1, y: 0 },
        lastInputSequence: 0,
        position: { x: character.positionX, y: character.positionY },
        rotation: character.rotation,
        velocity: { x: 0, y: 0 },
        angularVelocity: 0,
        updatedAt: Date.now(),
      },
    }));

    // Signal room to transfer to game room
    client.send(JSON.stringify({ type: 'transfer', room: 'game', characterId }));

    logger.info('Character selected, transferring to game room', { characterId, userId: auth.userId });
  }

  private deleteCharacter(client: Client, characterId: string, confirmation: string) {
    const auth = this.authenticatedClients.get(client);
    if (!auth) {
      this.sendError(client, 'NOT_AUTHENTICATED', 'Please authenticate first');
      return;
    }

    if (confirmation !== 'DELETE') {
      this.sendError(client, 'INVALID_CONFIRMATION', 'Type DELETE to confirm');
      return;
    }

    const character = this.db.select().from(schema.characters).where(sql`${schema.characters.id} = ${characterId} AND ${schema.characters.userId} = ${auth.userId}`).get();
    if (!character) {
      this.sendError(client, 'CHARACTER_NOT_FOUND', 'Character not found');
      return;
    }

    // Delete character (cascades to inventory, stats, missions, etc.)
    this.db.delete(schema.characters).where(sql`${schema.characters.id} = ${characterId}`).run();

    logger.info('Character deleted', { characterId, userId: auth.userId });

    this.send(client, createServerMessage({
      type: 'character_deleted',
      characterId,
    }));

    this.loadCharacters(client, auth.userId);
  }

  // ============================================
  // Response Helpers
  // ============================================

  private sendAuthResult(client: Client, success: boolean, error?: string, requiresCharacterCreation = false) {
    this.send(client, createServerMessage({
      type: 'auth_result',
      success,
      error,
      requiresCharacterCreation,
    }));
  }

  private sendRegisterResult(client: Client, success: boolean, error?: string, playerId?: string) {
    this.send(client, createServerMessage({
      type: 'register_result',
      success,
      playerId,
      error,
    }));
  }

  private sendError(client: Client, code: string, message: string) {
    this.send(client, createServerMessage({
      type: 'error',
      code,
      message,
      recoverable: true,
    }));
  }
}

// Import sql for drizzle
import { sql } from 'drizzle-orm';
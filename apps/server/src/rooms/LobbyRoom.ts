// Lobby Room - Handles authentication, character selection, and matchmaking (Colyseus state-based)

import { Room, Client } from "@colyseus/core";
import { Schema, MapSchema, type } from "@colyseus/schema";
import { randomUUID } from "node:crypto";
import { createLogger } from "../monitoring/logger.js";
import { getDatabase, schema } from "../database/index.js";
import { config } from "../configuration/index.js";
import {
  type ClientMessage,
  validateClientMessage,
  createServerMessage,
} from "@serverbros/protocol";
import { verifyPassword, hashPassword } from "../authentication/password.js";
import {
  generateSessionToken,
  verifySessionToken,
} from "../authentication/session.js";
import { sql } from "drizzle-orm";
import { GAME_CONSTANTS, selectable } from "@serverbros/shared";
import { registerSession, unregisterSession } from "../stats.js";

const logger = createLogger("lobby-room");

// ============================================
// Colyseus State Schema
// ============================================

class PlayerInfo extends Schema {
  @type("string") id: string = "";
  @type("string") name: string = "";
  @type("number") level: number = 1;
  @type("string") skinId: string = "default";
  @type("number") cash: number = 0;
  @type("number") bank: number = 0;
  @type("string") gangId: string = "";
  @type("number") lastPlayed: number = 0;
}

class LobbyState extends Schema {
  @type({ map: PlayerInfo }) characters = new MapSchema<PlayerInfo>();
  @type("string") sessionToken: string = "";
  @type("number") serverTime: number = Date.now();
  @type("number") maxPlayers: number = config.MAX_PLAYERS;
  @type("number") currentPlayers: number = 0;
  @type("string") serverName: string = config.SERVER_NAME;
  @type("string") gameVersion: string = config.GAME_VERSION;
}

export class LobbyRoom extends Room<LobbyState> {
  private db = getDatabase();
  private authenticatedClients = new Map<
    Client,
    { userId: string; characterId?: string }
  >();

  onCreate() {
    logger.info("Lobby room created");

    this.setState(new LobbyState());
    this.state.maxPlayers = config.MAX_PLAYERS;
    this.state.serverName = config.SERVER_NAME;
    this.state.gameVersion = config.GAME_VERSION;

    this.onMessage(
      "*",
      (client: Client, type: string | number, message: unknown) =>
        this.handleMessage(client, String(type), message),
    );
  }

  onJoin(
    client: Client,
    options: {
      sessionToken?: unknown;
      username?: unknown;
      password?: unknown;
    } = {},
  ) {
    logger.debug("Client joined lobby", { sessionId: client.sessionId });
    registerSession(client.sessionId);

    if (typeof options.sessionToken === "string" && options.sessionToken) {
      const verified = verifySessionToken(options.sessionToken);
      if (verified) {
        this.authenticatedClients.set(client, { userId: verified.userId });
        this.loadCharacters(client, verified.userId);
        return;
      }
    }

    if (
      typeof options.username === "string" &&
      options.username &&
      typeof options.password === "string" &&
      options.password
    ) {
      this.authenticateWithCredentials(
        client,
        options.username,
        options.password,
      );
      return;
    }

    logger.debug("Client waiting for authentication", {
      sessionId: client.sessionId,
    });
  }

  onLeave(client: Client, consented: boolean) {
    logger.debug("Client left lobby", {
      sessionId: client.sessionId,
      consented,
    });
    unregisterSession(client.sessionId);
    this.authenticatedClients.delete(client);
  }

  onDispose() {
    logger.info("Lobby room disposed");
  }

  private handleMessage(client: Client, type: string, message: unknown) {
    const validated = validateClientMessage({
      ...(message && typeof message === "object" ? message : {}),
      type,
    });
    if (!validated.success) {
      logger.warn("Invalid client message", {
        sessionId: client.sessionId,
        type,
        error: validated.error,
      });
      this.sendError(client, "INVALID_MESSAGE", "Invalid message format");
      return;
    }

    const msg = validated.data;

    switch (msg.type) {
      case "authenticate":
        this.authenticateWithCredentials(client, msg.username, msg.password);
        break;
      case "register":
        this.register(client, msg.username, msg.password, msg.email);
        break;
      case "character_create":
        this.createCharacter(client, msg.name, msg.appearance);
        break;
      case "character_select":
        this.selectCharacter(client, msg.characterId);
        break;
      case "character_delete":
        this.deleteCharacter(client, msg.characterId, msg.confirmation);
        break;
      case "ping":
        client.send(
          "pong",
          createServerMessage({
            type: "pong",
            clientTimestamp: msg.timestamp,
            serverTimestamp: Date.now(),
          }),
        );
        break;
      default:
        logger.warn("Unhandled message type in lobby", { type: msg.type });
    }
  }

  private async authenticateWithCredentials(
    client: Client,
    username: string,
    password: string,
  ) {
    try {
      const user = this.db
        .select()
        .from(schema.users)
        .where(sql`${schema.users.username} = ${username}`)
        .get();

      if (!user) {
        this.sendAuthResult(client, false, "Invalid username or password");
        return;
      }

      if (user.isBanned) {
        const banExpires = user.banExpiresAt
          ? new Date(user.banExpiresAt).toLocaleString()
          : "permanent";
        this.sendAuthResult(
          client,
          false,
          `Account banned${user.banReason ? `: ${user.banReason}` : ""} (expires: ${banExpires})`,
        );
        return;
      }

      const valid = await verifyPassword(password, user.passwordHash);
      if (!valid) {
        this.sendAuthResult(client, false, "Invalid username or password");
        return;
      }

      this.db
        .update(schema.users)
        .set({
          lastLoginAt: new Date(),
          lastIp:
            "remoteAddress" in client &&
            typeof client.remoteAddress === "string"
              ? client.remoteAddress
              : "",
        })
        .where(sql`${schema.users.id} = ${user.id}`)
        .run();

      const sessionToken = generateSessionToken(user.id);
      this.authenticatedClients.set(client, { userId: user.id });
      this.loadCharacters(client, user.id, sessionToken);
    } catch (error) {
      logger.error("Authentication error", { error, username });
      this.sendAuthResult(client, false, "Authentication failed");
    }
  }

  private async register(
    client: Client,
    username: string,
    password: string,
    email?: string,
  ) {
    try {
      if (username.length < 3 || username.length > 32) {
        this.sendRegisterResult(
          client,
          false,
          "Username must be 3-32 characters",
        );
        return;
      }
      if (password.length < 8) {
        this.sendRegisterResult(
          client,
          false,
          "Password must be at least 8 characters",
        );
        return;
      }
      if (!/^[a-zA-Z0-9_-]+$/.test(username)) {
        this.sendRegisterResult(
          client,
          false,
          "Username can only contain letters, numbers, underscore, and hyphen",
        );
        return;
      }

      if (!config.REGISTRATION_ENABLED) {
        this.sendRegisterResult(
          client,
          false,
          "Registration is currently disabled",
        );
        return;
      }

      const existing = this.db
        .select()
        .from(schema.users)
        .where(sql`${schema.users.username} = ${username}`)
        .get();
      if (existing) {
        this.sendRegisterResult(client, false, "Username already taken");
        return;
      }

      if (email) {
        const existingEmail = this.db
          .select()
          .from(schema.users)
          .where(sql`${schema.users.email} = ${email}`)
          .get();
        if (existingEmail) {
          this.sendRegisterResult(client, false, "Email already registered");
          return;
        }
      }

      const userId = randomUUID();
      const passwordHash = await hashPassword(password);

      this.db
        .insert(schema.users)
        .values({
          id: userId,
          username,
          email: email || null,
          passwordHash,
          role: "player",
        })
        .run();

      const sessionToken = generateSessionToken(userId);
      this.authenticatedClients.set(client, { userId });

      this.sendRegisterResult(client, true, undefined, userId);
      this.loadCharacters(client, userId, sessionToken);

      logger.info("New user registered", { userId, username });
    } catch (error) {
      logger.error("Registration error", { error, username });
      this.sendRegisterResult(client, false, "Registration failed");
    }
  }

  private loadCharacters(
    client: Client,
    userId: string,
    sessionToken?: string,
  ) {
    const chars = this.db
      .select()
      .from(schema.characters)
      .where(sql`${schema.characters.userId} = ${userId}`)
      .all();

    this.state.characters.clear();
    for (const char of chars) {
      const info = new PlayerInfo();
      info.id = char.id;
      info.name = char.name;
      info.level = char.level;
      info.skinId = char.skinId;
      info.cash = char.cash;
      info.bank = char.bank;
      info.gangId = char.gangId || "";
      info.lastPlayed = Number(char.lastPlayedAt);
      this.state.characters.set(char.id, info);
    }

    client.send(
      "character_list",
      createServerMessage({
        type: "character_list",
        characters: chars.map((c) => ({
          id: c.id,
          name: c.name,
          appearance: {
            skinId: c.skinId,
            hairId: c.hairId ?? undefined,
            clothingId: c.clothingId ?? undefined,
          },
          cash: c.cash,
          bank: c.bank,
          gangId: c.gangId,
          lastPlayed: Number(c.lastPlayedAt),
        })),
      }),
    );

    if (sessionToken) {
      client.send(
        "auth_result",
        createServerMessage({
          type: "auth_result",
          success: true,
          playerId: userId,
          sessionToken,
          characters: chars.map((c) => ({
            id: c.id,
            name: c.name,
            appearance: {
              skinId: c.skinId,
              hairId: c.hairId ?? undefined,
              clothingId: c.clothingId ?? undefined,
            },
            cash: c.cash,
            bank: c.bank,
            gangId: c.gangId,
            lastPlayed: Number(c.lastPlayedAt),
          })),
        }),
      );
    }
  }

  private createCharacter(
    client: Client,
    name: string,
    appearance: Extract<
      ClientMessage,
      { type: "character_create" }
    >["appearance"],
  ) {
    const auth = this.authenticatedClients.get(client);
    if (!auth) {
      this.sendError(client, "NOT_AUTHENTICATED", "Please authenticate first");
      return;
    }

    if (!selectable.some((model) => model.id === appearance?.skinId)) {
      this.sendError(
        client,
        "INVALID_APPEARANCE",
        "Diese Figur steht nicht zur Auswahl.",
      );
      return;
    }
    if (name.length < 1 || name.length > 32) {
      this.sendError(
        client,
        "INVALID_NAME",
        "Character name must be 1-32 characters",
      );
      return;
    }
    if (!/^[a-zA-Z0-9\s_-]+$/.test(name)) {
      this.sendError(
        client,
        "INVALID_NAME",
        "Character name contains invalid characters",
      );
      return;
    }

    const existing = this.db
      .select()
      .from(schema.characters)
      .where(sql`${schema.characters.name} = ${name}`)
      .get();
    if (existing) {
      this.sendError(client, "NAME_TAKEN", "Character name already taken");
      return;
    }

    const countResult = this.db
      .select({ count: sql`count(*)` })
      .from(schema.characters)
      .where(sql`${schema.characters.userId} = ${auth.userId}`)
      .get();
    const count = countResult ? Number(countResult.count) : 0;
    if (count >= 5) {
      this.sendError(
        client,
        "CHARACTER_LIMIT",
        "Maximum 5 characters per account",
      );
      return;
    }

    const characterId = randomUUID();
    const now = Date.now();

    this.db
      .insert(schema.characters)
      .values({
        id: characterId,
        userId: auth.userId,
        name,
        skinId: appearance.skinId,
        hairId: appearance.hairId ?? undefined,
        clothingId: appearance.clothingId ?? undefined,
        cash: GAME_CONSTANTS.STARTING_CASH,
        bank: GAME_CONSTANTS.STARTING_BANK,
        positionX: 1024,
        positionY: 1024,
        createdAt: new Date(now),
        updatedAt: new Date(now),
      })
      .run();

    const inventoryId = randomUUID();
    this.db
      .insert(schema.inventories)
      .values({
        id: inventoryId,
        characterId,
        capacity: 50,
        maxWeight: 100,
      })
      .run();

    this.db
      .insert(schema.characterStats)
      .values({
        characterId,
      })
      .run();

    this.db
      .insert(schema.inventoryItems)
      .values([
        {
          id: randomUUID(),
          inventoryId,
          itemTypeId: "health_pack_small",
          quantity: 3,
          slot: 0,
        },
        {
          id: randomUUID(),
          inventoryId,
          itemTypeId: "ammo_9mm",
          quantity: 1,
          slot: 1,
        },
      ])
      .run();

    logger.info("Character created", {
      characterId,
      name,
      userId: auth.userId,
    });

    client.send(
      "character_created",
      createServerMessage({
        type: "character_created",
        character: {
          id: characterId,
          name,
          appearance: {
            skinId: appearance.skinId,
            hairId: appearance.hairId,
            clothingId: appearance.clothingId,
          },
          cash: GAME_CONSTANTS.STARTING_CASH,
          bank: GAME_CONSTANTS.STARTING_BANK,
          gangId: null,
          lastPlayed: now,
        },
      }),
    );

    this.loadCharacters(client, auth.userId);
  }

  private selectCharacter(client: Client, characterId: string) {
    const auth = this.authenticatedClients.get(client);
    if (!auth) {
      this.sendError(client, "NOT_AUTHENTICATED", "Please authenticate first");
      return;
    }

    const character = this.db
      .select()
      .from(schema.characters)
      .where(
        sql`${schema.characters.id} = ${characterId} AND ${schema.characters.userId} = ${auth.userId}`,
      )
      .get();
    if (!character) {
      this.sendError(client, "CHARACTER_NOT_FOUND", "Character not found");
      return;
    }

    this.db
      .update(schema.characters)
      .set({ lastPlayedAt: new Date() })
      .where(sql`${schema.characters.id} = ${characterId}`)
      .run();

    auth.characterId = characterId;

    client.send(
      "spawn",
      createServerMessage({
        type: "spawn",
        entity: {
          entityType: "player",
          id: character.id,
          username: (
            this.db
              .select()
              .from(schema.users)
              .where(sql`${schema.users.id} = ${auth.userId}`)
              .get() || { username: "Unknown" }
          ).username,
          characterName: character.name,
          appearance: {
            skinId: character.skinId,
            hairId: character.hairId ?? undefined,
            clothingId: character.clothingId ?? undefined,
          },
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
          animationState: "idle",
          aimDirection: { x: 1, y: 0 },
          lastInputSequence: 0,
          position: { x: character.positionX, y: character.positionY },
          rotation: character.rotation,
          velocity: { x: 0, y: 0 },
          angularVelocity: 0,
          updatedAt: Date.now(),
        },
      }),
    );

    client.send(
      JSON.stringify({ type: "transfer", room: "game", characterId }),
    );

    logger.info("Character selected, transferring to game room", {
      characterId,
      userId: auth.userId,
    });
  }

  private deleteCharacter(
    client: Client,
    characterId: string,
    confirmation: string,
  ) {
    const auth = this.authenticatedClients.get(client);
    if (!auth) {
      this.sendError(client, "NOT_AUTHENTICATED", "Please authenticate first");
      return;
    }

    if (confirmation !== "DELETE") {
      this.sendError(client, "INVALID_CONFIRMATION", "Type DELETE to confirm");
      return;
    }

    const character = this.db
      .select()
      .from(schema.characters)
      .where(
        sql`${schema.characters.id} = ${characterId} AND ${schema.characters.userId} = ${auth.userId}`,
      )
      .get();
    if (!character) {
      this.sendError(client, "CHARACTER_NOT_FOUND", "Character not found");
      return;
    }

    this.db
      .delete(schema.characters)
      .where(sql`${schema.characters.id} = ${characterId}`)
      .run();

    logger.info("Character deleted", { characterId, userId: auth.userId });

    client.send(
      "character_deleted",
      createServerMessage({
        type: "character_deleted",
        characterId,
      }),
    );

    this.loadCharacters(client, auth.userId);
  }

  private sendAuthResult(
    client: Client,
    success: boolean,
    error?: string,
    requiresCharacterCreation = false,
  ) {
    client.send(
      "auth_result",
      createServerMessage({
        type: "auth_result",
        success,
        error,
        requiresCharacterCreation,
      }),
    );
  }

  private sendRegisterResult(
    client: Client,
    success: boolean,
    error?: string,
    playerId?: string,
  ) {
    client.send(
      "register_result",
      createServerMessage({
        type: "register_result",
        success,
        playerId,
        error,
      }),
    );
  }

  private sendError(client: Client, code: string, message: string) {
    client.send(
      "error",
      createServerMessage({
        type: "error",
        code,
        message,
        recoverable: true,
      }),
    );
  }
}

// Colyseus Network Client

import { Client, Room } from "colyseus.js";
import {
  type ClientMessage,
  type ServerMessage,
  validateServerMessage,
} from "@serverbros/protocol";
import { useGameStore } from "../stores/gameStore";

let client: Client | null = null;
type Payload<K extends ClientMessage["type"]> = Extract<
  ClientMessage,
  { type: K }
>;

let lobbyRoom: Room | null = null;
let gameRoom: Room | null = null;

export function getClient(): Client | null {
  return client;
}

export function getLobbyRoom(): Room | null {
  return lobbyRoom;
}

export function getGameRoom(): Room | null {
  return gameRoom;
}

export async function connectToServer(sessionToken?: string): Promise<boolean> {
  try {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const host = window.location.hostname;
    const port = window.location.port || (protocol === "wss:" ? "443" : "80");
    const serverUrl = `${protocol}//${host}:${port}`;

    client = new Client(serverUrl);

    lobbyRoom = await client.joinOrCreate("lobby", { sessionToken });

    setupLobbyHandlers(lobbyRoom);

    useGameStore.getState().setConnected(true);
    useGameStore.getState().setRoom(lobbyRoom);
    useGameStore.getState().setSessionToken(sessionToken || null);

    console.log("Connected to lobby");
    return true;
  } catch (error) {
    console.error("Failed to connect to server:", error);
    useGameStore.getState().setConnected(false);
    return false;
  }
}

export function disconnectFromServer(): void {
  if (gameRoom) {
    gameRoom.leave();
    gameRoom = null;
  }
  if (lobbyRoom) {
    lobbyRoom.leave();
    lobbyRoom = null;
  }
  client = null;
  useGameStore.getState().setConnected(false);
  useGameStore.getState().reset();
}

function setupLobbyHandlers(room: Room) {
  room.onMessage<unknown>("*", (type, message) => {
    if (typeof type !== "string" && typeof type !== "number") return;
    const validated = validateServerMessage({
      ...(message && typeof message === "object" ? message : {}),
      type: String(type),
    });
    if (!validated.success) {
      console.warn("Invalid server message:", validated.error);
      return;
    }
    handleLobbyMessage(validated.data);
  });

  room.onLeave((code: number) => {
    console.log("Left lobby room:", code);
    useGameStore.getState().setConnected(false);
  });

  room.onError((code: number, message?: string) => {
    console.error("Lobby room error:", code, message || "");
  });
}

async function handleLobbyMessage(msg: ServerMessage) {
  const store = useGameStore.getState();

  switch (msg.type) {
    case "welcome":
      console.log("Welcome:", msg.serverName);
      break;

    case "auth_result":
      if (msg.success) {
        store.setPlayerId(msg.playerId ?? "");
        store.setSessionToken(msg.sessionToken ?? null);
        store.setAuthenticated(true);
        if (msg.sessionToken) {
          try {
            localStorage.setItem("sessionToken", msg.sessionToken);
          } catch {
            /* ignore */
          }
        }
        if (msg.characters) {
          store.setCharacters(
            msg.characters.map((c) => ({
              id: c.id,
              username: "",
              characterName: c.name,
              position: { x: 0, y: 0 },
              health: 100,
              armor: 0,
              stamina: 100,
              cash: c.cash ?? 0,
              bank: c.bank ?? 0,
              wantedLevel: 0,
              gangId: c.gangId ?? null,
              isInVehicle: false,
              currentVehicleId: null,
              vehicleSeat: 0,
              animationState: "idle",
              aimDirection: { x: 1, y: 0 },
              appearance: c.appearance,
            })),
          );
        }
      } else {
        store.addNotification({
          level: "error",
          title: "Auth Failed",
          message: msg.error || "Authentication failed",
        });
      }
      break;

    case "register_result":
      if (msg.success) {
        store.addNotification({
          level: "success",
          title: "Registered",
          message: "Account created successfully",
        });
      } else {
        store.addNotification({
          level: "error",
          title: "Registration Failed",
          message: msg.error || "Registration failed",
        });
      }
      break;

    case "character_list":
      store.setCharacters(
        msg.characters.map((c) => ({
          id: c.id,
          username: "",
          characterName: c.name,
          position: { x: 0, y: 0 },
          health: 100,
          armor: 0,
          stamina: 100,
          cash: c.cash ?? 0,
          bank: c.bank ?? 0,
          wantedLevel: 0,
          gangId: c.gangId ?? null,
          isInVehicle: false,
          currentVehicleId: null,
          vehicleSeat: 0,
          animationState: "idle",
          aimDirection: { x: 1, y: 0 },
          appearance: c.appearance,
        })),
      );
      break;

    case "character_created":
      store.addNotification({
        level: "success",
        title: "Character Created",
        message: `Created ${msg.character.name}`,
      });
      break;

    case "character_deleted":
      store.addNotification({
        level: "info",
        title: "Character Deleted",
        message: "Character deleted",
      });
      break;

    case "spawn": {
      const e = msg.entity;
      if (e.entityType !== "player") break;
      // Enter the game room first, then switch the app into "playing"
      if (!(await transferToGameRoom(e.id))) break;
      store.selectCharacter({
        id: e.id,
        username: e.username ?? "",
        characterName: e.characterName ?? "Unknown",
        position: e.position ?? { x: 1024, y: 1024 },
        health: e.health ?? 100,
        armor: e.armor ?? 0,
        stamina: e.stamina ?? 100,
        cash: e.cash ?? 0,
        bank: e.bank ?? 0,
        wantedLevel: e.wantedLevel ?? 0,
        gangId: e.gangId ?? null,
        isInVehicle: false,
        currentVehicleId: null,
        vehicleSeat: 0,
        animationState: e.animationState ?? "idle",
        aimDirection: e.aimDirection ?? { x: 1, y: 0 },
      });
      break;
    }

    case "error":
      store.addNotification({
        level: "error",
        title: "Error",
        message: msg.message,
      });
      break;

    case "kick":
      store.addNotification({
        level: "error",
        title: "Kicked",
        message: msg.reason,
      });
      disconnectFromServer();
      break;

    case "ban":
      store.addNotification({
        level: "error",
        title: "Banned",
        message: msg.reason,
      });
      disconnectFromServer();
      break;
  }
}

async function transferToGameRoom(characterId: string): Promise<boolean> {
  if (!client) return false;
  const store = useGameStore.getState();
  try {
    gameRoom = await client.joinOrCreate("game", {
      characterId,
      sessionToken: store.sessionToken ?? localStorage.getItem("sessionToken"),
    });
    gameRoom.onMessage("*", () => {});
    await lobbyRoom?.leave();
    lobbyRoom = null;
    store.setPlayerId(gameRoom.sessionId);
    store.setRoom(gameRoom);
    store.setConnected(true);
    return true;
  } catch {
    store.addNotification({
      level: "error",
      title: "Verbindung",
      message: "Beitritt fehlgeschlagen",
    });
    return false;
  }
}

function sendTyped(room: Room | null, msg: ClientMessage): boolean {
  if (!room) return false;
  try {
    const { type, ...payload } = msg;
    room.send(type, payload);
    return true;
  } catch (error) {
    console.error("[net] send failed", error);
    return false;
  }
}

export function sendShoot(angle: number) {
  sendTyped(gameRoom, {
    type: "shoot",
    sequence: Date.now() % 1_000_000,
    angle,
  });
}

export function sendInput(input: Payload<"input">["payload"]) {
  if (!sendTyped(gameRoom, { type: "input", payload: input })) {
    console.warn("[net] sendInput without game room");
  }
}

export function sendChat(
  channel: Payload<"chat">["channel"],
  message: string,
  targetId?: string,
) {
  const room = gameRoom ?? lobbyRoom;
  sendTyped(room, { type: "chat", channel, message, targetId });
}

export function sendInteract(targetId: string, action: string) {
  sendTyped(gameRoom, { type: "interact", targetId, action });
}

export function sendEnterVehicle(vehicleId: string, preferredSeat?: number) {
  sendTyped(gameRoom, { type: "enter_vehicle", vehicleId, preferredSeat });
}

export function sendExitVehicle() {
  sendTyped(gameRoom, { type: "exit_vehicle" });
}

export function sendVehicleInput(
  vehicleId: string,
  input: Omit<Payload<"vehicle_input">, "type" | "vehicleId">,
) {
  sendTyped(gameRoom, { type: "vehicle_input", vehicleId, ...input });
}

export function sendAuthenticate(username: string, password: string) {
  if (!lobbyRoom) {
    console.warn("[net] sendAuthenticate called without lobby connection");
    useGameStore.getState().addNotification({
      level: "error",
      title: "Not connected",
      message: "No connection to server. Please retry.",
    });
    return false;
  }
  return sendTyped(lobbyRoom, {
    type: "authenticate",
    username,
    password,
    protocolVersion: 1,
  });
}

export function sendRegister(
  username: string,
  password: string,
  email?: string,
) {
  if (!lobbyRoom) {
    console.warn("[net] sendRegister called without lobby connection");
    useGameStore.getState().addNotification({
      level: "error",
      title: "Not connected",
      message: "No connection to server. Please retry.",
    });
    return false;
  }
  // Schema rejects empty strings for email — only include when actually provided
  const payload: Payload<"register"> = {
    type: "register",
    username,
    password,
    protocolVersion: 1,
  };
  if (email && email.trim().length > 0) payload.email = email.trim();
  return sendTyped(lobbyRoom, payload);
}

export function sendCharacterCreate(
  name: string,
  appearance: Payload<"character_create">["appearance"],
): boolean {
  return sendTyped(lobbyRoom, { type: "character_create", name, appearance });
}

export function sendCharacterSelect(characterId: string) {
  return sendTyped(lobbyRoom, { type: "character_select", characterId });
}

export function sendCharacterDelete(characterId: string, confirmation: string) {
  return sendTyped(lobbyRoom, {
    type: "character_delete",
    characterId,
    confirmation,
  });
}

export function sendPing() {
  const timestamp = Date.now();
  if (gameRoom) {
    sendTyped(gameRoom, { type: "ping", timestamp });
  } else if (lobbyRoom) {
    sendTyped(lobbyRoom, { type: "ping", timestamp });
  }
}

// Ping interval
setInterval(sendPing, 5000);

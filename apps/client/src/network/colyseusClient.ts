// Colyseus Network Client

import { Client, Room } from 'colyseus.js';
import { ServerMessage, validateServerMessage } from '@serverbros/protocol';
import { useGameStore } from '../stores/gameStore';

let client: Client | null = null;
let lobbyRoom: Room<any> | null = null;
let gameRoom: Room<any> | null = null;

export function getClient(): Client | null {
  return client;
}

export function getLobbyRoom(): Room<any> | null {
  return lobbyRoom;
}

export function getGameRoom(): Room<any> | null {
  return gameRoom;
}

export async function connectToServer(sessionToken?: string): Promise<boolean> {
  try {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.hostname;
    const port = window.location.port || (protocol === 'wss:' ? '443' : '80');
    const serverUrl = `${protocol}//${host}:${port}`;

    client = new Client(serverUrl);

    lobbyRoom = await client.joinOrCreate('lobby', { sessionToken });

    setupLobbyHandlers(lobbyRoom);

    useGameStore.getState().setConnected(true);
    useGameStore.getState().setRoom(lobbyRoom);
    useGameStore.getState().setSessionToken(sessionToken || null);

    console.log('Connected to lobby');
    return true;
  } catch (error) {
    console.error('Failed to connect to server:', error);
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

function setupLobbyHandlers(room: Room<any>) {
  room.onMessage('*', ((type: string | number, message: any) => {
    const typeStr = typeof type === 'number' ? String(type) : type;
    const validated = validateServerMessage({ type: typeStr, ...message });
    if (!validated.success) {
      console.warn('Invalid server message:', validated.error);
      return;
    }
    handleLobbyMessage(validated.data);
  }) as any);

  room.onLeave((code: number) => {
    console.log('Left lobby room:', code);
    useGameStore.getState().setConnected(false);
  });

  room.onError((code: number, message?: string) => {
    console.error('Lobby room error:', code, message || '');
  });
}

async function handleLobbyMessage(msg: ServerMessage) {
  const store = useGameStore.getState();

  switch (msg.type) {
    case 'welcome':
      console.log('Welcome:', msg.serverName);
      break;

    case 'auth_result':
      if (msg.success) {
        store.setPlayerId(msg.playerId ?? '');
        store.setSessionToken(msg.sessionToken ?? null);
        store.setAuthenticated(true);
        if (msg.sessionToken) {
          try { localStorage.setItem('sessionToken', msg.sessionToken); } catch { /* ignore */ }
        }
        if (msg.characters) {
          store.setCharacters(msg.characters.map(c => ({
            id: c.id,
            username: '',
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
            animationState: 'idle',
            aimDirection: { x: 1, y: 0 },
            appearance: c.appearance,
          })));
        }
      } else {
        store.addNotification({ level: 'error', title: 'Auth Failed', message: msg.error || 'Authentication failed' });
      }
      break;

    case 'register_result':
      if (msg.success) {
        store.addNotification({ level: 'success', title: 'Registered', message: 'Account created successfully' });
      } else {
        store.addNotification({ level: 'error', title: 'Registration Failed', message: msg.error || 'Registration failed' });
      }
      break;

    case 'character_list':
      store.setCharacters(msg.characters.map(c => ({
        id: c.id,
        username: '',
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
        animationState: 'idle',
        aimDirection: { x: 1, y: 0 },
        appearance: c.appearance,
      })));
      break;

    case 'character_created':
      store.addNotification({ level: 'success', title: 'Character Created', message: `Created ${msg.character.name}` });
      break;

    case 'character_deleted':
      store.addNotification({ level: 'info', title: 'Character Deleted', message: 'Character deleted' });
      break;

    case 'spawn': {
      const e: any = msg.entity;
      // Enter the game room first, then switch the app into "playing"
      await transferToGameRoom(e.id);
      store.selectCharacter({
        id: e.id,
        username: e.username ?? '',
        characterName: e.characterName ?? 'Unknown',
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
        animationState: e.animationState ?? 'idle',
        aimDirection: e.aimDirection ?? { x: 1, y: 0 },
      } as any);
      break;
    }

    case 'error':
      store.addNotification({ level: 'error', title: 'Error', message: msg.message });
      break;

    case 'kick':
      store.addNotification({ level: 'error', title: 'Kicked', message: msg.reason });
      disconnectFromServer();
      break;

    case 'ban':
      store.addNotification({ level: 'error', title: 'Banned', message: msg.reason });
      disconnectFromServer();
      break;
  }
}

async function transferToGameRoom(characterId: string): Promise<void> {
  if (!client) return;

  try {
    if (lobbyRoom) {
      await lobbyRoom.leave();
      lobbyRoom = null;
    }

    // the character id IS our id inside the room; set it before the first
    // snapshot arrives so we never render ourselves as a remote player
    useGameStore.getState().setPlayerId(characterId);

    gameRoom = await client.joinOrCreate('game', { characterId });

    setupGameHandlers(gameRoom);

    useGameStore.getState().setRoom(gameRoom);
    console.log('Transferred to game room');
  } catch (error) {
    console.error('Failed to transfer to game room:', error);
    useGameStore.getState().addNotification({ level: 'error', title: 'Connection Error', message: 'Failed to join game' });
  }
}

function setupGameHandlers(room: Room<any>) {
  room.onMessage('*', ((type: string | number, message: any) => {
    const typeStr = typeof type === 'number' ? String(type) : type;
    const validated = validateServerMessage({ type: typeStr, ...message });
    if (!validated.success) {
      console.warn('Invalid game message:', validated.error);
      return;
    }
    handleGameMessage(validated.data);
  }) as any);

  room.onStateChange((state: any) => {
    syncGameState(state);
  });

  room.onLeave((code: number) => {
    console.log('Left game room:', code);
    useGameStore.getState().setConnected(false);
  });

  room.onError((code: number, message?: string) => {
    console.error('Game room error:', code, message || '');
  });
}

function handleGameMessage(msg: ServerMessage) {
  const store = useGameStore.getState();

  switch (msg.type) {
    case 'world_snapshot': {
      const seen = new Set<string>();
      for (const p of msg.players) {
        seen.add(p.id);
        store.upsertPlayer(p.id, {
          id: p.id,
          characterName: p.name,
          skinId: p.model,
          appearance: { skinId: p.model },
          position: { x: p.x, y: p.y },
          aimDirection: { x: Math.cos(p.aim), y: Math.sin(p.aim) },
          animationState: p.animation,
          health: p.hp,
          armor: p.armor,
          dead: p.dead,
          wantedLevel: p.wanted,
        } as any);
      }
      const live = useGameStore.getState().players;
      for (const id of Array.from(live.keys())) {
        if (!seen.has(id)) useGameStore.getState().removePlayer(id);
      }
      break;
    }

    case 'shot': {
      if (msg.shooterId !== useGameStore.getState().playerId) {
        useGameStore.getState().addFx({
          kind: 'shot',
          shooterId: msg.shooterId,
          x0: msg.x0,
          y0: msg.y0,
          x1: msg.x1,
          y1: msg.y1,
          hitId: msg.hitId,
        });
      }
      break;
    }

    case 'impact': {
      useGameStore.getState().addFx({ kind: 'impact', x: msg.x, y: msg.y, hitId: msg.hitId });
      break;
    }

    case 'hit': {
      useGameStore.getState().addFx({ kind: 'hit', victimId: msg.victimId, damage: msg.damage, headshot: msg.headshot });
      break;
    }

    case 'kill': {
      const me = useGameStore.getState().playerId;
      if (msg.killerId === me) {
        store.addNotification({ level: 'success', title: 'Kill', message: `${msg.victimName} ausgeschaltet` });
      } else if (msg.victimId === me) {
        store.addNotification({ level: 'error', title: 'Erwischt', message: `Du wurdest von ${msg.victimName === 'Spieler' ? 'jemandem' : 'einem Spieler'} erledigt` });
      } else {
        store.addNotification({ level: 'info', title: 'Kampf', message: `${msg.victimName} wurde ausgeschaltet` });
      }
      break;
    }

    case 'player_joined': {
      const p = msg.player;
      store.addPlayer({
        id: p.id,
        username: p.username,
        characterName: p.characterName,
        position: p.position,
        health: p.health,
        armor: p.armor,
        stamina: p.stamina,
        cash: p.cash,
        bank: p.bank,
        wantedLevel: p.wantedLevel,
        gangId: p.gangId ?? null,
        isInVehicle: p.isInVehicle,
        currentVehicleId: p.currentVehicleId ?? null,
        vehicleSeat: p.vehicleSeat ?? 0,
        animationState: p.animationState,
        aimDirection: p.aimDirection,
      });
      break;
    }

    case 'player_left':
      store.removePlayer(msg.playerId);
      break;

    case 'entity_update':
      if (msg.entityType === 'player') {
        store.updatePlayer(msg.entityId, msg.updates as any);
      } else if (msg.entityType === 'vehicle') {
        store.updateVehicle(msg.entityId, msg.updates as any);
      }
      break;

    case 'entity_update_batch':
      for (const update of msg.updates) {
        if (update.entityType === 'player') {
          store.updatePlayer(update.entityId as string, update.updates as any);
        } else if (update.entityType === 'vehicle') {
          store.updateVehicle(update.entityId as string, update.updates as any);
        }
      }
      break;

    case 'chat':
      store.addChatMessage({
        channel: msg.channel,
        sender: msg.senderName || 'Unknown',
        message: msg.message,
        timestamp: msg.timestamp ?? Date.now(),
      });
      break;

    case 'notification':
      store.addNotification({
        level: msg.level,
        title: msg.title,
        message: msg.message,
      });
      break;

    case 'time_update':
      store.setServerTime(Date.now());
      store.setTimeOfDay(msg.hour + msg.minute / 60);
      break;

    case 'weather_update':
      store.setWeather(msg.weather);
      break;

    case 'sync_complete':
      console.log('Sync complete');
      break;

    case 'kick':
      store.addNotification({ level: 'error', title: 'Kicked', message: msg.reason });
      disconnectFromServer();
      break;

    case 'ban':
      store.addNotification({ level: 'error', title: 'Banned', message: msg.reason });
      disconnectFromServer();
      break;
  }
}

function syncGameState(state: any) {
  const store = useGameStore.getState();

  // NOTE: player positions come from the `world_snapshot` message only.
  // The Colyseus schema patch decodes unreliably here (players map arrived empty,
  // then positions landed as ~1.5e6 values), and the snapshot is Zod-validated,
  // so the schema is deliberately ignored for the player list.

  if (state.vehicles) {
    state.vehicles.forEach((vehicle: any, _id: string) => {
      const vx = vehicle.position?.x ?? 0;
      const vy = vehicle.position?.y ?? 0;
      if (!Number.isFinite(vx) || !Number.isFinite(vy) || Math.abs(vx) > 20000 || Math.abs(vy) > 20000) return;
      store.updateVehicle(_id, {
        position: { x: vx, y: vy },
        rotation: vehicle.rotation,
        health: vehicle.health,
        fuel: vehicle.fuel,
        engineRunning: vehicle.engineRunning,
        lightsOn: vehicle.lightsOn,
        sirenOn: vehicle.sirenOn,
      } as any);
    });
  }
}

// Colyseus requires room.send(type, payload) — passing a single object as the
// first argument makes the object the *message type*, which the server rejects
// with "Invalid discriminator value" / type 0. Always split type from payload.
function sendTyped(room: Room<any> | null, msg: any): boolean {
  if (!room) return false;
  try {
    const { type, ...payload } = msg;
    room.send(type, payload);
    return true;
  } catch (error) {
    console.error('[net] send failed', error);
    return false;
  }
}

export function sendShoot(angle: number) {
  sendTyped(gameRoom, { type: 'shoot', sequence: Date.now() % 1_000_000, angle });
}

export function sendInput(input: any) {
  if (!sendTyped(gameRoom, { type: 'input', payload: input })) {
    console.warn('[net] sendInput without game room');
  }
}

export function sendChat(channel: string, message: string, targetId?: string) {
  const room = gameRoom ?? lobbyRoom;
  sendTyped(room, { type: 'chat', channel, message, targetId });
}

export function sendInteract(targetId: string, action: string) {
  sendTyped(gameRoom, { type: 'interact', targetId, action });
}

export function sendEnterVehicle(vehicleId: string, preferredSeat?: number) {
  sendTyped(gameRoom, { type: 'enter_vehicle', vehicleId, preferredSeat });
}

export function sendExitVehicle() {
  sendTyped(gameRoom, { type: 'exit_vehicle' });
}

export function sendVehicleInput(vehicleId: string, input: any) {
  sendTyped(gameRoom, { type: 'vehicle_input', vehicleId, ...input });
}

export function sendAuthenticate(username: string, password: string) {
  if (!lobbyRoom) {
    console.warn('[net] sendAuthenticate called without lobby connection');
    useGameStore.getState().addNotification({ level: 'error', title: 'Not connected', message: 'No connection to server. Please retry.' });
    return false;
  }
  return sendTyped(lobbyRoom, { type: 'authenticate', username, password, protocolVersion: 1 });
}

export function sendRegister(username: string, password: string, email?: string) {
  if (!lobbyRoom) {
    console.warn('[net] sendRegister called without lobby connection');
    useGameStore.getState().addNotification({ level: 'error', title: 'Not connected', message: 'No connection to server. Please retry.' });
    return false;
  }
  // Schema rejects empty strings for email — only include when actually provided
  const payload: any = { type: 'register', username, password, protocolVersion: 1 };
  if (email && email.trim().length > 0) payload.email = email.trim();
  return sendTyped(lobbyRoom, payload);
}

export function sendCharacterCreate(name: string, appearance: any): boolean {
  return sendTyped(lobbyRoom, { type: 'character_create', name, appearance });
}

export function sendCharacterSelect(characterId: string) {
  return sendTyped(lobbyRoom, { type: 'character_select', characterId });
}

export function sendCharacterDelete(characterId: string, confirmation: string) {
  return sendTyped(lobbyRoom, { type: 'character_delete', characterId, confirmation });
}

export function sendPing() {
  const timestamp = Date.now();
  if (gameRoom) {
    sendTyped(gameRoom, { type: 'ping', timestamp });
  } else if (lobbyRoom) {
    sendTyped(lobbyRoom, { type: 'ping', timestamp });
  }
}

// Ping interval
setInterval(sendPing, 5000);
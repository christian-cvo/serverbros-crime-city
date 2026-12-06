// Colyseus Network Client

import { Client, Room } from 'colyseus.js';
import { ServerMessage, ClientMessage, createClientMessage, validateServerMessage, PlayerState, VehicleState, NpcState } from '@serverbros/protocol';
import { useGameStore } from '../stores/gameStore';
import { config } from './config';

let client: Client | null = null;
let lobbyRoom: Room<any> | null = null;
let gameRoom: Room<any> | null = null;
let messageHandlers: Map<string, (msg: ServerMessage) => void> = new Map();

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
    // Determine server URL from current page
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.hostname;
    const port = window.location.port || (protocol === 'wss:' ? '443' : '80');
    const serverUrl = `${protocol}//${host}:${port}`;

    client = new Client(serverUrl);

    // Join lobby room
    lobbyRoom = await client.joinOrCreate('lobby', { sessionToken });

    // Setup lobby message handlers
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
  if (client) {
    client.close();
    client = null;
  }
  useGameStore.getState().setConnected(false);
  useGameStore.getState().reset();
}

function setupLobbyHandlers(room: Room<any>) {
  room.onMessage('*', (type: string, message: any) => {
    const validated = validateServerMessage({ type, ...message });
    if (!validated.success) {
      console.warn('Invalid server message:', validated.error);
      return;
    }

    handleLobbyMessage(validated.data);
  });

  room.onLeave((code: number) => {
    console.log('Left lobby room:', code);
    useGameStore.getState().setConnected(false);
  });

  room.onError((code: number, message: string) => {
    console.error('Lobby room error:', code, message);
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
        store.setPlayerId(msg.playerId);
        store.setSessionToken(msg.sessionToken);
        if (msg.characters) {
          store.setCharacters(msg.characters.map(c => ({
            id: c.id,
            username: '', // Would come from user data
            characterName: c.name,
            position: { x: 0, y: 0 },
            health: 100,
            armor: 0,
            stamina: 100,
            cash: c.cash,
            bank: c.bank,
            wantedLevel: 0,
            gangId: c.gangId,
            isInVehicle: false,
            currentVehicleId: null,
            vehicleSeat: 0,
            animationState: 'idle',
            aimDirection: { x: 1, y: 0 },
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
        cash: c.cash,
        bank: c.bank,
        wantedLevel: 0,
        gangId: c.gangId,
        isInVehicle: false,
        currentVehicleId: null,
        vehicleSeat: 0,
        animationState: 'idle',
        aimDirection: { x: 1, y: 0 },
      })));
      break;

    case 'character_created':
      store.addNotification({ level: 'success', title: 'Character Created', message: `Created ${msg.character.name}` });
      // Refresh character list
      break;

    case 'character_deleted':
      store.addNotification({ level: 'info', title: 'Character Deleted', message: 'Character deleted' });
      break;

    case 'spawn':
      // Character selected, transfer to game room
      await transferToGameRoom(msg.entity.id);
      break;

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
    // Leave lobby
    if (lobbyRoom) {
      await lobbyRoom.leave();
      lobbyRoom = null;
    }

    // Join game room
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
  room.onMessage('*', (type: string, message: any) => {
    const validated = validateServerMessage({ type, ...message });
    if (!validated.success) {
      console.warn('Invalid game message:', validated.error);
      return;
    }

    handleGameMessage(validated.data);
  });

  room.onStateChange((state: any) => {
    // Handle Colyseus state sync
    syncGameState(state);
  });

  room.onLeave((code: number) => {
    console.log('Left game room:', code);
    useGameStore.getState().setConnected(false);
  });

  room.onError((code: number, message: string) => {
    console.error('Game room error:', code, message);
  });
}

function handleGameMessage(msg: ServerMessage) {
  const store = useGameStore.getState();

  switch (msg.type) {
    case 'player_joined':
      store.addPlayer({
        id: msg.player.id,
        username: msg.player.username,
        characterName: msg.player.characterName,
        position: msg.player.position,
        health: msg.player.health,
        armor: msg.player.armor,
        stamina: msg.player.stamina,
        cash: msg.player.cash,
        bank: msg.player.bank,
        wantedLevel: msg.player.wantedLevel,
        gangId: msg.player.gangId,
        isInVehicle: msg.player.isInVehicle,
        currentVehicleId: msg.player.currentVehicleId,
        vehicleSeat: msg.player.vehicleSeat,
        animationState: msg.player.animationState,
        aimDirection: msg.player.aimDirection,
      });
      break;

    case 'player_left':
      store.removePlayer(msg.playerId);
      break;

    case 'entity_update':
      if (msg.entityType === 'player') {
        store.updatePlayer(msg.entityId, msg.updates);
      } else if (msg.entityType === 'vehicle') {
        store.updateVehicle(msg.entityId, msg.updates);
      }
      break;

    case 'entity_update_batch':
      for (const update of msg.updates) {
        if (update.entityType === 'player') {
          store.updatePlayer(update.entityId, update.updates);
        } else if (update.entityType === 'vehicle') {
          store.updateVehicle(update.entityId, update.updates);
        }
      }
      break;

    case 'chat':
      store.addChatMessage({
        channel: msg.channel,
        sender: msg.senderName || 'Unknown',
        message: msg.message,
        timestamp: msg.timestamp,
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
      store.setServerTime(msg.timestamp);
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

  // Sync players
  if (state.players) {
    state.players.forEach((player: any, id: string) => {
      store.updatePlayer(id, {
        position: { x: player.position.x, y: player.position.y },
        velocity: { x: player.velocity.x, y: player.velocity.y },
        rotation: player.rotation,
        health: player.health,
        armor: player.armor,
        stamina: player.stamina,
        cash: player.cash,
        animationState: player.animationState,
        aimDirection: { x: player.aimDirection.x, y: player.aimDirection.y },
      });
    });
  }

  // Sync vehicles
  if (state.vehicles) {
    state.vehicles.forEach((vehicle: any, id: string) => {
      store.updateVehicle(id, {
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
      });
    });
  }
}

// Message sending helpers
export function sendInput(input: any) {
  if (gameRoom) {
    gameRoom.send(createClientMessage({ type: 'input', payload: input }));
  }
}

export function sendChat(channel: string, message: string, targetId?: string) {
  if (gameRoom) {
    gameRoom.send(createClientMessage({ type: 'chat', channel: channel as any, message, targetId }));
  }
}

export function sendInteract(targetId: string, action: string) {
  if (gameRoom) {
    gameRoom.send(createClientMessage({ type: 'interact', targetId, action }));
  }
}

export function sendEnterVehicle(vehicleId: string, preferredSeat?: number) {
  if (gameRoom) {
    gameRoom.send(createClientMessage({ type: 'enter_vehicle', vehicleId, preferredSeat }));
  }
}

export function sendExitVehicle() {
  if (gameRoom) {
    gameRoom.send(createClientMessage({ type: 'exit_vehicle' }));
  }
}

export function sendVehicleInput(vehicleId: string, input: any) {
  if (gameRoom) {
    gameRoom.send(createClientMessage({ type: 'vehicle_input', vehicleId, ...input }));
  }
}

export function sendAuthenticate(username: string, password: string) {
  if (lobbyRoom) {
    lobbyRoom.send(createClientMessage({ type: 'authenticate', username, password, protocolVersion: 1 }));
  }
}

export function sendRegister(username: string, password: string, email?: string) {
  if (lobbyRoom) {
    lobbyRoom.send(createClientMessage({ type: 'register', username, password, email, protocolVersion: 1 }));
  }
}

export function sendCharacterCreate(name: string, appearance: any) {
  if (lobbyRoom) {
    lobbyRoom.send(createClientMessage({ type: 'character_create', name, appearance }));
  }
}

export function sendCharacterSelect(characterId: string) {
  if (lobbyRoom) {
    lobbyRoom.send(createClientMessage({ type: 'character_select', characterId }));
  }
}

export function sendCharacterDelete(characterId: string, confirmation: string) {
  if (lobbyRoom) {
    lobbyRoom.send(createClientMessage({ type: 'character_delete', characterId, confirmation }));
  }
}

export function sendPing() {
  const timestamp = Date.now();
  if (gameRoom) {
    gameRoom.send(createClientMessage({ type: 'ping', timestamp }));
  } else if (lobbyRoom) {
    lobbyRoom.send(createClientMessage({ type: 'ping', timestamp }));
  }
}

// Ping interval
setInterval(sendPing, 5000);
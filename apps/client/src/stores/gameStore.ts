// Game Store - Zustand state management

import { create } from 'zustand';
import { VehicleState, NpcState } from '@serverbros/protocol';
import { Vec2 } from '@serverbros/shared';

export type FxEvent =
  | { kind: 'shot'; shooterId: string; x0: number; y0: number; x1: number; y1: number; hitId: string | null }
  | { kind: 'impact'; x: number; y: number; hitId: string | null }
  | { kind: 'hit'; victimId: string; damage: number; headshot: boolean };


// crypto.randomUUID() only exists in secure contexts (HTTPS/localhost).
// The game can be served over plain HTTP, so fall back to a simple ID.
function createId(): string {
  const c = typeof globalThis !== 'undefined' ? (globalThis as any).crypto : undefined;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

interface Player {
  id: string;
  username: string;
  characterName: string;
  position: Vec2;
  health: number;
  armor: number;
  stamina: number;
  cash: number;
  bank: number;
  wantedLevel: number;
  gangId: string | null;
  isInVehicle: boolean;
  currentVehicleId: string | null;
  vehicleSeat: number;
  animationState: string;
  aimDirection: Vec2;
  velocity?: Vec2;
  dead?: boolean;
  /** model id straight from the server schema */
  skinId?: string;
  appearance?: { skinId?: string; hairId?: string; clothingId?: string };
}

interface GameState {
  // Connection
  isConnected: boolean;
  isAuthenticated: boolean;
  sessionToken: string | null;
  playerId: string | null;
  room: any | null;

  // Player
  currentCharacter: Player | null;
  characters: Player[];

  // Entities
  players: Map<string, Player>;
  vehicles: Map<string, VehicleState>;
  npcs: Map<string, NpcState>;

  // World
  serverTime: number;
  timeOfDay: number;
  weather: string;

  // Combat (client side for now)
  weaponName: string;
  ammo: number;
  magSize: number;
  reloading: boolean;
  setWeapon: (name: string, magSize: number) => void;
  setAmmo: (ammo: number) => void;
  setReloading: (reloading: boolean) => void;

  // UI
  chatMessages: Array<{ channel: string; sender: string; message: string; timestamp: number }>;
  notifications: Array<{ id: string; level: string; title: string; message: string }>;

  // Actions
  setConnected: (connected: boolean) => void;
  setAuthenticated: (authenticated: boolean) => void;
  setSessionToken: (token: string | null) => void;
  setPlayerId: (id: string | null) => void;
  setRoom: (room: any) => void;
  setCharacters: (chars: Player[]) => void;
  selectCharacter: (char: Player) => void;
  clearCharacter: () => void;
  updatePlayer: (id: string, data: Partial<Player>) => void;
  addPlayer: (player: Player) => void;
  upsertPlayer: (id: string, data: Partial<Player>) => void;
  removePlayer: (id: string) => void;

  /** combat effects pushed by the server, drained by the Phaser scene */
  pendingFx: FxEvent[];
  addFx: (fx: FxEvent) => void;
  clearFx: () => void;
  updateVehicle: (id: string, data: Partial<VehicleState>) => void;
  addVehicle: (vehicle: VehicleState) => void;
  removeVehicle: (id: string) => void;
  updateNpc: (id: string, data: Partial<NpcState>) => void;
  addNpc: (npc: NpcState) => void;
  removeNpc: (id: string) => void;
  setServerTime: (time: number) => void;
  setTimeOfDay: (time: number) => void;
  setWeather: (weather: string) => void;
  addChatMessage: (msg: { channel: string; sender: string; message: string; timestamp: number }) => void;
  addNotification: (notif: { level: string; title: string; message: string }) => void;
  removeNotification: (id: string) => void;
  reset: () => void;
}

const initialState = {
  isConnected: false,
  isAuthenticated: false,
  sessionToken: null,
  playerId: null,
  room: null,
  currentCharacter: null,
  characters: [],
  players: new Map<string, Player>(),
  vehicles: new Map<string, VehicleState>(),
  npcs: new Map<string, NpcState>(),
  serverTime: 0,
  timeOfDay: 12,
  weather: 'clear',
  chatMessages: [],
  notifications: [],
  weaponName: 'Pistole',
  ammo: 12,
  magSize: 12,
  reloading: false,
};

export const useGameStore = create<GameState>()((set) => ({
  ...initialState,

  setWeapon: (name, magSize) => set({ weaponName: name, magSize, ammo: magSize }),
  setAmmo: (ammo) => set({ ammo }),
  setReloading: (reloading) => set({ reloading }),

  setConnected: (connected) => set({ isConnected: connected }),
  setAuthenticated: (authenticated) => set({ isAuthenticated: authenticated }),
  setSessionToken: (token) => set({ sessionToken: token }),
  setPlayerId: (id) => set({ playerId: id }),
  setRoom: (room) => set({ room }),
  setCharacters: (chars) => set({ characters: chars }),

  selectCharacter: (char) => set({ currentCharacter: char }),
  clearCharacter: () => set({ currentCharacter: null }),

  updatePlayer: (id, data) => set((state) => {
    const players = new Map(state.players);
    const existing = players.get(id);
    if (existing) {
      players.set(id, { ...existing, ...data });
    }
    return { players };
  }),

  addPlayer: (player) => set((state) => {
    const players = new Map(state.players);
    players.set(player.id, player);
    return { players };
  }),

  // the server never tells the client "this player is new": every state patch
  // just carries positions, so the store has to create the entry on first sight
  upsertPlayer: (id: string, data: Partial<Player>) => set((state) => {
    const players = new Map(state.players);
    const existing = players.get(id);
    players.set(id, existing ? { ...existing, ...data } : ({ id, ...data } as any));
    return { players };
  }),

  pendingFx: [],

  addFx: (fx) => set((state) => ({ pendingFx: [...state.pendingFx, fx].slice(-32) })),
  clearFx: () => set({ pendingFx: [] }),

  removePlayer: (id) => set((state) => {
    const players = new Map(state.players);
    players.delete(id);
    return { players };
  }),

  updateVehicle: (id, data) => set((state) => {
    const vehicles = new Map(state.vehicles);
    const existing = vehicles.get(id);
    if (existing) {
      vehicles.set(id, { ...existing, ...data });
    }
    return { vehicles };
  }),

  addVehicle: (vehicle) => set((state) => {
    const vehicles = new Map(state.vehicles);
    vehicles.set(vehicle.id, vehicle);
    return { vehicles };
  }),

  removeVehicle: (id) => set((state) => {
    const vehicles = new Map(state.vehicles);
    vehicles.delete(id);
    return { vehicles };
  }),

  updateNpc: (id, data) => set((state) => {
    const npcs = new Map(state.npcs);
    const existing = npcs.get(id);
    if (existing) {
      npcs.set(id, { ...existing, ...data });
    }
    return { npcs };
  }),

  addNpc: (npc) => set((state) => {
    const npcs = new Map(state.npcs);
    npcs.set(npc.id, npc);
    return { npcs };
  }),

  removeNpc: (id) => set((state) => {
    const npcs = new Map(state.npcs);
    npcs.delete(id);
    return { npcs };
  }),

  setServerTime: (time) => set({ serverTime: time }),
  setTimeOfDay: (time) => set({ timeOfDay: time }),
  setWeather: (weather) => set({ weather }),

  addChatMessage: (msg) => set((state) => ({
    chatMessages: [...state.chatMessages.slice(-99), msg],
  })),

  addNotification: (notif) => set((state) => ({
    // crypto.randomUUID() is unavailable on plain HTTP origins (non-secure context)
    notifications: [...state.notifications, { ...notif, id: createId() }],
  })),

  removeNotification: (id) => set((state) => ({
    notifications: state.notifications.filter(n => n.id !== id),
  })),

  reset: () => set(initialState),
}));
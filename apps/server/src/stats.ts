// Live session registry — powers the public status bar on the menu screen.
// A session is ref-counted per room, so the brief overlap while a player
// transfers from the lobby into the game room never drops the count to zero.

const sessions = new Map<string, number>();

export const MAX_PLAYERS = 32;
export const GAME_MODE = "Free-for-all";

export function registerSession(sessionId: string): void {
  sessions.set(sessionId, (sessions.get(sessionId) ?? 0) + 1);
}

export function unregisterSession(sessionId: string): void {
  const next = (sessions.get(sessionId) ?? 0) - 1;
  if (next > 0) sessions.set(sessionId, next);
  else sessions.delete(sessionId);
}

export function onlineCount(): number {
  return sessions.size;
}

export function statsPayload(): {
  online: number;
  maxPlayers: number;
  mode: string;
} {
  return { online: sessions.size, maxPlayers: MAX_PLAYERS, mode: GAME_MODE };
}

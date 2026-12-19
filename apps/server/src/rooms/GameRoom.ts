// Game Room - Main gameplay simulation room (Colyseus state-based)

import { Room, Client, ServerError } from "colyseus";
import { Arena, controls, type Keys } from "@serverbros/shared";
import { verifySessionToken } from "../authentication/session.js";
import { getDatabase, schema } from "../database/index.js";
import { sql } from "drizzle-orm";
import { registerSession, unregisterSession } from "../stats.js";
export const liveGames = new Map<
  string,
  { roomId: string; sessions: Set<string>; players: Set<string> }
>();
export class GameRoom extends Room {
  maxClients = 8;
  private arena = new Arena();
  private keys = new Map<string, Keys>();
  private last = new Map<string, number>();
  private quotas = new Map<string, number>();
  onCreate() {
    liveGames.set(this.roomId, {
      roomId: this.roomId,
      sessions: new Set(),
      players: new Set(),
    });
    this.onMessage("keys", (c: Client, data: unknown) => {
      const id = c.sessionId,
        n = this.quotas.get(id) ?? 0;
      if (n >= 65) return;
      this.quotas.set(id, n + 1);
      const k = controls.safeParse(data);
      if (k.success && k.data.seq > (this.keys.get(id)?.seq ?? -1)) {
        this.keys.set(id, k.data);
        this.last.set(id, Date.now());
      }
    });
    this.setSimulationInterval(() => {
      if (this.arena.time % 30 === 0) this.quotas.clear();
      for (const [id, t] of this.last)
        if (Date.now() - t > 250) this.keys.delete(id);
      this.arena.tick(this.keys);
      if (this.arena.time % 2 === 0)
        for (const c of this.clients)
          if (this.arena.people.has(c.sessionId))
            c.send("frame", this.arena.view(c.sessionId));
    }, 1000 / 30);
  }
  onJoin(c: Client, options: { characterId?: string; sessionToken?: string }) {
    const id = c.sessionId;
    let name = "Gast-" + id.slice(0, 4);
    if (options.characterId !== undefined) {
      const auth =
        typeof options.sessionToken === "string" &&
        verifySessionToken(options.sessionToken);
      if (!auth || typeof options.characterId !== "string")
        throw new ServerError(403, "Session ungültig");
      const row = getDatabase()
        .select()
        .from(schema.characters)
        .where(
          sql`${schema.characters.id}=${options.characterId} AND ${schema.characters.userId}=${auth.userId}`,
        )
        .get();
      if (!row) throw new ServerError(403, "Figur unbekannt");
      name = row.name;
    }
    this.arena.join(id, name);
    registerSession(id);
    const l = liveGames.get(this.roomId)!;
    l.sessions.add(id);
    l.players.add(id);
  }
  onLeave(c: Client) {
    const id = c.sessionId;
    unregisterSession(id);
    this.keys.delete(id);
    this.last.delete(id);
    this.quotas.delete(id);
    this.arena.people.delete(id);
    const l = liveGames.get(this.roomId);
    l?.sessions.delete(id);
    l?.players.delete(id);
  }
  onDispose() {
    liveGames.delete(this.roomId);
  }
}

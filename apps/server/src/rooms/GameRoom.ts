// Game Room - Main gameplay simulation room (Colyseus state-based)

import { Room, Client, ServerError } from "@colyseus/core";
import {
  Arena,
  arenaSkin,
  guestSkin,
  selectGuest,
  controls,
  ShoutDeck,
  type ArenaSkin,
  type Keys,
} from "@serverbros/shared";
import { verifySessionToken } from "../authentication/session.js";
import { getDatabase, schema } from "../database/index.js";
import { sql } from "drizzle-orm";
import { registerSession, unregisterSession } from "../stats.js";
interface JoinOptions {
  characterId?: unknown;
  sessionToken?: unknown;
  guestSkin?: unknown;
}
export const liveGames = new Map<
  string,
  { roomId: string; sessions: Set<string>; players: Set<string> }
>();
export class GameRoom extends Room {
  maxClients = 8;
  // Colyseus constructs production rooms without arguments. Only server code
  // can supply another simulation; matchmaking options never reach this seam.
  constructor(private readonly arena = new Arena()) {
    super();
  }
  private shouts = new ShoutDeck();
  private keys = new Map<string, Keys>();
  private edges = new Map<string, Keys>();
  private last = new Map<string, number>();
  private quotas = new Map<string, number>();
  onCreate() {
    liveGames.set(this.roomId, {
      roomId: this.roomId,
      sessions: new Set(),
      players: new Set(),
    });
    this.onMessage("shout", (client: Client, radio: unknown) => {
      const actor = this.arena.people.get(client.sessionId);
      if (!actor || actor.dead || !actor.hp) return;
      const event = this.shouts.pick(
        actor.id,
        performance.now(),
        radio === true,
      );
      if (!event) return;
      for (const listener of this.clients) {
        if (!this.arena.people.has(listener.sessionId)) continue;
        // Never leak hidden players via voice events.
        if (this.arena.view(listener.sessionId).players.includes(actor))
          listener.send("shout", event);
      }
    });
    this.onMessage("keys", (c: Client, data: unknown) => {
      const id = c.sessionId,
        n = this.quotas.get(id) ?? 0;
      if (n >= 65) return;
      this.quotas.set(id, n + 1);
      const k = controls.safeParse(data);
      if (k.success && k.data.seq > (this.keys.get(id)?.seq ?? -1)) {
        // Do not lose a short press when several packets arrive before one server tick.
        const edge = this.edges.get(id);
        this.edges.set(id, {
          ...k.data,
          use: !!(edge?.use || k.data.use),
          reload: !!(edge?.reload || k.data.reload),
          fire: !!(edge?.fire || k.data.fire),
          // Preserve the click's aim when a release arrives in the same step.
          ...(edge?.tap && edge.slot === k.data.slot
            ? {
                tap: true,
                angle: edge.angle,
                aimPoint: edge.aimPoint,
                focus: edge.focus,
              }
            : {}),
          roll: !!(edge?.roll || k.data.roll),
        });
        this.keys.set(id, k.data);
        this.last.set(id, Date.now());
      }
    });
    this.setSimulationInterval(() => {
      if (this.arena.time % 30 === 0) this.quotas.clear();
      for (const [id, t] of this.last)
        if (Date.now() - t > 250) {
          this.keys.delete(id);
          this.edges.delete(id);
        }
      this.arena.tick(new Map([...this.keys, ...this.edges]));
      this.edges.clear();
      if (this.arena.time % 2 === 0)
        for (const c of this.clients)
          if (this.arena.people.has(c.sessionId))
            c.send("frame", this.arena.view(c.sessionId));
    }, 1000 / 30);
  }
  onJoin(c: Client, options: JoinOptions = {}) {
    const id = c.sessionId;
    let skin: ArenaSkin;
    let name: string;
    // Account fields always require ownership, even alongside a guest choice.
    if ("characterId" in options || "sessionToken" in options) {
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
      skin = arenaSkin(row.skinId);
    } else if ("guestSkin" in options) {
      const guest = selectGuest(
        options,
        [...this.arena.people.values()].map((a) => a.name),
      );
      if (!guest) throw new ServerError(400, "Gastfigur ungültig");
      name = guest.name;
      skin = guest.skin;
    } else {
      name = "Gast-" + id.slice(0, 4);
      skin = guestSkin([...this.arena.people.values()].map((a) => a.skin));
    }
    this.arena.join(id, name).skin = skin;
    registerSession(id);
    const l = liveGames.get(this.roomId)!;
    l.sessions.add(id);
    l.players.add(id);
  }
  onLeave(c: Client) {
    const id = c.sessionId;
    unregisterSession(id);
    this.keys.delete(id);
    this.edges.delete(id);
    this.last.delete(id);
    this.quotas.delete(id);
    this.shouts.leave(id);
    const actor = this.arena.people.get(id);
    if (actor) {
      actor.dead = 1;
      this.arena.leave(actor);
    }
    this.arena.people.delete(id);
    const l = liveGames.get(this.roomId);
    l?.sessions.delete(id);
    l?.players.delete(id);
  }
  onDispose() {
    liveGames.delete(this.roomId);
  }
}

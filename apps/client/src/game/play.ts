import { Client, type Room } from "colyseus.js";
import type { Frame, SelectableSkin } from "@serverbros/shared";
import { openDisplay } from "./graphics";
import { mount } from "./scene";

type Session =
  | { kind: "training" }
  | { kind: "guest"; skin?: SelectableSkin }
  | { kind: "account"; room: Room };

// A server that ignores guestSkin must not silently pick a different outfit.
function confirmSkin(room: Room, skin: SelectableSkin, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const closed = () => finish(false);
    const off = room.onMessage<Frame>("frame", ({ players }) => {
      const me = players.find((p) => p.id === room.sessionId);
      if (me) finish(me.skin === skin);
    });
    function finish(accepted: boolean) {
      off();
      room.onLeave.remove(closed);
      signal.removeEventListener("abort", closed);
      if (accepted) resolve();
      else reject(new Error("No matching guest"));
    }
    room.onLeave(closed);
    signal.addEventListener("abort", closed, { once: true });
  });
}

/** A session owns its display and any room it joined. The account flow lends
 * its existing room to the canvas; unmounting must not disconnect it. */
export async function startSession(
  host: HTMLElement,
  session: Session,
  signal = new AbortController().signal,
) {
  signal.throwIfAborted();
  const display = await openDisplay(undefined, signal);
  let room = session.kind === "account" ? session.room : undefined;
  let unmount: (() => void) | undefined;
  let released = false;
  function release() {
    if (released) return;
    released = true;
    signal.removeEventListener("abort", release);
    try {
      unmount?.();
    } finally {
      display.dispose();
      if (session.kind === "guest") void room?.leave(false);
    }
  }
  signal.addEventListener("abort", release, { once: true });
  try {
    signal.throwIfAborted();
    if (session.kind === "guest") {
      const client = new Client(location.origin.replace(/^http/, "ws"));
      const options = session.skin ? { guestSkin: session.skin } : {};
      room = await client.joinOrCreate("game", options);
      // Matchmaking itself cannot be cancelled. A late reservation belongs
      // to the abandoned attempt, never to the user's next selection.
      if (signal.aborted) {
        void room.leave(false);
        signal.throwIfAborted();
      }
      if (session.skin && room.connection.isOpen) {
        await confirmSkin(room, session.skin, signal);
        signal.throwIfAborted();
      }
    }
    if (room && !room.connection.isOpen) throw new Error("Room closed");
    unmount = mount(host, display, {
      room,
      streetView: session.kind === "guest" && !!session.skin,
    });
    return release;
  } catch (error) {
    release();
    throw error;
  }
}

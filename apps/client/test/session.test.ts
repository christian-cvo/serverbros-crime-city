import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Room } from "colyseus.js";
import { startSession } from "../src/game/play";

const api = vi.hoisted(() => ({
  open: vi.fn(),
  join: vi.fn(),
  mount: vi.fn(),
  unmount: vi.fn(),
  dispose: vi.fn(),
}));
vi.mock("../src/game/graphics", () => ({ openDisplay: api.open }));
vi.mock("../src/game/scene", () => ({ mount: api.mount }));
vi.mock("colyseus.js", () => ({
  Client: class {
    joinOrCreate = api.join;
  },
}));
const host = {} as HTMLElement;
const display = { dispose: api.dispose };
const guest = { kind: "guest", skin: "lpc_nova" } as const;
function makeRoom() {
  const off = vi.fn();
  const onLeave = Object.assign(vi.fn(), { remove: vi.fn() });
  return {
    sessionId: "me",
    connection: { isOpen: true },
    onLeave,
    leave: vi.fn(),
    onMessage: vi.fn().mockReturnValue(off),
    off,
  };
}

beforeEach(() => {
  vi.stubGlobal("location", { origin: "https://example.test" });
  api.open.mockResolvedValue(display);
  api.mount.mockReturnValue(api.unmount);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe("arena session ownership", () => {
  it("never connects for training and disposes once", async () => {
    const close = await startSession(host, { kind: "training" });
    expect(api.join).not.toHaveBeenCalled();
    close();
    close();
    expect(api.unmount).toHaveBeenCalledOnce();
    expect(api.dispose).toHaveBeenCalledOnce();
  });
  it("does not leave an account room on React cleanup", async () => {
    const room = makeRoom();
    const request = new AbortController();
    const close = await startSession(
      host,
      { kind: "account", room: room as unknown as Room },
      request.signal,
    );
    request.abort();
    close();
    expect(api.unmount).toHaveBeenCalledOnce();
    expect(api.dispose).toHaveBeenCalledOnce();
    expect(room.leave).not.toHaveBeenCalled();
  });
  it("cannot start matchmaking if the display resolves after cancellation", async () => {
    const request = new AbortController();
    const pending = startSession(host, guest, request.signal);
    request.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect(api.join).not.toHaveBeenCalled();
    expect(api.dispose).toHaveBeenCalledOnce();
  });
  it("releases graphics immediately and leaves a late reservation", async () => {
    const request = new AbortController(),
      room = makeRoom();
    let accept!: (room: ReturnType<typeof makeRoom>) => void;
    api.join.mockReturnValue(
      new Promise((resolve) => {
        accept = resolve;
      }),
    );
    const pending = startSession(host, guest, request.signal);
    await vi.waitFor(() =>
      expect(api.join).toHaveBeenCalledWith("game", { guestSkin: guest.skin }),
    );
    request.abort();
    expect(api.dispose).toHaveBeenCalledOnce();
    accept(room);
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect(room.leave).toHaveBeenCalledOnce();
    expect(room.leave).toHaveBeenCalledWith(false);
    expect(api.mount).not.toHaveBeenCalled();
  });
  it.each(["mismatch", "abort", "disconnect", "match"])(
    "removes handshake listeners on %s",
    async (outcome) => {
      const request = new AbortController(),
        room = makeRoom();
      api.join.mockResolvedValue(room);
      const pending = startSession(host, guest, request.signal);
      await vi.waitFor(() => expect(room.onMessage).toHaveBeenCalledOnce());
      const frame = room.onMessage.mock.calls[0][1];
      frame({ players: [{ id: "other", skin: guest.skin }] });
      expect(room.off).not.toHaveBeenCalled();
      if (outcome === "abort") request.abort();
      else if (outcome === "disconnect") room.onLeave.mock.calls[0][0]();
      else
        frame({
          players: [
            { id: "me", skin: outcome === "match" ? guest.skin : "lpc_chris" },
          ],
        });
      if (outcome === "match") {
        const close = await pending;
        expect(api.mount).toHaveBeenCalledWith(host, display, {
          room,
          streetView: true,
        });
        close();
        request.abort();
      } else {
        await expect(pending).rejects.toThrow();
        expect(api.mount).not.toHaveBeenCalled();
      }
      expect(room.off).toHaveBeenCalledOnce();
      expect(room.onLeave.remove).toHaveBeenCalledWith(
        room.onLeave.mock.calls[0][0],
      );
      expect(room.leave).toHaveBeenCalledOnce();
      expect(api.dispose).toHaveBeenCalledOnce();
    },
  );
  it("cleans up an anonymous join even if mounting failed", async () => {
    const room = makeRoom();
    api.join.mockResolvedValue(room);
    api.mount.mockImplementationOnce(() => {
      throw new Error("mount failed");
    });
    await expect(startSession(host, { kind: "guest" })).rejects.toThrow(
      "mount failed",
    );
    expect(api.join).toHaveBeenCalledWith("game", {});
    expect(room.leave).toHaveBeenCalledOnce();
    expect(api.dispose).toHaveBeenCalledOnce();
  });
});

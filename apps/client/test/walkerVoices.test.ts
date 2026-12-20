import { readFileSync } from "node:fs";
import { afterEach, expect, it, vi } from "vitest";
import { walkerVoices } from "../src/game/walkerVoices";

const nextTurn = () => new Promise<void>((done) => setTimeout(done, 0));
afterEach(() => {
  vi.unstubAllGlobals();
});

it("selects a distinct shipped sound for every server outfit and pose", async () => {
  const files = new Map<string, AudioBuffer>();
  const identity = new Map<string, AudioBuffer>();
  const request = vi.fn(async (url: string) => {
    const bytes = readFileSync(new URL(`../public${url}`, import.meta.url));
    const clip = { length: bytes.byteLength } as AudioBuffer;
    files.set(url, clip);
    identity.set(bytes.toString("base64"), clip);
    return new Response(bytes);
  });
  vi.stubGlobal("fetch", request);
  const controller = new AbortController();
  const lookup = walkerVoices(
    {
      decodeAudioData: async (bytes) => {
        const file = identity.get(Buffer.from(bytes).toString("base64"));
        if (!file) throw Error("No matching file");
        return file;
      },
    },
    controller.signal,
  );
  expect(lookup("snarl", 2)).toBeUndefined(); // No pending promise or delayed playback.
  await nextTurn();
  const found = new Set<AudioBuffer>();
  for (const kind of ["groan", "snarl"] as const)
    for (const variant of [0, 1, 2]) {
      const cue = lookup(kind, variant);
      expect(cue).toBeDefined();
      expect(cue).toBe(files.get(`/assets/walkers/${kind}-${variant}.mp3`));
      found.add(cue!);
    }
  expect(found.size).toBe(6);
  expect(lookup("snarl", -1)).toBeUndefined();
  expect(lookup("groan", 3)).toBeUndefined();
  expect(request).toHaveBeenCalledTimes(6);
  controller.abort();
  expect(lookup("groan", 0)).toBeUndefined();
});

it("falls back immediately, retries only a failed cue and coalesces overlapping requests", async () => {
  let failures = 1;
  const request = vi.fn(async (url: string) => {
    if (url.endsWith("snarl-1.mp3") && failures-- > 0)
      return new Response(null, { status: 404 });
    return new Response("audio");
  });
  vi.stubGlobal("fetch", request);
  const clip = {} as AudioBuffer;
  const lookup = walkerVoices(
    { decodeAudioData: async () => clip },
    new AbortController().signal,
  );
  await nextTurn();
  expect(lookup("groan", 1)).toBe(clip);
  expect(lookup("snarl", 1)).toBeUndefined();
  expect(lookup("snarl", 1)).toBeUndefined();
  expect(request).toHaveBeenCalledTimes(7);
  await nextTurn();
  expect(lookup("snarl", 1)).toBe(clip);
  expect(request).toHaveBeenCalledTimes(7);
});

it("drops late decodes when leaving the arena", async () => {
  const controller = new AbortController();
  let finish!: (clip: AudioBuffer) => void;
  const pending = new Promise<AudioBuffer>((done) => {
    finish = done;
  });
  const decodeAudioData = vi.fn(() => pending);
  const request = vi.fn(async () => new Response("audio"));
  vi.stubGlobal("fetch", request);
  const lookup = walkerVoices({ decodeAudioData }, controller.signal);
  await nextTurn();
  expect(decodeAudioData).toHaveBeenCalledTimes(6);
  controller.abort();
  finish({} as AudioBuffer);
  await nextTurn();
  expect(lookup("groan", 1)).toBeUndefined();
  expect(request).toHaveBeenCalledTimes(6);
});

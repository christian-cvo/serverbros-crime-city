// The server chooses the uniform. Use that same index on every listener;
// never send audio or an arbitrary asset URL across the game socket.
const variants = [0, 1, 2];
const calls = ["groan", "snarl"] as const;
type Call = (typeof calls)[number];

/** Warm a small bank on audio unlock. A cold or missing clip must never delay a bite warning. */
export function walkerVoices(
  ctx: Pick<BaseAudioContext, "decodeAudioData">,
  signal: AbortSignal,
) {
  const buffers = new Map<string, AudioBuffer | null>();
  async function load(key: string) {
    buffers.set(key, null); // In flight. One request even for simultaneous spawns.
    try {
      const response = await fetch(`/assets/walkers/${key}.mp3`, { signal });
      if (!response.ok) throw Error("Missing walker cue");
      const data = await response.arrayBuffer();
      if (signal.aborted) return;
      const clip = await ctx.decodeAudioData(data);
      if (!signal.aborted) buffers.set(key, clip);
    } catch {
      // Retry on a future cue, never replay a late one.
      buffers.delete(key);
    }
  }
  signal.addEventListener("abort", () => buffers.clear(), { once: true });
  if (!signal.aborted)
    for (const variant of variants)
      for (const call of calls) void load(`${call}-${variant}`);

  return (call: Call, variant: number) => {
    if (signal.aborted || !variants.includes(variant)) return;
    const key = `${call}-${variant}`;
    if (!buffers.has(key)) void load(key);
    return buffers.get(key) ?? undefined;
  };
}

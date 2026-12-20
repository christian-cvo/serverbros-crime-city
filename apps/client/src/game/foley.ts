import { volumeControl } from "./volume";
import { motorMix } from "./motors";
import { walkerVoices } from "./walkerVoices";
import {
  shoutUrl,
  type Shout,
  type Actor,
  type Frame,
} from "@serverbros/shared";
// Original mono effects. Each buffer is synthesised once per audio context;
// the mixer, not another buffer allocation, handles each round in a burst.
const lengths = {
  pistol: 0.35,
  smg: 0.217,
  shotgun: 0.56,
  slap: 0.24,
  boom: 0.66,
  hit: 0.103,
  down: 0.26,
  release: 0.079,
  slide: 0.102,
  clatter: 0.237,
  insert: 0.118,
  rack: 0.166,
  shell: 0.085,
  glass: 0.315,
  steel: 0.258,
  stone: 0.147,
  shield: 0.205,
  wood: 0.144,
  hiss: 0.28,
  pump: 0.172,
  ding: 0.18,
  horn: 0.327,
  crash: 0.438,
  ignition: 0.519,
  splinter: 0.384,
  crumble: 0.473,
  shortCircuit: 0.542,
  payout: 0.461,
  fizz: 0.409,
  groan: 0.947,
  snarl: 0.456,
};
export type Cue = keyof typeof lengths;
export const reports: Cue[] = ["pistol", "smg", "shotgun", "slap"];
const tau = 2 * Math.PI;
function make(ctx: AudioContext, kind: Cue) {
  const rate = ctx.sampleRate,
    span = lengths[kind],
    buf = ctx.createBuffer(1, Math.ceil(rate * span), rate),
    pcm = buf.getChannelData(0);
  const low = kind === "shotgun" || kind === "boom",
    rapid = kind === "smg";
  let dark = 0,
    mid = 0,
    prev = 0,
    phase = 0;
  const base = kind === "boom" ? 48 : low ? 79 : rapid ? 172 : 114;
  const index =
    kind === "release"
      ? 1880
      : kind === "shell"
        ? 915
        : kind === "insert"
          ? 575
          : 1250;
  for (let i = 0; i < pcm.length; i++) {
    const t = i / rate,
      u = t / span;
    const n = Math.random() * 2 - 1,
      bright = n - prev;
    prev = n;
    dark += (n - dark) * (1 - Math.exp((-tau * 590) / rate));
    mid += (n - mid) * (1 - Math.exp((-tau * 3150) / rate));
    const tone = (freq: number) => Math.sin(tau * t * freq);
    let value = 0;
    if (kind === "pistol" || rapid || low) {
      // Sharp leading transient, dropping body, short mechanical clack and
      // two low reflections with different onsets for each silhouette.
      const snap =
        (0.69 * bright + 0.55 * n) * Math.exp(-t * (rapid ? 229 : 165));
      phase += (tau * (base + base * 2.35 * Math.exp(-t * 94))) / rate;
      const body =
        (0.51 * Math.sin(phase) + 1.85 * dark + 0.65 * mid) *
        Math.exp(-u * 6.9);
      const action =
        (0.24 * n + 0.13 * tone(base * 8.7)) *
        Math.exp(-Math.abs(t - (rapid ? 0.026 : 0.048)) * 290);
      let tail = 0;
      for (const offset of [span * 0.265, span * 0.54])
        if (t > offset)
          tail +=
            (dark * 0.89 + 0.24 * mid) * Math.exp((-(t - offset) * 9) / span);
      value =
        Math.tanh(
          (snap * (kind === "boom" ? 0.23 : 1) + body + tail + action) * 1.48,
        ) * 0.84;
    } else if (kind === "horn") {
      // Brass twin-note horn: fast attack and a tiny pitch sag on release.
      const a = tau * t * (1.008 - 0.008 * u);
      value =
        (0.33 * Math.sin(392 * a) +
          0.29 * Math.sin(492 * a) +
          0.13 * Math.sin(784 * a) +
          0.1 * Math.sin(984 * a) +
          0.045 * mid) *
        Math.min(1, 90 * t, 10 * (1 - u));
    } else if (kind === "crash") {
      const thud =
        (0.72 * tone(86) + 1.4 * dark + 0.49 * mid) * Math.exp(-u * 12);
      const rattle =
        (0.46 * bright + 0.26 * tone(458) + 0.21 * tone(651)) *
        (Math.exp(-Math.abs(t - 0.034) * 56) +
          0.37 * Math.exp(-Math.abs(t - 0.121) * 54));
      value = Math.tanh(thud + rattle + 0.22 * tone(139) * Math.exp(-u * 5));
    } else if (kind === "ignition") {
      const start = Math.max(0, u - 0.27);
      phase += (tau * (48 + 78 * Math.sin(start * 4.2))) / rate;
      const catchFire = Math.min(1, start * 13) * (1 - u);
      const crank =
        (0.68 * mid + 0.32 * tone(318)) *
        (0.57 + 0.43 * tone(17)) *
        Math.exp(-u * 6);
      value =
        crank +
        catchFire *
          (0.5 * Math.sin(phase) + 0.23 * Math.sin(phase * 2) + 0.86 * dark);
    } else if (kind === "payout") {
      value = 0;
      for (const [start, hz] of [
        [0, 987],
        [0.072, 1319],
        [0.141, 1976],
      ]) {
        const d = t - start;
        if (d > 0)
          value +=
            (0.45 * tone(hz) +
              0.17 * tone(hz * 2.013) +
              0.46 * n * Math.exp(-d * 170)) *
            Math.exp(-d * 16);
      }
    } else if (kind === "fizz") {
      value =
        0.55 * bright * Math.exp(-t * 7) +
        (0.73 * mid + 0.32 * tone(980)) * Math.exp(-Math.abs(t - 0.034) * 171) +
        0.32 * mid * Math.exp(-Math.abs(t - 0.13) * 32);
    } else if (
      kind === "splinter" ||
      kind === "crumble" ||
      kind === "shortCircuit"
    ) {
      // Initial body, followed by staggered slats, gravel or arcing contacts.
      const wood = kind === "splinter",
        electric = kind === "shortCircuit";
      value =
        (dark * 2.1 + 0.6 * mid + 0.53 * tone(wood ? 158 : 87)) *
        Math.exp(-u * 12);
      for (const [j, delay] of [0.018, 0.062, 0.105, 0.197, 0.306].entries()) {
        const d = t - delay;
        if (d < 0) continue;
        const tail = electric
          ? 0.54 * bright + 0.32 * tone(760 + j * 139)
          : wood
            ? 0.61 * mid + 0.37 * tone(486 - j * 57)
            : dark * 1.33 + 0.63 * mid;
        value +=
          tail *
          Math.exp(-d * (wood ? 81 : electric ? 43 : 32)) *
          (1 - j * 0.132);
      }
      if (electric)
        value +=
          0.29 * Math.sin(tau * (1170 * t - 795 * t * t)) * Math.exp(-u * 3);
    } else if (kind === "slap") {
      value =
        mid * 0.44 * Math.sin(Math.PI * u) +
        (0.83 * n + 0.53 * tone(147)) * Math.exp(-Math.abs(u - 0.27) * 12);
    } else if (kind === "hit" || kind === "down" || kind === "shield") {
      const pitch = kind === "down" ? 850 : kind === "shield" ? 520 : 1290;
      value =
        (0.64 * bright + 0.24 * mid) * Math.exp(-u * 27) +
        (0.51 * tone(pitch) + 0.34 * tone(pitch * 1.516)) * Math.exp(-u * 5);
      if (kind === "down" && t > 0.056)
        value += 0.47 * tone(1700) * Math.exp(-(t - 0.056) * 22);
    } else if (kind === "clatter") {
      // A hollow metal knock on the pavement, then a smaller second contact.
      const hit =
        Math.exp(-t * 48) +
        (t > 0.173 ? 0.47 * Math.exp(-(t - 0.173) * 64) : 0);
      value =
        hit *
        (1.14 * mid +
          0.201 * bright +
          0.29 * tone(422) +
          0.19 * tone(907) +
          0.095 * tone(1722));
    } else if (kind === "slide") {
      const latch = Math.exp(-t * 183),
        stop = t > 0.034 ? Math.exp(-(t - 0.034) * 69) : 0;
      value =
        (0.52 * bright + 0.17 * tone(1631)) * latch +
        0.33 * mid * Math.exp(-t * 26) +
        stop * (0.56 * n + 0.36 * tone(826) + 0.27 * tone(404));
    } else if (kind === "steel" || kind === "glass" || kind === "ding") {
      const pitch = kind === "glass" ? 2630 : kind === "ding" ? 3445 : 1760;
      value =
        (0.7 * bright + 0.4 * mid) * Math.exp(-u * 42) +
        (0.43 * tone(pitch) +
          0.29 * tone(pitch * 1.79) +
          0.18 * tone(pitch * 2.61)) *
          Math.exp(-u * 6);
      if (kind === "glass")
        value +=
          (0.46 * n + 0.3 * tone(4821)) *
          Math.exp(-u * 2.9) *
          Math.abs(tone(34));
    } else if (kind === "groan" || kind === "snarl") {
      // Network/codec fallback only: keep the telegraph audible on time.
      const warning = kind === "snarl",
        swell = Math.sin(Math.PI * u);
      phase +=
        (tau *
          ((warning ? 101 : 79) +
            (warning ? 43 : 25) * swell -
            20 * u +
            4 * tone(5) +
            dark * 18)) /
        rate;
      const rasp =
        Math.sin(phase) +
        0.61 * Math.sin(phase * 2.013) +
        0.4 * Math.sin(phase * 3.054) +
        0.29 * Math.sin(phase * 5.03 + tone(3));
      value =
        Math.tanh(0.51 * rasp + 0.95 * dark + mid * (warning ? 0.38 : 0.14)) *
        swell *
        (0.82 + 0.14 * tone(21));
    } else if (kind === "stone" || kind === "wood" || kind === "hiss") {
      value =
        kind === "hiss"
          ? bright * 0.56 * Math.sin(Math.PI * u)
          : (0.87 * mid + dark + 0.21 * tone(kind === "wood" ? 341 : 161)) *
            Math.exp(-u * 6);
    } else {
      const sliding = kind === "rack" || kind === "pump";
      const impulse =
        Math.exp(-22 * u) +
        0.8 * Math.exp(-36 * Math.abs(u - (sliding ? 0.75 : 0.29)));
      value =
        (0.98 * n + 0.34 * tone(index) + 0.21 * tone(index * 2.35)) * impulse +
        (sliding ? 0.29 * (n + mid) * Math.sin(u * Math.PI) : 0);
    }
    pcm[i] = Math.max(-1, Math.min(1, value)) * Math.min(1, (1 - u) * 30);
  }
  return buf;
}
// Sample a short window of the active voice, not the master bus (gunfire)
// or the much longer subtitle lifetime. No analyser nodes or per-frame copies.
export function speechLevel(pcm: Float32Array, rate: number, elapsed: number) {
  const start = Math.floor(elapsed * rate);
  if (start < 0 || start >= pcm.length) return 0;
  const end = Math.min(pcm.length, start + Math.ceil(rate * 0.036));
  let energy = 0;
  for (let i = start; i < end; i += 4) energy += pcm[i] ** 2;
  return Math.min(1, Math.sqrt(energy / Math.ceil((end - start) / 4)) * 8);
}
export function foley(signal: AbortSignal, host: HTMLElement) {
  const cache = new Map<Cue, AudioBuffer>();
  let audio: AudioContext | undefined,
    bus: GainNode | undefined,
    walkers: ReturnType<typeof walkerVoices> | undefined,
    traffic: ReturnType<typeof motorMix> | undefined,
    muted = false,
    master = 0;
  function enable() {
    if (!window.AudioContext) return;
    if (!audio) {
      audio = new AudioContext({ latencyHint: "interactive" });
      bus = audio.createGain();
      bus.gain.value = master;
      const limiter = audio.createDynamicsCompressor();
      limiter.threshold.value = -7;
      limiter.ratio.value = 8;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.12;
      bus.connect(limiter).connect(audio.destination);
      traffic = motorMix(audio, bus);
      walkers = walkerVoices(audio, signal);
    }
    if (audio.state === "suspended") void audio.resume();
  }
  const voices = new Map<string, Promise<AudioBuffer>>();
  let voice: AudioBufferSourceNode | undefined,
    speaker: string | undefined,
    voiceStarted = 0,
    generation = 0;
  async function shout(
    event: Shout,
    skin: string,
    pan: number,
    volume: number,
  ) {
    const url = shoutUrl(skin, event);
    enable();
    if (!audio || !bus || muted || document.hidden || !url) return;
    const ctx = audio,
      output = bus,
      token = ++generation;
    let pending = voices.get(url);
    try {
      if (!pending)
        pending = fetch(url, { signal }).then(async (res) => {
          if (!res.ok) throw Error("Missing shout");
          return ctx.decodeAudioData(await res.arrayBuffer());
        });
      // Decoded PCM is much larger than the MP3. Never retain the entire catalogue.
      voices.delete(url);
      voices.set(url, pending);
      if (voices.size > 16) voices.delete(voices.keys().next().value!);
      const buffer = await pending;
      if (
        signal.aborted ||
        token !== generation ||
        muted ||
        document.hidden ||
        ctx.state !== "running"
      )
        return;
      voice?.stop();
      const src = ctx.createBufferSource(),
        gain = ctx.createGain(),
        panner = ctx.createStereoPanner();
      voice = src;
      src.buffer = buffer;
      gain.gain.value = volume;
      panner.pan.value = Math.max(-0.9, Math.min(0.9, pan));
      src.connect(gain).connect(panner).connect(output);
      src.onended = () => {
        if (voice === src) voice = undefined;
      };
      speaker = event.radio ? undefined : event.speaker;
      voiceStarted = ctx.currentTime;
      src.start(voiceStarted);
    } catch {
      if (voices.get(url) === pending) voices.delete(url);
    } // A missing file must not interrupt game audio or captions.
  }
  function stopVoice() {
    generation++;
    voice?.stop();
    voice = undefined;
  }
  const control = volumeControl(host, signal, (gain) => {
    master = gain;
    muted = master === 0;
    if (muted) stopVoice();
    if (audio && bus)
      bus.gain.setTargetAtTime(master, audio.currentTime, 0.005);
  });
  window.addEventListener("pointerdown", enable, { signal });
  window.addEventListener(
    "keydown",
    (e) => {
      enable();
      if (e.code === "KeyM" && !e.repeat && !e.ctrlKey && !e.metaKey) {
        if (e.altKey) {
          e.preventDefault();
          control.focus();
        } else control.toggle();
      }
    },
    { signal },
  );
  function silence() {
    stopVoice();
    traffic?.silence();
  }
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) silence();
    },
    { signal },
  );
  signal.addEventListener("abort", () => {
    silence();
    cache.clear();
    void audio?.close();
  });
  function play(kind: Cue, pan: number, volume: number, variant = 0) {
    if (!audio || !bus || muted || signal.aborted || volume < 0.005) return;
    const ctx = audio;
    const clip =
      kind === "groan" || kind === "snarl"
        ? walkers?.(kind, variant)
        : undefined;
    // Only procedural sounds belong in the shared, variant-independent cache.
    let buf = clip ?? cache.get(kind);
    if (!buf) {
      buf = make(ctx, kind);
      cache.set(kind, buf);
    }
    const src = ctx.createBufferSource(),
      stereo = ctx.createStereoPanner(),
      gain = ctx.createGain();
    src.buffer = buf;
    // One semitone below the original report, preserving per-shot variation.
    if (kind === "pistol" || kind === "smg" || kind === "shotgun")
      src.detune.value = -100;
    if (kind !== "hit" && kind !== "down")
      src.playbackRate.value = 0.965 + Math.random() * 0.07;
    stereo.pan.value = Math.min(0.94, Math.max(-0.94, pan));
    gain.gain.value = clip ? volume * 1.32 : volume;
    src.connect(gain).connect(stereo).connect(bus);
    src.start();
  }
  return {
    play,
    shout,
    speech(id: string) {
      if (!audio || !voice?.buffer || speaker !== id || muted) return 0;
      const sample = voice.buffer;
      return speechLevel(
        sample.getChannelData(0),
        sample.sampleRate,
        audio.currentTime - voiceStarted,
      );
    },
    silence,
    control,
    cars(
      f: Frame,
      me: Actor,
      pan: (p: Frame["cars"][number]) => number,
      last: number,
    ) {
      traffic?.update(f, me, pan, last, play);
    },
  };
}

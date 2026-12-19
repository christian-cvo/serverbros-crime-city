import { dist, type Actor, type Frame } from "@serverbros/shared";
import type { Cue } from "./foley";

type Auto = Frame["cars"][number];
type Layer = "gt" | "sport" | "tour" | "road" | "skid";
const styles: Layer[] = ["gt", "sport", "tour"];
const tau = 2 * Math.PI;
// One second of seamless mono material per layer. Combustion pulses and
// exhaust harmonics vary by car; tyres use independent filtered road noise.
function loop(ctx: AudioContext, kind: Layer) {
  const rate = ctx.sampleRate,
    buf = ctx.createBuffer(1, rate, rate),
    out = buf.getChannelData(0);
  const hz = kind === "gt" ? 46 : kind === "sport" ? 66 : 54;
  let low = 0,
    hiss = 0;
  for (let j = 0; j < rate; j++) {
    const t = j / rate,
      angle = t * tau,
      n = Math.random() * 2 - 1;
    low += (n - low) * (1 - Math.exp((-tau * 570) / rate));
    hiss += (n - hiss) * (1 - Math.exp((-tau * 2600) / rate));
    const seam = Math.min(1, t * 120, (1 - t) * 120);
    if (kind === "road") out[j] = (low * 1.6 + hiss * 0.36) * seam;
    else if (kind === "skid") {
      const squeal =
        angle * 735 + 2.7 * Math.sin(13 * angle) + 0.82 * Math.sin(41 * angle);
      out[j] =
        ((hiss - low) * 0.68 * seam +
          0.2 * Math.sin(squeal) +
          0.11 * Math.sin(1.4 * squeal)) *
        (0.8 + 0.2 * Math.sin(9 * angle));
    } else {
      // Integer cycle counts avoid a step at the loop point even at 44.1 kHz.
      const p =
        hz * angle + 0.21 * Math.sin(3 * angle) + 0.1 * Math.sin(7 * angle);
      const pulse = 0.47 + 0.53 * Math.max(0, Math.cos(p));
      const firing =
        0.4 * Math.sin(p) +
        0.31 * Math.sin(p * 2) +
        0.16 * Math.sin(p * 3 + 0.4) +
        0.09 * Math.sin(p * 6);
      const texture =
        kind === "gt"
          ? 0.26 * Math.sin(0.5 * p) + 0.12 * Math.sin(2.5 * p)
          : kind === "sport"
            ? 0.19 * Math.sin(4 * p) + 0.095 * Math.sin(8 * p)
            : 0.15 * Math.sin(1.5 * p);
      out[j] =
        Math.tanh(
          firing + texture + seam * pulse * (0.69 * low + 0.24 * hiss),
        ) *
        (0.84 +
          0.11 * Math.sin(angle * (hz / 2)) +
          0.05 * Math.sin(11 * angle));
    }
  }
  return buf;
}
export function gearbox(car: Auto) {
  const speed = Math.min(1, Math.abs(car.travel) / 0.46);
  const gear =
    car.travel < -0.008
      ? -1
      : speed < 0.018
        ? 0
        : speed < 0.37
          ? 1
          : speed < 0.7
            ? 2
            : 3;
  const rpm =
    gear === 3
      ? 0.46 + 1.6 * (speed - 0.7)
      : gear === 2
        ? 0.41 + 1.52 * (speed - 0.37)
        : Math.min(0.94, speed * 2.35);
  return {
    speed,
    gear,
    revs: Math.min(
      1,
      rpm + (!car.brake ? Math.abs(car.throttle) * 0.14 : 0) + car.skid * 0.16,
    ),
  };
}
export function motorMix(ctx: AudioContext, bus: GainNode) {
  const samples = new Map<Layer, AudioBuffer>();
  const engines = new Map<number, ReturnType<typeof start>>();
  function start(style: Layer) {
    const panner = ctx.createStereoPanner(),
      master = ctx.createGain();
    master.gain.value = 0;
    master.connect(panner).connect(bus);
    function layer(kind: Layer) {
      const audio = ctx.createBufferSource(),
        gain = ctx.createGain();
      let buf = samples.get(kind);
      if (!buf) {
        buf = loop(ctx, kind);
        samples.set(kind, buf);
      }
      audio.buffer = buf;
      audio.loop = true;
      gain.gain.value = 0;
      audio.connect(gain).connect(master);
      audio.start();
      return {
        adjust(pitch: number, level: number) {
          audio.playbackRate.setTargetAtTime(pitch, ctx.currentTime, 0.065);
          gain.gain.setTargetAtTime(level, ctx.currentTime, 0.035);
        },
        stop() {
          audio.stop(ctx.currentTime + 0.12);
        },
      };
    }
    const engine = layer(style),
      tyres = layer("road"),
      skid = layer("skid");
    let skidLevel = 0,
      lastMix = ctx.currentTime;
    return {
      update(car: Auto, pan: number, level: number) {
        const { speed, revs } = gearbox(car),
          now = ctx.currentTime;
        // Fail silent on a stale connection, even if rendering is suspended.
        master.gain.cancelScheduledValues(now);
        master.gain.setTargetAtTime(level, now, 0.032);
        master.gain.setTargetAtTime(0, now + 0.52, 0.075);
        panner.pan.setTargetAtTime(
          Math.max(-0.94, Math.min(0.94, pan)),
          now,
          0.048,
        );
        engine.adjust(
          0.86 + revs * 2.52,
          car.driver
            ? 0.129 + speed * 0.052 + Math.abs(car.throttle) * 0.091
            : 0,
        );
        tyres.adjust(0.66 + 0.62 * speed, speed * 0.17);
        // Preserve the squeal when several snapshots arrive during one
        // WebGL frame. Release on the audio clock, not the render clock.
        skidLevel = Math.max(
          car.skid,
          skidLevel * Math.exp(-13 * (now - lastMix)),
        );
        lastMix = now;
        skid.adjust(0.74 + 0.32 * speed + 0.08 * skidLevel, skidLevel * 0.34);
      },
      stop() {
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setTargetAtTime(0, ctx.currentTime, 0.016);
        engine.stop();
        tyres.stop();
        skid.stop();
      },
    };
  }
  function silence() {
    for (const v of engines.values()) v.stop();
    engines.clear();
  }
  function update(
    f: Frame,
    me: Actor,
    pan: (p: Auto) => number,
    last: number,
    play: (cue: Cue, pan: number, vol: number) => void,
  ) {
    for (const [i, c] of f.cars.entries()) {
      const near = me.car === i;
      const range = dist(c, me);
      const audible = !!c.hp && (near || range < 22);
      const level = near
        ? 1
        : Math.max(0, ((1 - range / 22) * 0.86) / (1 + range * 0.075));
      const stereo = near ? 0 : pan(c);
      if (audible && last >= 0) {
        const fresh = (tick: number) => tick > last && f.time - tick < 4;
        if (fresh(c.hornAt)) play("horn", stereo, level * 0.46);
        if (fresh(c.bumpAt))
          play("crash", stereo, level * (0.28 + 0.47 * c.bump));
        if (fresh(c.startAt)) play("ignition", stereo, level * 0.54);
      }
      let voice = engines.get(i);
      if (!audible || (!c.driver && Math.abs(c.travel) < 0.01)) {
        if (voice) {
          voice.stop();
          engines.delete(i);
        }
        continue;
      }
      if (!voice) {
        voice = start(styles[i % 3]);
        engines.set(i, voice);
      }
      voice.update(c, stereo, level);
    }
  }
  return { update, silence };
}

import { shells, type Frame } from "@serverbros/shared";
export function feedback(signal: AbortSignal) {
  let audio: AudioContext | undefined,
    muted = false;
  function enable() {
    if (!window.AudioContext) return;
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume();
  }
  window.addEventListener("pointerdown", enable, { signal });
  window.addEventListener(
    "keydown",
    (e) => {
      enable();
      if (e.code === "KeyM" && !e.repeat) muted = !muted;
    },
    { signal },
  );
  signal.addEventListener("abort", () => {
    void audio?.close();
  });
  function sound(slot: number, pan: number, volume: number) {
    if (!audio || muted) return;
    const ctx = audio,
      span = [0.14, 0.085, 0.24, 0.15, 0.46, 0.085, 0.067, 0.088, 0.137, 0.063][
        slot
      ],
      freq = [210, 300, 129, 520, 93, 1100, 2300, 640, 1570, 970][slot],
      buf = ctx.createBuffer(
        1,
        Math.floor(span * ctx.sampleRate),
        ctx.sampleRate,
      ),
      data = buf.getChannelData(0);
    let phase = 0,
      noise = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / data.length;
      phase +=
        (6.283 * freq * (slot === 5 ? 1 + t : Math.exp(-t * 3))) /
        ctx.sampleRate;
      noise += (Math.random() * 2 - 1 - noise) * (slot === 4 ? 0.12 : 0.73);
      if (slot >= 6) {
        const ring =
          Math.sin((6.283 * freq * i) / ctx.sampleRate) +
          0.27 * Math.sin((6.283 * freq * 2.35 * i) / ctx.sampleRate);
        const transient =
          Math.exp(-22 * t) +
          0.64 * Math.exp(-32 * Math.abs(t - (slot === 8 ? 0.77 : 0.29)));
        data[i] =
          volume *
          ((0.92 * noise + 0.54 * ring) * transient +
            (slot === 8 ? 0.34 * noise * Math.sin(t * Math.PI) : 0));
        continue;
      }
      data[i] =
        volume *
        Math.exp(-5 * t) *
        (0.44 * Math.sin(phase) + (slot === 5 ? 0.04 : 1.04) * noise);
    }
    const node = ctx.createBufferSource(),
      stereo = ctx.createStereoPanner();
    node.buffer = buf;
    stereo.pan.value = Math.max(-1, Math.min(1, pan));
    node.connect(stereo).connect(ctx.destination);
    node.start();
  }
  const sparks: {
    x: number;
    z: number;
    y: number;
    vx: number;
    vy: number;
    vz: number;
    life: number;
    color: string;
  }[] = [];
  function burst(x: number, z: number, y: number, n: number) {
    for (let j = 0; j < n; j++) {
      const v = n > 10 ? 5 : 2;
      sparks.push({
        x,
        z,
        y,
        vx: (Math.random() - 0.5) * v,
        vy: Math.random() * v,
        vz: (Math.random() - 0.5) * v,
        life: 0.2 + Math.random() * v * 0.12,
        color: ["#ffc943", "#ff692d", "#fff3b0"][j % 3],
      });
    }
    if (sparks.length > 240) sparks.splice(0, sparks.length - 240);
  }
  let last = -1;
  return function draw(
    ctx: CanvasRenderingContext2D,
    f: Frame,
    xy: (x: number, z: number, y: number) => number[],
    id: string,
    dt: number,
    still: boolean,
  ) {
    const W = ctx.canvas.width;
    if (f.time > last) {
      for (const p of f.players) {
        if (!p.reload || p.dead) continue;
        const elapsed = p.loading - p.reload;
        const cue = (beat: number, fx: number) => {
          if (elapsed >= beat && elapsed - beat < Math.min(5, f.time - last))
            sound(
              fx,
              p.id === id ? 0 : (xy(p.x, p.z, 1)[0] * 2) / W - 1,
              p.id === id ? 0.32 : 0.105,
            );
        };
        if (p.slot === 2) {
          for (
            let tick = shells.lead + shells.interval;
            tick <= p.loading - shells.finish;
            tick += shells.interval
          )
            cue(tick, 9);
          cue(p.loading - 5, 8);
        } else {
          cue(Math.round(p.loading * 0.17), 6);
          cue(Math.round(p.loading * 0.68), 7);
          cue(Math.round(p.loading * 0.8), 8);
        }
      }
      for (const car of f.cars)
        if (car.reset > 412 && f.time - 420 + car.reset > last) {
          sound(4, (xy(car.x, car.z, 0.5)[0] * 2) / W - 1, 0.71);
          if (!still) burst(car.x, car.z, 0.8, 52);
        }
      for (const o of f.objects)
        if (
          o.kind === "glass" &&
          o.timer > 443 &&
          f.time - 450 + o.timer > last
        )
          sound(6, (xy(o.x, o.z, 1)[0] * 2) / W - 1, 0.34);
    }
    const heard = new Set<string>();
    for (const t of f.shots) {
      if (t.tick <= last) continue;
      const key = t.owner + ":" + t.tick;
      if (!heard.has(key)) {
        heard.add(key);
        sound(
          t.slot,
          (xy(t.x, t.z, 1)[0] * 2) / W - 1,
          t.owner === id ? 0.45 : 0.21,
        );
        if (!still) burst(t.x, t.z, 1.25, 2);
      }
      if (t.hit && t.owner === id && !heard.has("hit")) {
        sound(5, 0, 0.24);
        heard.add("hit");
      }
      if (!still) burst(t.end.x, t.end.z, 1.16, 4);
    }
    for (const o of f.barrels)
      if (o.reset && f.time - 390 + o.reset > last && o.reset > 382) {
        sound(4, (xy(o.x, o.z, 1)[0] * 2) / W - 1, 0.8);
        if (!still) burst(o.x, o.z, 0.8, 45);
      }
    last = f.time;
    for (let j = sparks.length - 1; j >= 0; j--) {
      const p = sparks[j];
      p.life -= dt;
      if (p.life <= 0) {
        sparks.splice(j, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.vy -= 10 * dt;
      p.y = Math.max(0.12, p.y + p.vy * dt);
      const [x, y] = xy(p.x, p.z, p.y);
      ctx.fillStyle = p.color;
      ctx.fillRect(x, y, 3 + p.life * 6, 2 + p.life * 5);
    }
    if (muted) {
      ctx.fillStyle = "white";
      ctx.fillText("Ton aus · M", 95, 77);
    }
  };
}

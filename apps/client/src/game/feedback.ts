import * as T from "three";
import {
  dist,
  zombieRise,
  zombieWindup,
  fixtures,
  firingOrigin,
  weaponSway,
  shells,
  type Frame,
  type Actor,
  type Point,
  type Trace,
  type Impact,
} from "@serverbros/shared";
import type { avatar } from "./block";
import { foley, reports, type Cue } from "./foley";
import { tracer, splash, reticle } from "./shotArt";

type Project = (x: number, z: number, y: number) => number[];
type Rig = ReturnType<typeof avatar>;
type Position = Point & { y: number };
type Blast = {
  owner: string;
  slot: number;
  at: number;
  from: Position;
  port: Position;
  angle: number;
  ejected: boolean;
  racked: boolean;
  attached?: boolean;
  predicted?: number;
};
type Chip = Position & {
  vx: number;
  vy: number;
  vz: number;
  life: number;
  tone: string;
  kind: "case" | "debris" | "dust" | "smoke";
  spin: number;
  bounce: boolean;
};
type Score = Point & {
  value: number;
  kill: boolean;
  precise: boolean;
  at: number;
  shield: boolean;
  lane: number;
};
const palette: Record<Impact, string[]> = {
  miss: [],
  metal: ["#fff9ce", "#ffbd5b", "#ff8128"],
  car: ["#fff5b4", "#ffc350", "#ff6f1d"],
  barrel: ["#f8882b", "#ffeeac"],
  wall: ["#eed2a2", "#947968", "#d6c9b3"],
  wood: ["#ce7c38", "#ffc475", "#8f4c27"],
  water: ["#58bff9", "#e2ffff"],
  glass: ["#f5fff6", "#9ee6fa"],
  shield: ["#54ffeb", "#e3ffff"],
  player: ["#ff6a41", "#fff5ba"],
  zombie: ["#d9ff98", "#78bb59", "#5d8845"],
};
const impacts: Partial<Record<Impact, Cue>> = {
  metal: "steel",
  car: "steel",
  barrel: "steel",
  glass: "glass",
  wall: "stone",
  wood: "wood",
  water: "hiss",
  shield: "shield",
};
const impactY = (t: Trace) =>
  t.impact === "water"
    ? 0.68
    : t.impact === "car" || t.impact === "barrel"
      ? 0.86
      : 1.16;
export function feedback(signal: AbortSignal, id: string, host: HTMLElement) {
  const sound = foley(signal, host);
  type Report = {
    owner: string;
    slot: number;
    tick: number;
    origin: Point;
    angle: number;
    rays: Trace[];
  };
  const volumes = [0.6, 0.47, 0.77, 0.57];
  const queue: Report[] = [],
    blasts: Blast[] = [],
    beams: { at: number; blast: Blast; shots: Trace[] }[] = [],
    scores: Score[] = [],
    chips: Chip[] = [];
  let last = -1,
    observed = -1,
    time = 0,
    lane = 0,
    markerAt = -1,
    marker = "",
    hurtAt = -1,
    oldHealth = 100;
  let prediction: { slot: number; seq: number } | undefined;
  // Receive events even when the GPU renders slower than the network. A blast
  // is keyed by server tick and owner, not one sound per pellet or snapshot.
  function observe(f: Frame, me: Actor, xy: Project, width: number) {
    if (f.time <= observed) return;
    // A background tab must not replay old shots on returning to the game.
    if (document.hidden) {
      observed = f.time;
      queue.length = 0;
      return;
    }
    if (width)
      sound.cars(
        f,
        me,
        (c) => (xy(c.x, c.z, 0.9)[0] * 2) / width - 1,
        observed,
      );
    // Consume on packet receipt, not paint: a low-FPS frame can span the
    // entire can pop. Joining a district must not replay old purchases.
    if (width && observed >= 0) {
      for (const z of f.zombies) {
        // Play only the leading edge, not every frame of the pose. Avoid
        // stale audio if a walker comes out from behind a building.
        const elapsed = z.rise ? zombieRise - z.rise : zombieWindup - z.wind;
        if (!z.dead && elapsed < Math.min(5, f.time - observed))
          sound.play(
            z.rise ? "groan" : "snarl",
            (xy(z.x, z.z, 1)[0] * 2) / width - 1,
            (z.rise ? 0.49 : 0.38) / (1 + dist(z, me) * 0.127),
            z.variant,
          );
      }
      // A slow frame can skip the entire hand-off, especially on the last shell.
      // Cross each beat once per network timeline, not once per paint.
      for (const p of f.players) {
        if (!p.reload || p.dead) continue;
        const elapsed = p.loading - p.reload;
        const cue = (beat: number, fx: Cue) => {
          if (
            elapsed >= beat &&
            elapsed - beat < Math.min(6, f.time - observed)
          )
            sound.play(
              fx,
              p.id === id ? 0 : (xy(p.x, p.z, 1)[0] * 2) / width - 1,
              p.id === id ? 0.34 : 0.24 / (1 + dist(p, me) * 0.135),
            );
        };
        if (p.slot === 2) {
          for (
            let t = shells.lead + shells.interval;
            t <= p.loading - shells.finish;
            t += shells.interval
          )
            cue(t, "shell");
          cue(p.loading - 5, "pump");
        } else {
          cue(Math.round(p.loading * 0.17), "release");
          cue(Math.round(p.loading * 0.68), "insert");
          if (!p.mag[p.slot]) {
            if (p.car < 0 && !p.air)
              cue(Math.round(p.loading * 0.17 + 30 * 0.39), "clatter");
            cue(Math.round(p.loading * 0.8), p.slot === 0 ? "slide" : "rack");
          }
        }
      }

      for (const o of fixtures) {
        const state = f.damage[o.slot];
        if (!state) continue;
        const distance = dist(o, me);
        if (distance > 17) continue;
        const balance = (xy(o.x, o.z, 1)[0] * 2) / width - 1,
          level = 1 / (1 + distance * 0.135);
        const recent = (at: number) =>
          at > 0 && at > observed && f.time - at < 9;
        if (!state.hp && recent(state.at)) {
          const material = o.fixture!.material;
          sound.play(
            material === "metal"
              ? "shortCircuit"
              : material === "wood"
                ? "splinter"
                : "crumble",
            balance,
            0.61 * level,
          );
          if (o.kind === "soda") sound.play("hiss", balance, 0.41 * level);
        }
        if (recent(state.used))
          sound.play(
            o.kind === "atm"
              ? "payout"
              : o.kind === "ammo"
                ? "rack"
                : o.kind === "soda"
                  ? "fizz"
                  : "ding",
            balance,
            0.62 * level,
          );
      }
    }
    const groups = new Map<string, Trace[]>();
    for (const t of f.shots) {
      if (t.tick <= observed) continue;
      const key = t.owner + ":" + t.tick;
      const set = groups.get(key) ?? [];
      set.push(t);
      groups.set(key, set);
    }
    function enqueue(event: Report) {
      queue.push(event);
      // Sound follows the network clock even if a slow GPU drops a visual frame.
      // Local shots use start() so an anticipated click is not played twice.
      if (event.owner === id || observed < 0 || !width) return;
      const { x, z } = event.origin;
      sound.play(
        reports[event.slot],
        (xy(x, z, 1)[0] * 2) / width - 1,
        (0.73 * volumes[event.slot]) / (1 + dist(event.origin, me) * 0.135),
      );
    }
    for (const rays of groups.values()) {
      const t = rays[Math.floor(rays.length / 2)];
      enqueue({
        owner: t.owner,
        slot: t.slot,
        tick: t.tick,
        origin: t,
        angle: Math.atan2(t.end.z - t.z, t.end.x - t.x),
        rays,
      });
    }
    // Even when every impact is behind cover, a visible shooter still has
    // a muzzle flash and a report. Never infer a hidden ray or hit.
    if (observed >= 0)
      for (const p of f.players) {
        if (
          p.id === id ||
          p.firedAt <= observed ||
          f.time - p.firedAt > 2 ||
          p.firedSlot < 0 ||
          groups.has(p.id + ":" + p.firedAt)
        )
          continue;
        enqueue({
          owner: p.id,
          slot: p.firedSlot,
          tick: p.firedAt,
          origin: firingOrigin(p, f.cars),
          angle: p.angle + weaponSway(p),
          rays: [],
        });
      }
    if (queue.length > 32) queue.splice(0, queue.length - 32);
    observed = f.time;
  }
  function age(p: Actor) {
    for (let i = blasts.length - 1; i >= 0; i--) {
      const b = blasts[i];
      if (b.owner === p.id && b.slot === p.slot) return time - b.at;
    }
    return 1;
  }
  function addChip(chip: Chip) {
    if (chips.length < 245) chips.push(chip);
  }
  function spray(
    origin: Point,
    y: number,
    material: Impact,
    n: number,
    force = 2.7,
  ) {
    if (material === "miss") return;
    const colors = palette[material];
    for (let j = 0; j < n; j++) {
      const ang = Math.random() * Math.PI * 2,
        velocity = force * (0.25 + Math.random());
      const dust = (material === "wall" || material === "wood") && j % 2 === 0;
      addChip({
        x: origin.x,
        z: origin.z,
        y,
        vx: Math.cos(ang) * velocity,
        vy: (Math.random() - 0.14) * force,
        vz: Math.sin(ang) * velocity,
        life: 0.115 + Math.random() * (dust ? 0.29 : force * 0.071),
        tone: colors[j % colors.length],
        kind: dust ? "dust" : "debris",
        spin: ang,
        bounce: false,
      });
    }
  }
  function prepare(
    f: Frame,
    me: Actor,
    xy: Project,
    width: number,
    dt: number,
    still: boolean,
  ) {
    time += dt;
    const pan = (p: Point) => (xy(p.x, p.z, 1)[0] * 2) / width - 1;
    const gain = (p: Point) => 1 / (1 + dist(p, me) * 0.135);
    while (blasts.length && time - blasts[0].at > 0.7) blasts.shift();
    while (beams.length && time - beams[0].at > 0.16) beams.shift();
    while (scores.length && time - scores[0].at > 0.58) scores.shift();
    if (me.hp < oldHealth) hurtAt = time;
    oldHealth = me.hp;
    function start(
      owner: string,
      slot: number,
      origin: Point,
      angle: number,
      seq?: number,
    ) {
      const dx = Math.cos(angle),
        dz = Math.sin(angle);
      const b: Blast = {
        owner,
        slot,
        angle,
        at: time,
        predicted: seq,
        ejected: false,
        racked: false,
        from: { x: origin.x + dx, z: origin.z + dz, y: 1.2 },
        port: { x: origin.x + 0.62 * dx, z: origin.z + 0.62 * dz, y: 1.23 },
      };
      blasts.push(b);
      if (owner === id) sound.play(reports[slot], 0, volumes[slot]);
      return b;
    }
    if (prediction) {
      if (!me.dead && !me.driver && !me.reload && me.slot === prediction.slot)
        start(id, me.slot, me, me.angle + weaponSway(me), prediction.seq);
      prediction = undefined;
    }
    for (const t of queue.splice(0)) {
      const shots = t.rays;
      const local = t.owner === id;
      // A busy renderer may advance many server ticks between two paints.
      // Do not discard our own authoritative hit confirmation before its first draw.
      if (
        !local &&
        (f.time - t.tick > 16 ||
          (!shots.length && !f.players.some((p) => p.id === t.owner)))
      )
        continue;
      const predicted = local
        ? blasts.find(
            (b) =>
              b.predicted !== undefined &&
              b.predicted <= me.ack &&
              b.slot === t.slot,
          )
        : undefined;
      const blast = predicted ?? start(t.owner, t.slot, t.origin, t.angle);
      blast.predicted = undefined;
      if (!shots.length) continue;
      beams.push({ at: time, blast, shots });
      // One score per victim and trigger pull. Do not invent damage from a local prediction.
      const byGroup = new Map<number, Score>();
      const heard = new Set<Cue>();
      for (const ray of shots) {
        const point = ray.end,
          mat = ray.impact,
          cue = impacts[mat];
        if (cue && !heard.has(cue)) {
          sound.play(cue, pan(point), 0.39 * gain(point));
          heard.add(cue);
        }
        if (!still) spray(point, impactY(ray), mat, shots.length === 1 ? 9 : 3);
        if (!local || (!ray.hit && mat !== "shield")) continue;
        const v = byGroup.get(ray.group) ?? {
          x: point.x,
          z: point.z,
          value: 0,
          kill: false,
          precise: false,
          at: time,
          shield: mat === "shield",
          lane: lane % 3,
        };
        v.value += ray.damage;
        v.kill ||= ray.kill;
        v.precise ||= ray.precise;
        byGroup.set(ray.group, v);
      }
      if (byGroup.size) {
        const group = [...byGroup.values()];
        // SMG shots arrive three ticks apart. Rotate lanes per trigger,
        // never by tick % 3, or all the numbers sit on top of each other.
        for (const score of group) {
          score.lane = lane++ % 3;
          const occupied = scores.findIndex(
            (v) => v.lane === score.lane && dist(v, score) < 1.6,
          );
          if (occupied !== -1) scores.splice(occupied, 1);
          scores.push(score);
        }
        const down = group.some((s) => s.kill),
          hit = group.some((s) => s.value);
        markerAt = time;
        marker = down
          ? "down"
          : !hit
            ? "shield"
            : group.some((s) => s.precise)
              ? "precise"
              : "hit";
        if (hit) sound.play(down ? "down" : "hit", 0, down ? 0.42 : 0.28);
      }
    }
    // Acknowledged but rejected tap: never let it suppress a later real shot.
    for (const b of blasts) {
      if (b.predicted !== undefined && b.predicted <= me.ack)
        b.predicted = undefined;
      const t = time - b.at,
        local = b.owner === id,
        shot = b.slot === 2;
      if (b.slot === 3) continue;
      const shooter = f.players.find((p) => p.id === b.owner);
      const canceled =
        !shooter ||
        !!shooter.dead ||
        shooter.slot !== b.slot ||
        !!shooter.reload;
      if (!b.ejected && t >= (shot ? 0.19 : 0.035)) {
        b.ejected = true;
        if (!still && !(shot && canceled))
          addChip({
            ...b.port,
            kind: "case",
            vx: -Math.sin(b.angle) * 1.95 - Math.cos(b.angle) * 0.94,
            vy: 1.5 + Math.random(),
            vz: Math.cos(b.angle) * 1.95 - Math.sin(b.angle) * 0.94,
            life: 1.07,
            spin: Math.random() * 3,
            tone: shot ? "#ff4924" : "#ffc341",
            bounce: true,
          });
      }
      if (shot && !b.racked && t >= 0.135) {
        b.racked = true;
        if (!canceled)
          sound.play(
            "pump",
            local ? 0 : pan(b.port),
            local ? 0.36 : 0.23 * gain(b.port),
          );
      }
    }
    if (f.time > last) {
      if (!still && last >= 0)
        for (const o of fixtures) {
          const state = f.damage[o.slot];
          if (
            state?.hp === 0 &&
            state.at > last &&
            f.time - state.at < 10 &&
            dist(o, me) < 17
          )
            spray(o, 0.96, o.fixture!.material, 24, 4.7);
        }
      // Pump chains share a tick. Summing three copies of the same low
      // waveform clips the bus, so spatialise the nearest boom only.
      let loudest: Point | undefined;
      for (const [things, reset, y, count] of [
        [f.cars, 420, 0.82, 48],
        [f.barrels, 390, 0.77, 42],
      ] as const) {
        for (const o of things)
          if (o.reset > reset - 8 && f.time - reset + o.reset > last) {
            if (!loudest || dist(me, o) < dist(me, loudest)) loudest = o;
            if (!still) spray(o, y, "barrel", count, 5);
          }
      }
      if (loudest) sound.play("boom", pan(loudest), 0.78 * gain(loudest));
      last = f.time;
    }
  }
  // Run after the final pose (including vehicle seats), before the WebGL pass.
  // Traces, smoke and brass stay at the shot; only the flame rides the recoil.
  function attach(actors: Map<string, Rig>, still: boolean) {
    for (const rig of actors.values()) rig.muzzle.visible = false;
    for (const b of blasts) {
      const age = time - b.at;
      const strength = 1 - age / (b.slot === 2 ? 0.089 : 0.073);
      if (b.slot === 3 || strength <= 0) continue;
      const rig = actors.get(b.owner);
      if (!rig?.g.visible || !rig.gun.visible || !rig.bodies[b.slot]?.visible)
        continue;
      const { muzzle, port } = rig;
      const first = !b.attached;
      if (first) {
        if (age !== 0) continue;
        b.from = muzzle.getWorldPosition(new T.Vector3());
        b.port = port.getWorldPosition(new T.Vector3());
        b.attached = true;
      }
      const rays = beams.find((a) => a.blast === b)?.shots,
        center = rays?.[Math.floor(rays.length / 2)];
      if (center && dist(center, center.end) < dist(center, b.from)) continue;
      muzzle.visible = true;
      const size =
        (b.slot === 2 ? 1.34 : b.slot === 1 ? 0.79 : 1) *
        (0.48 + 0.52 * strength);
      if (still) muzzle.scale.set(0.1, 0.4, 0.4);
      else muzzle.scale.setScalar(size);
      muzzle.material.opacity = still ? 1 : strength;
      if (first && !still) {
        const axis = new T.Vector3(1, 0, 0).transformDirection(
          muzzle.matrixWorld,
        );
        addChip({
          ...b.from,
          kind: "smoke",
          vx: axis.x * 0.56,
          vy: 0.54 + axis.y * 0.56,
          vz: axis.z * 0.56,
          spin: 0,
          life: 0.31,
          tone: "#ffe4bf",
          bounce: false,
        });
      }
    }
  }
  function draw(
    c: CanvasRenderingContext2D,
    xy: Project,
    dt: number,
    still: boolean,
    px: number,
  ) {
    c.save();
    const w = c.canvas.width,
      h = c.canvas.height;
    for (const b of blasts) {
      const age = time - b.at;
      if (b.slot !== 3 || still || age > 0.12) continue;
      const { x, y, z } = b.from,
        [u, v] = xy(x, z, y),
        [ex, ey] = xy(x + Math.cos(b.angle), z + Math.sin(b.angle), y);
      const theta = Math.atan2(ey - v, ex - u);
      const [cx, cy] = xy(x - Math.cos(b.angle), z - Math.sin(b.angle), y);
      c.save();
      c.translate(cx, cy);
      c.rotate(theta);
      c.globalAlpha = 0.68 * (1 - age / 0.12);
      c.strokeStyle = "#caffff";
      c.lineWidth = 4;
      c.beginPath();
      c.arc(0, 0, px * 1.41, -0.64 + age * 7, 0.49 + age * 4);
      c.stroke();
      c.restore();
    }
    for (const { at, shots, blast } of beams) {
      const from = blast.from,
        [x, y] = xy(from.x, from.z, from.y);
      for (const ray of shots) {
        const [u, v] = xy(ray.end.x, ray.end.z, impactY(ray));
        if (dist(ray, ray.end) > dist(ray, from))
          tracer(c, x, y, u, v, ray.slot, time - at, still);
        splash(c, u, v, ray.impact, time - at, still);
      }
    }
    for (let i = chips.length - 1; i >= 0; i--) {
      const p = chips[i];
      p.life -= dt;
      if (p.life <= 0) {
        chips.splice(i, 1);
        continue;
      }
      const shell = p.kind === "case",
        smoke = p.kind === "smoke",
        dust = p.kind === "dust";
      p.x += dt * p.vx;
      p.z += dt * p.vz;
      if (!smoke) p.vy -= dt * (shell ? 14 : 10);
      p.y += dt * p.vy;
      if (p.y < 0.12) {
        p.y = 0.12;
        if (p.bounce) {
          p.vy = Math.abs(p.vy) * 0.34;
          p.vx *= 0.42;
          p.vz *= 0.42;
          p.bounce = false;
          sound.play("ding", (xy(p.x, p.z, p.y)[0] / w - 0.5) * 2, 0.05);
        } else {
          p.vx = p.vz = p.vy = 0;
        }
      }
      const [x, y] = xy(p.x, p.z, p.y);
      c.save();
      c.globalAlpha = Math.min(1, p.life * 8);
      c.fillStyle = p.tone;
      if (shell) {
        c.translate(x, y);
        if (p.y > 0.13) p.spin += dt * 16;
        c.rotate(p.spin);
        c.scale(px / 68, px / 68);
        c.fillStyle = "#37231d";
        c.fillRect(-5, -2.5, 10, 5);
        c.fillStyle = p.tone;
        c.fillRect(-4, -1.7, 8, 3.4);
        c.fillStyle = "#fff0a1";
        c.fillRect(-4, -1.8, 2, 3.6);
      } else if (smoke || dust) {
        c.globalAlpha *= smoke ? 0.14 : 0.43;
        c.beginPath();
        c.arc(
          x,
          y,
          smoke ? 4 + (0.31 - p.life) * 32 : 3 + p.life * 7,
          0,
          Math.PI * 2,
        );
        c.fill();
      } else {
        const [u, v] = xy(
          p.x - p.vx * 0.028,
          p.z - p.vz * 0.028,
          p.y - p.vy * 0.028,
        );
        c.strokeStyle = p.tone;
        c.lineWidth = 2.1;
        c.lineCap = "round";
        c.beginPath();
        c.moveTo(u, v);
        c.lineTo(x, y);
        c.stroke();
      }
      c.restore();
    }
    if (time - hurtAt < 0.33) {
      c.save();
      c.globalAlpha = (1 - (time - hurtAt) / 0.33) * (still ? 0.3 : 0.57);
      const shade = c.createRadialGradient(
        w / 2,
        h / 2,
        h * 0.33,
        w / 2,
        h / 2,
        Math.hypot(w, h) * 0.51,
      );
      shade.addColorStop(0, "#ff334400");
      shade.addColorStop(1, "#ff3e37");
      c.fillStyle = shade;
      c.fillRect(0, 0, w, h);
      c.restore();
    }
    // Reserve room from the most recent hit outward. Moving targets can
    // bring adjacent damage lanes together while an older number is fading.
    const placed: { x: number; y: number }[] = [];
    for (let i = scores.length - 1; i >= 0; i--) {
      const s = scores[i];
      const [x, y] = xy(s.x, s.z, 1.42),
        age = time - s.at;
      const label = s.shield ? "SCHUTZ" : "−" + s.value;
      c.save();
      const side = x > w * 0.82 ? -1 : 1;
      const left = x + side * (42 + s.lane * 34);
      let top = y - 16 - (still ? 0 : age * 55);
      const gap = s.precise || s.kill ? 49 : 30;
      while (
        placed.some(
          (v) => Math.abs(v.x - left) < 55 && Math.abs(v.y - top) < gap,
        )
      ) {
        top -= gap;
      }
      placed.push({ x: left, y: top });
      c.translate(left, top);
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.globalAlpha = Math.min(1, (0.58 - age) * 5);
      c.fillStyle = s.kill
        ? "#ff7956"
        : s.shield
          ? "#6cfff4"
          : s.precise
            ? "#ffcd57"
            : "#fff6dd";
      c.font =
        "900 " +
        (s.shield
          ? 13
          : (s.kill ? 24 : 19) +
            (still ? 0 : Math.round(7 * Math.exp(-age * 18)))) +
        "px system-ui";
      c.lineWidth = 4;
      c.lineJoin = "round";
      c.strokeStyle = "#181326";
      c.strokeText(label, 0, 0);
      c.fillText(label, 0, 0);
      const extra = s.kill ? "K.O." : s.precise ? "PRÄZISE" : "";
      if (extra) {
        c.font = "900 11px system-ui";
        c.strokeText(extra, 0, -19);
        c.fillText(extra, 0, -19);
      }
      c.restore();
    }
    c.restore();
  }
  return {
    observe,
    control: sound.control,
    silence: sound.silence,
    shout: sound.shout,
    speech: sound.speech,
    age,
    prepare,
    attach,
    draw,
    anticipate(slot: number, seq: number) {
      prediction = { slot, seq };
    },
    cursor(
      c: CanvasRenderingContext2D,
      p: Actor,
      x: number,
      y: number,
      px: number,
      distance: number,
      focus: boolean,
      still: boolean,
      phase: number,
    ) {
      reticle(
        c,
        p,
        x,
        y,
        px,
        distance,
        focus,
        age(p),
        time - markerAt,
        marker,
        still,
        phase,
      );
    },
  };
}

import * as T from "three";
import { shells, type Actor } from "@serverbros/shared";
import { surfaceY } from "./pavement";
import { pivots } from "./castMesh";
import type { avatar } from "./block";
type Rig = ReturnType<typeof avatar>;
// Offset idle breathing and blinks without changing simulation timestamps.
// A missing model here would propagate NaN to every child in the rig.
const idleOffset: Record<Rig["skin"], number> = {
  lpc_milo: 0.84,
  lpc_nova: 1.55,
  lpc_rocco: 2.41,
  lpc_vera: 0.33,
  lpc_chris: 2.86,
  lpc_arne: 1.97,
  lpc_jules: 3.07,
};
const up = new T.Vector3(0, 1, 0);
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const clamp = (t: number) => Math.min(1, Math.max(0, t));
function ease(t: number, a: number, b: number) {
  const u = clamp((t - a) / (b - a));
  return u * u * (3 - 2 * u);
}

const down = v(0, -1, 0);
function segment(part: T.Group, from: T.Vector3, to: T.Vector3, axis = up) {
  const d = to.clone().sub(from);
  part.position.copy(from);
  part.scale.y = d.length();
  part.quaternion.setFromUnitVectors(axis, d.normalize());
}
// Solve the joint on the circle between two equal bones. Project the pole
// onto the bend plane so that elbows don't invert on a reload or a strafe.
function joint(
  start: T.Vector3,
  end: T.Vector3,
  pole: T.Vector3,
  length: number,
  minBend = 0,
) {
  const d = end.clone().sub(start),
    half = d.length() * 0.5;
  d.normalize();
  pole.addScaledVector(d, -d.dot(pole)).normalize();
  return start
    .clone()
    .lerp(end, 0.5)
    .addScaledVector(
      pole,
      Math.sqrt(
        Math.max(0.003, minBend * minBend, length * length - half * half),
      ),
    );
}
function reach(rig: Rig, arm: Rig["arms"][number], to: T.Vector3, slack = 0) {
  const side = arm.side;
  const holding = rig.gun.visible || (rig.fish.visible && side < 0);
  arm.hand.position.copy(to);
  if (rig.gun.visible) arm.hand.quaternion.copy(rig.gun.quaternion);
  else arm.hand.rotation.set(0, 0, slack);

  const from = v(side > 0 ? 0.106 : 0.024, 0.456, side * 0.301).applyMatrix4(
    rig.torso.matrix,
  );
  // Place the wrist at the cuff, not inside the grip. Keep enough bend for
  // the firing elbow to clear the stock even at full extension.
  const wrist = holding
    ? v(-0.052, -0.05, side * 0.095)
        .applyQuaternion(arm.hand.quaternion)
        .add(to)
    : to;
  const bend = side > 0 ? 0.12 : 0.184;
  const elbow = joint(
    from,
    wrist,
    v(-0.43, -1 + slack, side * (holding ? 1 : 0.54)),
    side > 0 ? 0.344 : 0.307,
    holding ? bend : 0,
  );
  segment(arm.upper, from, elbow);
  segment(arm.fore, elbow, wrist);
}
function fitLegs(rig: Rig, downshift: number) {
  for (const { thigh, shin, foot, side } of rig.legs) {
    const start = v(0, 0.52 - downshift, side * 0.151),
      knee = joint(start, foot.position, v(1, 0, side * 0.156), 0.224);
    segment(thigh, start, knee, down);
    segment(shin, knee, foot.position, down);
  }
}

function upperBody(
  rig: Rig,
  p: Actor,
  brace: number,
  lift: number,
  weight: number,
  twist: number,
  downshift: number,
  breath: number,
  clock: number,
  speech: number,
  still: boolean,
) {
  const { head, eyes, mouth, torso, pelvis } = rig;
  const flinch = still ? 0 : (p.hit / 5) ** 2;
  pelvis.position.y = -downshift;
  torso.position.set(0, pivots.torso - downshift + breath * 0.014, 0);
  const holding = !p.driver && !p.dead;
  const armed = holding && p.slot !== 3;
  const beard = rig.skin === "lpc_arne" && holding;
  torso.rotation.set(
    0.072 * twist,
    (armed ? 0.08 : -0.14) + 0.129 * twist - 0.09 * brace + 0.17 * lift,
    -0.048 - 0.122 * brace - 0.078 * rig.carry + weight * 0.52 + flinch * 0.098,
    "YXZ",
  );
  torso.updateMatrix();
  // The two seats are 0.96 apart. Tuck oversized headgear inside each
  // seat without rescaling the hands, gun sockets or steering wheel.
  const seated = p.car >= 0;
  head.scale.setScalar(seated ? 0.65 : 1);
  if (rig.hair) {
    if (rig.skin === "lpc_arne") rig.hair[0] = holding ? 1 : 0;
    else rig.hair[0] = seated ? 1 : still ? 0 : 0.18 * twist + 0.23 * weight;
  }
  head.position.copy(
    v(0.008, seated ? 0.907 : 1.073, -0.027 * brace).applyMatrix4(torso.matrix),
  );
  // Counter the lean above the collar so the chin doesn't follow the
  // jacket's full arc into the sights.
  if (armed)
    head.position.x -=
      0.13 * brace + 0.088 * rig.carry + 0.58 * Math.max(0, -weight);
  if (beard) {
    head.position.x -= 0.08;
    head.position.z += 0.031;
  }
  head.rotation.set(
    0.068 * twist - 0.102 * brace + flinch * 0.17 - (beard ? 0.077 : 0),
    0.035 * twist + 0.16 * lift,
    (beard ? -0.048 : 0.016) -
      0.18 * lift -
      0.065 * brace +
      0.31 * weight +
      0.022 * breath,
    "YXZ",
  );
  const blink = Math.abs(((clock + 0.08) % 3.83) - 0.08);
  eyes.scale.y = still
    ? 1
    : (0.055 + 0.945 * ease(blink, 0.014, 0.078)) *
      (1 - 0.18 * brace - 0.65 * flinch);
  const opening = still ? 0 : speech;
  mouth.scale.y = 1 + 1.55 * opening;
  mouth.position.y = pivots.mouth - 0.012 * opening;
}
// All timings are evaluated from the server clock. There are no independent browser timers to cancel.
export function choreography(p: Actor, phase: number) {
  const ticks = p.reload
    ? Math.min(p.loading - 0.001, p.loading - p.reload + phase)
    : 0;
  const t = p.reload ? ticks / p.loading : 0,
    shotgun = p.slot === 2;
  const raise = ease(ticks, 0, 6) - ease(ticks, p.loading - 5, p.loading);
  const drop = ease(t, 0.17, 0.48),
    insert = ease(t, 0.39, 0.68),
    chambered = !shotgun && p.mag[p.slot] > 0,
    rack = chambered
      ? 0
      : p.slot === 0
        ? 1 - ease(t, 0.755, 0.825)
        : ease(t, 0.72, 0.81) - ease(t, 0.81, 0.9);
  const feed = ticks - shells.lead,
    cycling = shotgun && feed >= 0 && ticks < p.loading - shells.finish;
  const cycle = cycling ? (feed % shells.interval) / shells.interval : 0;
  const finger = cycling ? ease(cycle, 0, 0.4) - ease(cycle, 0.41, 1) : 0;
  const pump = shotgun
    ? ease(ticks, p.loading - 8, p.loading - 5) -
      ease(ticks, p.loading - 5, p.loading - 1)
    : 0;
  return {
    t,
    ticks,
    chambered,
    raise,
    drop,
    insert,
    rack,
    shotgun,
    cycling,
    cycle,
    finger,
    pump,
  };
}
// Release once in world-space. The clock comes from the same frame as the
// shell count. No physics engine, object pool growth or timers on disconnect.
function looseClip(rig: Rig, time: number, elapsed: number, clear: boolean) {
  const { g, clip, gun, spent, ejection: e } = rig;
  if (clear) {
    spent.visible = false;
    e.at = -100;
    return;
  }
  if (
    elapsed >= 0 &&
    elapsed < 0.22 &&
    Math.abs(time - elapsed - e.at) > 0.25
  ) {
    e.at = time - elapsed;
    e.origin
      .copy(clip.position)
      .applyMatrix4(gun.matrix)
      .applyQuaternion(g.quaternion)
      .add(g.position);
    e.facing.copy(g.quaternion);
    e.tilt.copy(gun.quaternion);
    spent.scale.copy(clip.scale).multiply(gun.scale);
  }
  const age = time - e.at;
  spent.visible = age >= 0 && age < 1.78;
  if (!spent.visible) return;
  const t = Math.min(0.57, age),
    land = 0.39,
    bounce = clamp((t - land) / 0.18);
  const inv = g.quaternion.clone().invert();
  spent.position
    .set(-t * 0.38, 0, t * 0.7)
    .applyQuaternion(e.facing)
    .add(e.origin);
  const floor = surfaceY(spent.position.x, spent.position.z) + 0.081;
  spent.position.y =
    floor +
    (e.origin.y - floor) * (1 - (Math.min(t, land) / land) ** 2) +
    0.113 * Math.sin(Math.PI * bounce);
  spent.position.sub(g.position).applyQuaternion(inv);
  spent.quaternion
    .copy(e.tilt)
    .slerp(flatClip, ease(t, 0, land))
    .premultiply(e.facing)
    .premultiply(inv);
  spent.rotateX(t * 2.7 * (1 - ease(t, 0, land)));
}
const flatClip = new T.Quaternion().setFromEuler(
  new T.Euler(0, 0, -Math.PI / 2),
);
export function pose(
  rig: Rig,
  p: Actor,
  {
    phase,
    still,
    age,
    aimSway,
    gait,
    dt,
    turn,
    time = 0,
    speech = 0,
  }: {
    time?: number;
    speech?: number;
    phase: number;
    still: boolean;
    age: number;
    aimSway: number;
    gait: number;
    dt: number;
    turn: number;
  },
) {
  const { gun, arms, clip, spare, pump, bodies, slide, casing, muzzle, port } =
    rig;
  const {
    t,
    ticks,
    raise,
    insert,
    rack,
    shotgun,
    cycling,
    cycle,
    finger,
    pump: pull,
  } = choreography(p, phase);
  const changing = !!p.reload && !still,
    magazine = changing && !shotgun;
  const lift = changing ? raise : 0,
    smg = p.slot === 1,
    fish = p.slot === 3;
  const kick =
    fish || p.driver
      ? 0
      : (shotgun ? 0.34 : smg ? 0.112 : 0.222) * (p.focus ? 0.72 : 1);
  const after = still || changing || age > 0.6 ? 1 : age;
  const recoil =
    after >= 0.6
      ? 0
      : Math.exp(-after * (shotgun ? 7.5 : smg ? 19 : 12)) *
        Math.cos(after * (shotgun ? 13 : smg ? 29 : 21));
  // Keep the weapon on the replicated sway phase, independent of the
  // visual footprint corrections after render smoothing.
  const grounded =
    !still && !fish && !p.reload && p.car < 0 && !p.air && p.roll <= 46;
  const pace = p.pace > 0.05 ? p.pace * (p.focus ? 0.46 : 1) : 0;
  rig.carry = grounded ? T.MathUtils.damp(rig.carry, pace, 24, dt) : 0;
  if (rig.carry < 0.003) rig.carry = 0;
  // Crossfade to the real shot axis rather than adding a second deflection.
  // On the muzzle-flash frame even a just-stopped weapon must line up.
  const carry = age === 0 ? 0 : rig.carry * (1 - p.sway);
  const swing =
    carry * Math.sin(gait) * (shotgun ? 0.063 : smg ? 0.076 : 0.087);
  const bob = carry * Math.sin(gait * 2 - 0.6);
  const sway = aimSway + swing;
  const focus = p.focus && !fish && !p.reload && !p.driver ? 1 : 0;
  // Use seconds, not frames: a heavy piece takes longer to shoulder. Drawing
  // is cosmetic and immediately gives way to an acknowledged shot.
  rig.shoulder =
    still || changing || p.driver || fish
      ? focus
      : T.MathUtils.damp(rig.shoulder, focus, shotgun ? 13 : smg ? 18 : 24, dt);
  const braced = rig.shoulder;
  if (rig.held !== p.slot) {
    rig.draw = rig.held < 0 ? 0 : 1;
    rig.held = p.slot;
  }
  rig.draw =
    still || changing || p.driver || fish || age < 0.55
      ? 0
      : Math.max(0, rig.draw - dt / (shotgun ? 0.265 : smg ? 0.224 : 0.174));
  const draw = ease(rig.draw, 0, 1);
  const canLean = !p.driver && !fish && p.car < 0 && !still;
  const clock = time + idleOffset[rig.skin];
  const breath = canLean
    ? Math.sin(clock * 2.39) *
      (1 - 0.64 * braced) *
      (1 - Math.min(1, rig.carry))
    : 0;
  const sink = canLean
    ? 0.043 * braced +
      rig.carry * (0.002 - 0.033 * Math.cos(2 * gait)) +
      0.01 * lift
    : 0;
  // Sustained SMG fire carries some stock pressure between individual kicks.
  // Use the simulation's spread history, never invent a second shot direction.
  const pressure =
    smg && !changing && !still
      ? (p.bloom / 8) * (1 - 0.59 * braced) * (1 - ease(after, 0.09, 0.28))
      : 0;
  const force = kick * recoil + 0.074 * pressure;
  rig.steps.update(rig, p, still, braced, dt);
  fitLegs(rig, sink);
  upperBody(
    rig,
    p,
    braced,
    lift,
    force,
    carry * Math.sin(gait),
    sink,
    breath,
    clock,
    speech,
    still,
  );
  // Ease the low ready up to the shoulder. On the first shot frame the
  // barrel is level before the impulse, even coming straight out of a run.
  const ready =
    still || fish || p.driver ? 0 : ease(age, 0.25, 0.55) * (1 - braced);
  const long = shotgun || smg;
  const rise = long ? 0.042 : 0.054;
  const dropAngle =
    (1 - draw) *
    ready *
    (0.064 + (shotgun ? 0.207 : smg ? 0.173 : 0.134) * rig.carry);
  // Maintain a little daylight between the butt pad and the jacket, even
  // as the gun tilts down on a draw or the stock rises during a sprint.
  const clearance = rig.skin === "lpc_arne" ? 0.676 : 0.645;
  gun.position.set(
    clearance +
      0.026 * draw +
      0.062 * braced +
      0.026 * lift -
      force * 0.19 +
      0.047 * rig.carry,
    (p.car >= 0 ? 1.082 : 0.898) +
      rise * braced +
      0.025 * lift +
      0.094 * force -
      0.15 * draw -
      0.113 * dropAngle -
      0.016 * rig.carry -
      0.046 * ready +
      breath * 0.012 -
      6 * aimSway * aimSway +
      0.038 * bob,
    -0.032 - (long ? 0.06 : 0.028) * braced + 0.065 * lift + 0.9 * sway,
  );
  // Roll the loading port towards the support hand without sweeping the
  // stock across the other forearm. Blend the draw into low ready, not below it.
  gun.rotation.set(
    -0.58 * lift + 2 * sway - 0.19 * force - 0.28 * draw,
    -sway,
    (shotgun ? 0.24 : smg ? 0.38 : 0.56) * lift +
      force +
      0.045 * bob -
      0.455 * draw -
      dropAngle +
      0.005 * breath,
    "YZX",
  );
  gun.updateMatrix();
  gun.visible = !fish && !p.driver;
  rig.fish.visible = fish && !p.driver;
  bodies.forEach((v, i) => (v.visible = i === p.slot));
  if (!fish) muzzle.position.copy(rig.tips[p.slot]);
  port.position.set(shotgun ? 0.183 : smg ? 0.15 : 0.102, 0.155, 0.091);
  slide.visible = !smg && !shotgun;
  const slideCycle = 1 - ease(after, 0.023, 0.103);
  // The last shot catches the slide. A tactical swap keeps the slide shut.
  slide.position.x = still
    ? 0
    : -0.154 * (magazine ? rack : !p.mag[0] ? 1 : slideCycle);
  // The SMG has an internal bolt. Its lever travels instead of the entire receiver.
  rig.bolt.visible = smg;
  rig.bolt.position.x = magazine ? -0.18 * rack : -0.119 * slideCycle;
  pump.visible = shotgun;
  const cyclePull = ease(after, 0.105, 0.23) - ease(after, 0.25, 0.386);
  pump.position.x = changing ? -0.203 * pull : -0.205 * cyclePull;
  rig.fish.rotation.y =
    fish && after < 0.46
      ? 0.94 - 2.04 * ease(after, 0, 0.14) + 1.1 * ease(after, 0.16, 0.43)
      : 0;
  const socket = smg ? 0.218 : 0.042,
    base = smg ? -0.235 : -0.166;
  const tactical = magazine && !!p.mag[p.slot];
  clip.visible = !shotgun && (!magazine || t < (tactical ? 0.374 : 0.17));
  spare.visible = magazine && t >= 0.38;
  clip.scale.y = spare.scale.y = smg ? 1.32 : 0.93;
  const stow = tactical ? ease(t, 0.17, 0.375) : 0;
  clip.position.set(socket - 0.24 * stow, base - 0.335 * stow, 0.145 * stow);
  clip.rotation.z = -0.34 * stow;
  looseClip(
    rig,
    time,
    magazine && !tactical ? ((t - 0.17) * p.loading) / 30 : -1,
    still || p.car >= 0 || !!p.air,
  );
  spare.position.set(
    socket - 0.14 * (1 - insert),
    base - 0.41 * (1 - insert),
    0.23 * (1 - insert),
  );
  spare.rotation.z = -0.49 * (1 - insert);
  casing.visible = changing && cycling && cycle > 0.26 && cycle < 0.97;
  casing.position.set(
    0.16 - 0.11 * finger,
    -0.063 - 0.321 * finger,
    0.054 + 0.19 * finger,
  );
  casing.rotation.z = 0.45 * finger;
  const local = (x: number, y: number, z: number) =>
    v(x, y, z).applyMatrix4(gun.matrix);
  const grip = local(0, -0.077, -0.09),
    support = local(
      shotgun ? 0.47 + pump.position.x : smg ? 0.39 : 0.114,
      -0.085,
      0.106,
    );
  if (magazine) {
    const fresh = spare.position
      .clone()
      .add(v(0, -0.045, 0.111))
      .applyMatrix4(gun.matrix);
    const belt = v(0.245, 0.543, 0.388).lerp(fresh, ease(t, 0.345, 0.455));
    if (tactical) {
      const partial = clip.position
        .clone()
        .add(v(0, -0.045, 0.111))
        .applyMatrix4(gun.matrix);
      belt.copy(partial.lerp(fresh, ease(t, 0.332, 0.444)));
    }
    support.lerp(
      belt,
      ease(t, 0.037, tactical ? 0.17 : 0.36) - ease(t, 0.68, 0.8),
    );
    if (!p.mag[p.slot])
      support.lerp(
        smg
          ? local(0.132 - 0.18 * rack, 0.124, 0.161)
          : local(-0.021, 0.052, 0.129),
        ease(t, 0.675, 0.75) - ease(t, 0.85, 0.985),
      );
  } else if (changing && shotgun) {
    const shell = casing.position
      .clone()
      .add(v(-0.043, -0.055, 0.099))
      .applyMatrix4(gun.matrix);
    // Meet the first shell before it appears. Scaling the reach by the whole
    // reload duration otherwise takes the forearm through it on an empty tube.
    const finish = p.loading - shells.finish;
    support.lerp(
      shell,
      ease(ticks, 0, shells.lead) - ease(ticks, finish, finish + 3),
    );
  }
  if (fish) {
    grip.copy(rig.fish.position).add(v(0, -0.015, -0.071));
    support.set(0.18, 0.615, 0.43);
  }
  if (p.driver) {
    // Grip the steering wheel at nine and three, following its tilted rim.
    const twist = turn * 0.64;
    const y = Math.sin(twist) * 0.203;
    const z = Math.cos(twist) * 0.212;
    grip.set(0.366 - y * 0.29, 0.982 - y, -z);
    support.set(0.366 + y * 0.29, 0.982 + y, z);
  }
  reach(rig, arms[0], grip);
  reach(rig, arms[1], support);
}
// Fixed-step gravity and damped joint impulses, sampled from the replicated death clock.
// This is a cosmetic ragdoll only. It never advances collision or hit state.
function fallSamples() {
  let height = 0,
    speed = 3.5,
    angle = 0,
    spin = 3.9,
    limb = 0,
    rate = 8;
  return Array.from({ length: 121 }, () => {
    const pose = { height, angle, limb };
    const dt = 1 / 120;
    speed -= 18 * dt;
    height += speed * dt;
    spin += 4.2 * dt;
    angle += spin * dt;
    if (angle > Math.PI / 2) {
      angle = Math.PI / 2;
      spin *= -0.26;
    }
    if (height < 0) {
      height = 0;
      if (speed < -0.65) rate += speed * 2.7;
      speed *= -0.32;
    }
    rate += (-68 * (limb - 0.38) - 8 * rate) * dt;
    limb += rate * dt;
    return pose;
  });
}
const fall = fallSamples();
export function collapse(rig: Rig, p: Actor, phase: number, still: boolean) {
  const { g, gun, legs, arms, hips, fish } = rig;
  const at = still ? 120 : Math.min(120, Math.floor((90 - p.dead + phase) * 4));
  const { height, angle, limb } = fall[at];
  const s = Math.sin(angle),
    c = Math.cos(angle),
    drift = 0.67 * (1 - Math.exp(-at / 24)) - 0.55 * s;
  g.rotation.set(0, -p.fallAngle, -angle, "YXZ");
  g.position.set(
    p.x + drift * Math.cos(p.fallAngle),
    0.44 * s + height,
    p.z + drift * Math.sin(p.fallAngle),
  );
  rig.steps.reset();
  rig.carry = rig.shoulder = rig.draw = 0;
  rig.spent.visible = false;
  rig.ejection.at = -100;
  gun.visible = fish.visible = false;
  hips.visible = true;
  hips.rotation.y = 0.21 * s;
  upperBody(rig, p, 0, 0, 0, 0, 0, 0, 1, 0, true);
  rig.eyes.scale.y = 0.035;
  for (const { thigh, shin, foot, side: dir } of legs) {
    thigh.position.set(0, 0.52, dir * 0.151);
    thigh.scale.y = 0.204;
    thigh.rotation.set(
      dir * s * (0.21 + limb * 0.35),
      dir * 0.34 * s,
      0.31 * limb - 0.13 * c,
    );
    shin.position.copy(
      v(0, -thigh.scale.y, 0)
        .applyQuaternion(thigh.quaternion)
        .add(thigh.position),
    );
    shin.rotation.copy(thigh.rotation);
    shin.rotation.z -= 0.21 * s;
    shin.scale.y = 0.194;
    foot.position.copy(
      v(0, -shin.scale.y, 0)
        .applyQuaternion(shin.quaternion)
        .add(shin.position),
    );
    foot.rotation.copy(shin.rotation);
  }
  for (const a of arms)
    reach(
      rig,
      a,
      v(0.07 + 0.35 * limb, 0.792 + limb * 0.38, a.side * (0.44 + 0.46 * s)),
      limb * 0.15,
    );
}

// A magnified cutaway keeps the moving parts legible even at full zoom-out.
export function loadDisplay(
  c: CanvasRenderingContext2D,
  p: Actor,
  phase: number,
  still: boolean,
) {
  const a = choreography(p, phase),
    w = c.canvas.width,
    h = c.canvas.height;
  const { t, shotgun } = a;
  const smg = p.slot === 1;
  c.save();
  c.translate(w - 113, h - 148);
  function rect(
    x: number,
    y: number,
    width: number,
    height: number,
    color: string,
    r = 2,
  ) {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, width, height, r);
    c.fill();
  }
  const gold = "#ffc64d",
    steel = "#9db9ca",
    shadow = "#354157",
    white = "#ffefcf";
  rect(-98, -48, 195, 103, "#10172bf5", 10);
  const label = shotgun
    ? a.ticks > p.loading - shells.finish
      ? "Durchladen"
      : "Patronen laden"
    : t < 0.38
      ? "Magazin lösen"
      : t < 0.72
        ? "Magazin einsetzen"
        : a.chambered
          ? "Anschlagen"
          : smg
            ? "Durchladen"
            : "Verschluss lösen";
  c.textAlign = "center";
  c.font = "bold 12px system-ui";
  c.fillStyle = white;
  c.fillText(label, 0, -33);
  c.save();
  c.translate(shotgun ? -23 : smg ? -18 : -10, -6);
  if (!still) c.rotate(-a.raise * 0.15);
  rect(-10, 3, 14, 24, steel);
  rect(-9, 6, 12, 16, shadow);
  if (smg || shotgun) rect(-47, -3, 43, 9, steel);
  rect(29, -5, shotgun ? 68 : smg ? 42 : 19, 9, steel);
  rect(-15, -8, 53, 16, steel);
  rect(
    -14 - (still || shotgun ? 0 : a.rack * 16),
    -11,
    49,
    6,
    shotgun ? "#ff7652" : smg ? "#62f8ee" : gold,
  );
  for (let j = 0; j < 4; j++)
    rect(
      -11 + j * 4 - (still || shotgun ? 0 : a.rack * 16),
      -11,
      2,
      6,
      "#cf8026",
      0,
    );
  if (shotgun) {
    rect(22, 4, 52, 5, steel);
    rect(47 - (still ? 0 : a.pump * 18), 3, 27, 9, gold);
    if (a.cycling && !still) {
      rect(7, 6 + a.finger * 20, 18, 8, "#fe6a41");
      rect(4, 6 + a.finger * 20, 5, 8, gold);
    }
  } else {
    const mag = (x: number, y: number, col: string) => {
      rect(x, y, 12, smg ? 27 : 18, col);
      rect(x - 1, y + (smg ? 23 : 14), 14, 4, gold);
    };
    if (t < 0.44 && !still) {
      c.save();
      c.globalAlpha = 1 - a.drop;
      mag(smg ? 13 : -9, 7 + a.drop * 23, steel);
      c.restore();
    }
    if (t > 0.38 || still) {
      c.save();
      c.globalAlpha = still ? 1 : Math.min(1, a.insert * 5);
      mag(smg ? 13 : -9, 7 + (still ? 0 : (1 - a.insert) * 14), "#4de1f1");
      c.restore();
    }
  }
  c.restore();
  rect(-83, 42, 166, 4, shadow);
  rect(-83, 42, 166 * t, 4, "#4de1f1");
  c.restore();
}

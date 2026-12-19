import * as T from "three";
import { shells, type Actor } from "@serverbros/shared";
import type { avatar } from "./block";
type Rig = ReturnType<typeof avatar>;
const up = new T.Vector3(0, 1, 0);
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const clamp = (t: number) => Math.min(1, Math.max(0, t));
function ease(t: number, a: number, b: number) {
  const u = clamp((t - a) / (b - a));
  return u * u * (3 - 2 * u);
}
function segment(part: T.Group, from: T.Vector3, to: T.Vector3) {
  const d = to.clone().sub(from);
  part.position.copy(from);
  part.scale.y = d.length();
  part.quaternion.setFromUnitVectors(up, d.normalize());
}
function reach(arm: Rig["arms"][number], to: T.Vector3, slack = 0) {
  const side = arm.side,
    from = v(0.025, 1.1, side * 0.305),
    elbow = from.clone().lerp(to, 0.48);
  const bend = clamp(1 - from.distanceTo(to));
  elbow.add(v(-0.074, -0.07 - 0.25 * bend + slack, 0.145 * side));
  segment(arm.upper, from, elbow);
  segment(arm.fore, elbow, to);
  arm.hand.position.copy(to);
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
    rack = ease(t, 0.72, 0.81) - ease(t, 0.81, 0.9);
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
  }: {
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
    raise,
    drop,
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
  const kick = shotgun ? 0.305 : smg ? 0.107 : 0.203;
  const after = still || changing || age > 0.6 ? 1 : age;
  const recoil =
    after >= 0.6
      ? 0
      : Math.exp(-after * (shotgun ? 10 : 17)) *
        Math.cos(after * (shotgun ? 12 : 19));
  // Only the rig carries this weight. Follow the feet (including remote
  // interpolation), not a second oscillator or a held movement key.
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
  const brace = p.focus && !changing && !fish ? 0.063 : 0;
  gun.position.set(
    0.51 + brace - 0.09 * lift - kick * 0.64 * recoil,
    1.095 +
      0.16 * lift +
      0.052 * recoil +
      brace -
      6 * aimSway * aimSway +
      0.032 * bob,
    -0.032 + 0.15 * lift + 0.8 * sway,
  );
  gun.rotation.set(
    -(shotgun ? 1.13 : 0.68) * lift + 2 * sway,
    -0.31 * lift - sway,
    (shotgun ? 0.24 : smg ? 0.38 : 0.56) * lift + kick * recoil + 0.045 * bob,
    "YZX",
  );
  gun.updateMatrix();
  gun.visible = !fish && !p.driver;
  rig.fish.visible = fish && !p.driver;
  bodies.forEach((v, i) => (v.visible = i === p.slot));
  muzzle.position.set(
    shotgun ? 1.193 : smg ? 0.897 : 0.602,
    shotgun ? 0.126 : smg ? 0.096 : 0.117,
    0,
  );
  port.position.set(shotgun ? 0.183 : smg ? 0.15 : 0.102, 0.155, 0.091);
  slide.visible = !smg && !shotgun;
  slide.position.x = magazine ? -0.197 * rack : -0.132 * Math.max(0, recoil);
  // The SMG has an internal bolt. Its lever travels instead of the entire receiver.
  rig.bolt.visible = smg;
  rig.bolt.position.x = magazine ? -0.18 * rack : -0.104 * Math.max(0, recoil);
  pump.visible = shotgun;
  const cyclePull = ease(after, 0.105, 0.23) - ease(after, 0.25, 0.386);
  pump.position.x = changing ? -0.203 * pull : -0.205 * cyclePull;
  rig.fish.rotation.y =
    fish && after < 0.46
      ? 1.03 - 2.13 * ease(after, 0, 0.14) + 1.1 * ease(after, 0.16, 0.43)
      : 0;
  const socket = smg ? 0.218 : 0.042,
    base = smg ? -0.235 : -0.166;
  clip.visible = !shotgun && (!magazine || t < 0.48);
  spare.visible = magazine && t >= 0.38;
  clip.scale.y = spare.scale.y = smg ? 1.32 : 0.93;
  const fall = magazine ? drop : 0;
  clip.position.set(socket - 0.16 * fall, base - 0.93 * fall, 0.13 * fall);
  clip.rotation.z = -1.24 * fall;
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
    const belt = v(0.245, 0.715, 0.478).lerp(fresh, ease(t, 0.345, 0.455));
    support.lerp(belt, ease(t, 0.1, 0.36) - ease(t, 0.68, 0.77));
    support.lerp(
      local(0.069 - 0.197 * rack, 0.203, 0.074),
      ease(t, 0.675, 0.75) - ease(t, 0.85, 0.985),
    );
  } else if (changing && shotgun) {
    const shell = casing.position
      .clone()
      .add(v(-0.043, -0.055, 0.099))
      .applyMatrix4(gun.matrix);
    support.lerp(shell, ease(t, 0, 0.2) * (cycling ? 1 : 0));
  }
  if (fish) {
    grip.set(0.5, 1.15, -0.044);
    support.set(0.18, 0.79, 0.43);
  }
  if (p.driver) {
    // Grip the steering wheel at nine and three, following its tilted rim.
    const twist = turn * 0.64;
    const y = Math.sin(twist) * 0.203;
    const z = Math.cos(twist) * 0.212;
    grip.set(0.366 - y * 0.29, 0.982 - y, -z);
    support.set(0.366 + y * 0.29, 0.982 + y, z);
  }
  reach(arms[0], grip);
  reach(arms[1], support);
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
  const { g, gun, feet, arms, hips, fish } = rig;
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
  rig.carry = 0;
  gun.visible = fish.visible = false;
  hips.visible = true;
  hips.rotation.y = 0.21 * s;
  feet.forEach((f, j) => {
    const dir = j ? 1 : -1;
    f.rotation.set(
      dir * s * (0.21 + limb * 0.35),
      dir * 0.34 * s,
      0.31 * limb - 0.13 * c,
    );
  });
  for (const a of arms)
    reach(
      a,
      v(0.07 + 0.35 * limb, 1.03 + limb * 0.38, a.side * (0.44 + 0.46 * s)),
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
        : "Durchladen";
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

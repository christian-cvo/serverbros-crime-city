import * as T from "three";
import {
  zombieFall,
  zombieRise,
  zombieWindup,
  type Zombie,
} from "@serverbros/shared";
import { bake, box, orb } from "./shapes";
import { surfaceY } from "./pavement";

// The three night shifts: the office, Burger Bros and the construction site.
// Local +X is forward. Each moving section is baked into just one draw.
const uniforms = [
  {
    coat: 0x364260,
    lining: 0x8696a8,
    trousers: 0x283047,
    skin: 0x8db578,
    hair: 0x202335,
  },
  {
    coat: 0x98253b,
    lining: 0xffcd6c,
    trousers: 0x364953,
    skin: 0x96bf8d,
    hair: 0x44332f,
  },
  {
    coat: 0xe75618,
    lining: 0xffdc42,
    trousers: 0x354858,
    skin: 0x88af63,
    hair: 0x382c23,
  },
];
const socket = 0x20382e,
  shade = 0x50724c,
  bone = 0xf5ebbf,
  boot = 0x222334;
function joint(parent: T.Group, x: number, y: number, z: number) {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
function mask(head: T.Group, kind: number) {
  const { skin, hair } = uniforms[kind];
  box(head, 0, 0, 0, 0.49, 0.5, 0.5, skin, 0.127);
  box(head, 0.045, -0.159, 0, 0.39, 0.2, 0.39, skin, 0.07, 1);
  for (const sign of [-1, 1]) {
    const side = sign * 0.11;
    orb(head, -0.03, -0.034, sign * 0.242, 0.048, 0.075, 0.034, shade);
    box(
      head,
      0.236,
      0.009,
      side,
      0.063,
      0.133,
      0.163,
      socket,
      0.031,
      1,
    ).rotation.x = 0.15 * sign;
    box(head, 0.265, 0.012, side, 0.035, 0.065, 0.09, 0xbdef35, 0.017, 1);
    box(head, 0.284, 0.013, side, 0.009, 0.038, 0.046, 0xfffc90);
    box(
      head,
      0.233,
      0.091,
      side,
      0.081,
      0.05,
      0.19,
      shade,
      0.016,
      1,
    ).rotation.x = -0.19 * sign;
    box(head, 0.219, -0.069, side * 1.35, 0.052, 0.044, 0.089, shade, 0.012, 1);
  }
  box(head, 0.242, -0.047, 0, 0.081, 0.086, 0.07, skin, 0.019, 1);
  box(
    head,
    0.246,
    -0.15,
    0,
    0.027,
    0.112,
    0.24,
    0x211c29,
    0.012,
    1,
  ).rotation.x = 0.115;
  for (const j of [-2, -1, 1, 2])
    box(
      head,
      0.261,
      (j === 1 ? -0.171 : -0.12) + j * 0.005,
      j * 0.041,
      0.021,
      0.042,
      0.034,
      bone,
      0.005,
      1,
    );
  box(head, -0.163, 0.031, 0, 0.192, 0.34, 0.49, hair, 0.071, 1);
  box(head, -0.028, 0.168, 0, 0.489, 0.194, 0.533, hair, 0.077, 1);
  if (kind === 0) {
    for (let i = 0; i < 5; i++)
      box(
        head,
        0.11 - i * 0.024,
        0.23,
        -0.19 + 0.091 * i,
        0.28,
        0.126,
        0.112,
        hair,
        0.036,
        1,
      ).rotation.z = 0.22 + i * 0.056;
    box(
      head,
      0.182,
      0.129,
      -0.14,
      0.122,
      0.152,
      0.091,
      hair,
      0.023,
      1,
    ).rotation.x = 0.35;
  } else if (kind === 1) {
    box(head, 0, 0.221, 0, 0.56, 0.201, 0.566, 0xc7312c, 0.088, 1);
    box(
      head,
      0.267,
      0.147,
      0,
      0.316,
      0.044,
      0.536,
      0x9d1c28,
      0.022,
      1,
    ).rotation.z = -0.106;
    box(head, 0.282, 0.242, 0, 0.021, 0.045, 0.168, 0xffc635, 0.01, 1);
    box(head, 0.282, 0.197, 0, 0.021, 0.02, 0.168, 0xffda73);
    box(head, 0, 0.33, 0, 0.067, 0.034, 0.067, 0xf38926, 0.016, 1);
  } else {
    orb(head, -0.012, 0.186, 0, 0.306, 0.223, 0.306, 0xffb415);
    box(head, 0.041, 0.163, 0, 0.72, 0.066, 0.671, 0xffca26, 0.032, 1);
    box(head, 0, 0.348, 0, 0.41, 0.153, 0.102, 0xffc325, 0.05, 1);
    box(head, 0.299, 0.256, 0, 0.048, 0.101, 0.193, 0xefe9c9, 0.012, 1);
  }
  bake(head);
}
export function walker(kind: number) {
  const { coat, lining, trousers, skin } = uniforms[kind];
  const g = new T.Group(),
    hip = joint(g, 0, 0.87, 0),
    chest = joint(hip, 0, 0, 0),
    head = joint(chest, 0.087, 0.998, 0);
  g.name = "zombie-" + kind;
  mask(head, kind);
  box(chest, 0.032, 0.751, 0, 0.225, 0.291, 0.26, shade, 0.06, 1);
  box(chest, 0, 0.366, 0, 0.384, 0.752, 0.533, coat, 0.096);
  box(chest, -0.04, 0.561, 0, 0.378, 0.333, 0.61, coat, 0.084, 1);
  box(
    chest,
    0.189,
    0.496,
    0,
    0.042,
    0.482,
    0.207,
    kind === 0 ? 0xc1ccbe : trousers,
    0.018,
    1,
  );
  box(chest, 0, 0.046, 0, 0.4, 0.1, 0.567, boot, 0.03, 1);
  box(chest, 0.21, 0.046, 0, 0.031, 0.072, 0.126, lining);
  if (kind === 0) {
    box(
      chest,
      0.225,
      0.42,
      0.015,
      0.029,
      0.44,
      0.066,
      0xb22944,
      0.01,
      1,
    ).rotation.x = 0.18;
    box(chest, 0.223, 0.646, -0.021, 0.052, 0.073, 0.087, 0x7d1429, 0.014, 1);
    box(chest, 0.206, 0.453, 0.175, 0.038, 0.107, 0.099, bone, 0.01, 1);
    box(chest, 0.226, 0.474, 0.175, 0.012, 0.024, 0.088, lining);
  } else if (kind === 1) {
    box(chest, 0.211, 0.287, 0, 0.037, 0.764, 0.397, 0xf4dab3, 0.018, 1);
    box(chest, 0.234, 0.135, 0, 0.028, 0.156, 0.295, 0xbfa685, 0.012, 1);
    box(chest, 0.236, 0.467, 0, 0.026, 0.067, 0.21, 0xf6a42e, 0.013, 1);
    box(chest, 0.236, 0.412, 0, 0.026, 0.036, 0.235, 0x733125);
    box(chest, 0.236, 0.37, 0, 0.026, 0.039, 0.2, 0xf6a42e);
  } else {
    for (const height of [0.21, 0.328])
      box(chest, 0, height, 0, 0.408, 0.061, 0.55, 0xe5edb5, 0.019, 1);
  }
  const limbs = [-1, 1].map((s) => {
    const arm = joint(chest, 0, 0.581, 0.348 * s),
      leg = joint(hip, 0, 0, 0.154 * s);
    box(
      chest,
      0.184,
      0.539,
      0.146 * s,
      0.065,
      0.388,
      0.058,
      kind === 1 ? bone : lining,
      0.017,
      1,
    ).rotation.x = 0.32 * s;
    box(
      chest,
      -0.22,
      0.516,
      0.149 * s,
      0.024,
      0.318,
      0.062,
      kind === 2 ? lining : kind === 1 ? bone : coat,
      0.01,
      1,
    ).rotation.x = 0.27 * s;
    for (let j = 0; j < 3; j++)
      box(
        chest,
        -0.028 + j * 0.018,
        0.086,
        (0.22 - j * 0.084) * s,
        0.299,
        0.12 + j * 0.027,
        0.082,
        coat,
      ).rotation.x = 0.4 * s;
    // Rolled sleeves, one frayed cuff, split fingers, a dragging shoe.
    box(arm, 0.136, -0.036, 0, 0.428, 0.21, 0.216, coat, 0.079, 1).rotation.z =
      -0.18;
    box(
      arm,
      0.259,
      -0.056,
      0,
      0.052,
      0.222,
      0.222,
      lining,
      0.024,
      1,
    ).rotation.z = -0.18;
    box(arm, 0.462, -0.048, 0, 0.383, 0.146, 0.155, skin, 0.052, 1).rotation.z =
      0.135;
    box(arm, 0.36, -0.067, 0.048 * s, 0.067, 0.08, 0.092, coat).rotation.z =
      0.33;
    box(arm, 0.662, -0.043, 0, 0.186, 0.155, 0.166, skin, 0.046, 1).rotation.z =
      -0.23;
    for (let j = 0; j < 3; j++)
      box(
        arm,
        0.768,
        -0.099,
        j * 0.052 - 0.052,
        0.136 - j * 0.015,
        0.051,
        0.041,
        skin,
        0.014,
        1,
      ).rotation.z = -0.51 + j * 0.1;
    box(
      arm,
      0.685,
      -0.116,
      -0.076 * s,
      0.109,
      0.056,
      0.053,
      shade,
      0.014,
      1,
    ).rotation.z = -0.66;
    const knee = joint(leg, 0, -0.4, 0);
    box(leg, 0, -0.18, 0, 0.271, 0.49, 0.247, trousers, 0.074, 1);
    box(knee, 0, -0.115, 0, 0.258, 0.402, 0.24, trousers, 0.059, 1);
    box(
      leg,
      0.056,
      -0.393,
      0,
      0.187,
      0.134,
      0.225,
      s === 1 ? shade : boot,
      0.042,
      1,
    );
    box(knee, 0.112, -0.055, 0, 0.084, 0.061, 0.212, trousers).rotation.x =
      0.12 * s;
    box(
      knee,
      0,
      -0.268,
      0,
      0.263,
      0.077,
      0.246,
      kind === 2 ? lining : boot,
      0.026,
      1,
    );
    box(knee, 0.064, -0.363, 0, 0.433, 0.192, 0.259, boot, 0.061, 1);
    box(knee, 0.07, -0.448, 0, 0.438, 0.045, 0.263, 0x121523, 0.016, 1);
    bake(knee);
    bake(leg);
    bake(arm);
    return { arm, leg, knee, s };
  });
  bake(chest);
  return { g, hip, chest, head, limbs, kind, id: -1 };
}
export function shamble(
  rig: ReturnType<typeof walker>,
  z: Zombie,
  dt: number,
  phase: number,
  still: boolean,
) {
  const { g, hip, chest, head, limbs } = rig;
  const step = still || z.dead || z.rise ? 0 : Math.sin(z.stride),
    getUp = z.rise ? Math.max(0, (z.rise - phase) / zombieRise) : 0,
    fall = z.dead ? Math.min(1, (zombieFall - z.dead + phase) / 13) : 0,
    flinch = z.hit && !z.dead && !still ? z.hit / 6 : 0,
    wind = z.wind ? 1 - Math.max(0, z.wind - phase) / zombieWindup : 0,
    reach = Math.max(0, (z.cooldown - 41 - phase) / 7);
  const mix = rig.id !== z.id || still ? 1 : 1 - Math.exp(-dt * 23);
  rig.id = z.id;
  g.visible = true;
  g.position.x += (z.x - g.position.x) * mix;
  g.position.z += (z.z - g.position.z) * mix;
  g.position.y = surfaceY(g.position.x, g.position.z);
  g.rotation.y = -z.angle;
  // Fold onto the street, then shrink away; never leave an invisible blocker.
  g.scale.setScalar(z.dead ? Math.min(1, z.dead / 11) : 1);
  let height = 0;
  hip.rotation.z = fall * 1.55;
  chest.rotation.set(
    step * 0.078,
    step * 0.125,
    -0.205 -
      0.38 * getUp +
      0.31 * flinch +
      0.21 * wind -
      0.38 * reach +
      0.173 * fall,
  );
  head.rotation.set(
    0.16 + 0.064 * step,
    step * 0.088,
    0.15 - 0.25 * reach + 0.14 * wind + 0.175 * flinch,
  );
  for (const { arm, leg, knee, s } of limbs) {
    const bend =
      (1 - fall) *
      (0.17 +
        getUp * 1.93 +
        (still || z.rise ? 0 : Math.max(0, s * Math.cos(z.stride)) * 0.31));
    const thigh = s * 0.34 * step + bend * 0.61 + getUp * 0.28 * s;
    leg.rotation.z = thigh;
    knee.rotation.z = -bend;
    // Support the hip on the lower of the two soles, including the longer toe.
    const shin = thigh - bend,
      tilt = Math.sin(shin);
    height = Math.max(
      height,
      0.4 * Math.cos(thigh) +
        0.47 * Math.cos(shin) +
        tilt * (tilt > 0 ? 0.149 : -0.289),
    );
    arm.rotation.set(
      s * 0.18,
      -s * (0.047 + 0.135 * wind),
      0.082 +
        s * 0.158 -
        s * step * 0.163 +
        0.56 * wind +
        0.43 * reach -
        0.87 * getUp -
        1.42 * fall,
    );
  }
  hip.position.y = height * (1 - fall) + 0.25 * fall;
}

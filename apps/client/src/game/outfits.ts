import * as T from "three";
import type { ArenaSkin } from "@serverbros/shared";
import { box, orb } from "./shapes";

// Same silhouettes and colours as the character select portraits. The owner's
// indicator belongs on the HUD; no viewer-specific materials on an actor.
const ink = 0x191927,
  ivory = 0xfff2d5,
  brass = 0xffb735;
export const outfits = {
  lpc_rocco: {
    shirt: 0x303346,
    trim: 0x427bff,
    skin: 0xffb485,
    hair: 0x151625,
    glint: 0x393e51,
    pants: 0x243b80,
    boot: ink,
  },
  lpc_vera: {
    shirt: 0xffeed4,
    trim: 0xb75032,
    skin: 0xffb986,
    hair: 0xeb8527,
    glint: 0xffcf56,
    pants: 0x4c2835,
    boot: 0x84402b,
  },
  lpc_milo: {
    shirt: 0x259341,
    trim: 0xa9d643,
    skin: 0x985732,
    hair: 0x201e2b,
    glint: 0x424054,
    pants: 0x744027,
    boot: 0x492631,
  },
  lpc_nova: {
    shirt: 0x862dac,
    trim: 0x27dbfb,
    skin: 0xffb997,
    hair: 0x1234c9,
    glint: 0x087dff,
    pants: 0x28213c,
    boot: ink,
  },
} satisfies Record<ArenaSkin, Record<string, number>>;

function hairStyle(g: T.Group, id: ArenaSkin) {
  const { hair, glint, trim } = outfits[id];
  orb(g, -0.084, 1.66, 0, 0.359, 0.399, 0.399, hair);
  if (id === "lpc_milo") {
    // Flat top and narrow faded sides.
    box(g, -0.035, 1.956, 0, 0.749, 0.386, 0.817, hair, 0.163);
    box(g, -0.048, 2.073, 0, 0.646, 0.152, 0.72, glint, 0.075);
    for (const z of [-0.21, 0, 0.21])
      box(g, 0.217, 2.108, z, 0.08, 0.037, 0.08, hair, 0.018);
  } else if (id === "lpc_rocco") {
    // Tousled black forelock, with an asymmetric swept crest.
    for (let i = -1; i <= 1; i++) {
      const lock = orb(
        g,
        0.067,
        1.944,
        i * 0.213,
        0.361,
        0.156,
        0.154,
        i === 0 ? glint : hair,
      );
      lock.rotation.z = -0.42 + 0.2 * i;
      lock.rotation.y = -0.23 * i;
      orb(g, -0.25, 1.931, i * 0.19, 0.206, 0.151, 0.117, hair).rotation.z =
        0.39;
    }
  } else if (id === "lpc_vera") {
    orb(g, -0.422, 1.725, 0, 0.193, 0.206, 0.237, hair);
    orb(g, -0.414, 1.872, 0, 0.115, 0.09, 0.15, glint);
    for (const q of [-1, 1]) {
      orb(g, 0.093, 1.893, q * 0.197, 0.323, 0.144, 0.165, glint).rotation.x =
        0.67 * q;
      orb(g, 0.059, 1.649, q * 0.351, 0.189, 0.29, 0.098, hair).rotation.x =
        0.19 * q;
      orb(g, 0.096, 1.436, q * 0.376, 0.059, 0.089, 0.056, brass);
    }
  } else {
    // Bright blue bob with a darker undercut.
    orb(g, -0.237, 1.669, 0, 0.255, 0.44, 0.487, hair);
    for (const q of [-1, 1]) {
      orb(g, -0.048, 1.67, q * 0.371, 0.326, 0.403, 0.141, hair).rotation.x =
        0.16 * q;
      orb(g, 0.014, 1.893, q * 0.262, 0.328, 0.202, 0.125, glint).rotation.x =
        0.67 * q;
      box(g, 0.102, 1.524, q * 0.478, 0.126, 0.055, 0.036, trim, 0.014);
    }
  }
}

export function outfit(g: T.Group, id: ArenaSkin) {
  const { skin, shirt, trim, pants } = outfits[id];
  box(g, 0, 0.877, 0, 0.56, 0.675, 0.6, shirt, 0.126);
  box(g, -0.3, 0.91, 0, 0.209, 0.5, 0.442, ink, 0.083);
  box(g, -0.411, 0.88, 0, 0.055, 0.241, 0.331, trim, 0.026);
  box(g, 0, 0.629, 0, 0.563, 0.186, 0.612, pants, 0.041);
  box(g, 0, 0.715, 0, 0.58, 0.082, 0.625, ink, 0.032);
  box(g, 0.293, 0.716, 0, 0.031, 0.072, 0.118, brass);
  orb(g, 0, 1.183, 0, 0.337, 0.118, 0.355, trim);
  orb(g, 0, 1.559, 0, 0.373, 0.395, 0.385, skin);
  hairStyle(g, id);
  for (const q of [-1, 1]) {
    orb(g, 0.332, 1.59, q * 0.138, 0.048, 0.086, 0.055, ivory);
    orb(g, 0.366, 1.58, q * 0.141, 0.026, 0.067, 0.042, ink);
    box(
      g,
      0.337,
      1.711,
      q * 0.139,
      0.038,
      0.036,
      0.136,
      ink,
      0.013,
    ).rotation.x = q * 0.16;
    box(
      g,
      0.25,
      1.057,
      q * 0.165,
      0.092,
      0.313,
      0.071,
      id === "lpc_vera" ? 0xad654a : ink,
      0.029,
    );
    if (id === "lpc_milo")
      box(g, 0.291, 0.93, q * 0.19, 0.033, 0.325, 0.043, trim);
  }
  if (id === "lpc_rocco") {
    for (const y of [0.924, 1.012, 1.1])
      box(g, 0.293, y, 0, 0.024, 0.041, 0.086, ivory);
  } else if (id === "lpc_nova") {
    box(g, 0.288, 0.98, 0, 0.024, 0.123, 0.123, trim, 0.009).rotation.x =
      Math.PI / 4;
  } else if (id === "lpc_vera") {
    orb(g, 0.281, 1.077, 0, 0.026, 0.064, 0.068, brass);
  }
}

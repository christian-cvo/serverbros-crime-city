import * as T from "three";
import { place } from "@serverbros/shared";

import { box } from "./shapes";
import { sign } from "./architecture";
import { roof } from "./rooftops";
import {
  milk,
  tomato,
  pool,
  lemon,
  blue,
  drum,
  door,
  face,
  pane,
  sash,
} from "./facade";

export const patioTables = [-5.97, -3.32].map((x) => place(x, -3.46));
const shops = [
  {
    name: "BURGER BROS",
    paint: 0xffbc68,
    fascia: tomato,
    accent: pool,
    h: 4.031,
  },
  {
    name: "ARCADE",
    paint: 0x16b4b6,
    fascia: 0x6044c6,
    accent: 0xe54798,
    h: 6.15,
  },
  {
    name: "PIZZA",
    paint: 0x00a28a,
    fascia: 0xdd3c3b,
    accent: 0x00855c,
    h: 6.16,
  },
  {
    name: "GARAGE",
    paint: 0x4aa6ce,
    fascia: 0x1370ac,
    accent: lemon,
    h: 4.029,
  },
  {
    name: "SUNSET CLUB",
    paint: 0xff8e89,
    fascia: 0xc33877,
    accent: 0x4e3b91,
    h: 4.029,
  },
  {
    name: "HOTEL",
    paint: 0xf78355,
    fascia: 0xb73036,
    accent: 0x117d85,
    h: 8.32,
  },
];

function canopy(
  g: T.Group,
  x: number,
  z: number,
  width: number,
  n: number,
  paint: number,
) {
  const step = width / n;
  for (let j = 0; j < n; j++) {
    const a = x + (j - (n - 1) / 2) * step,
      c = j % 2 ? milk : paint;
    box(g, a, 2.82, z + 0.431, step, 0.114, 0.999, c).rotation.x = 0.417;
    box(g, a, 2.509, z + 0.833, step, 0.243, 0.132, c, 0.033, 1);
  }
}

// Trays with tiny sesame buns and a striped soda. Shared with the two patio
// tables; low-poly pieces keep even these small props inside the street batch.
export function lunch(g: T.Group, x: number, y: number, z: number) {
  drum(g, x - 0.149, y + 0.021, z, 0.216, 0.047, milk, 10);
  for (const [dy, r, c] of [
    [0.078, 0.142, 0xff9238],
    [0.138, 0.164, 0x6a2a27],
    [0.179, 0.162, lemon],
    [0.217, 0.143, 0x44b531],
    [0.259, 0.151, 0xff9238],
    [0.304, 0.113, 0xffb633],
  ])
    drum(g, x - 0.149, y + dy, z, r, 0.058, c, 9);
  for (let j = 0; j < 4; j++)
    drum(
      g,
      x + 0.188,
      y + 0.044 + j * 0.079,
      z - 0.067,
      0.087 + j * 0.007,
      0.081,
      j % 2 ? milk : tomato,
      8,
    );
  box(
    g,
    x + 0.211,
    y + 0.399,
    z - 0.067,
    0.029,
    0.194,
    0.029,
    tomato,
  ).rotation.z = -0.249;
}

export function shop(g: T.Group, i: number, w: number) {
  const { name, paint, fascia, accent, h } = shops[i];
  g.name = name;
  box(g, 0, h / 2, 0, w, h, 5, paint, 0.067, 1);
  box(g, 0, 0.317, 0, w + 0.088, 0.51, 5.092, fascia);
  box(g, 0, 0.572, 0, w + 0.139, 0.112, 5.14, milk);
  for (const q of [-1, 1]) {
    for (const s of [-1, 1]) {
      const x = q * (w / 2 - 0.093),
        z = s * 2.417;
      box(g, x, h / 2, z, 0.253, h, 0.267, milk);
      box(g, x, 0.459, z, 0.299, 0.694, 0.309, accent);
    }
    face(g, (q * Math.PI) / 2, (side) => {
      for (const x of [-0.938, 0.938])
        pane(side, x, 1.659, w / 2, 1.703, 1.652);
      if (i === 0 && q > 0) canopy(side, 0, w / 2, 4.066, 9, tomato);
    });
  }
  box(g, 0, 3.478, 0, w + 0.142, 0.861, 5.153, fascia);
  box(g, 0, 3.042, 0, w + 0.195, 0.16, 5.228, milk);
  box(g, 0, 3.938, 0, w + 0.277, 0.166, 5.352, milk, 0.052, 1);
  box(g, 0, 3.492, 2.573, w - 0.106, 0.817, 0.092, fascia);
  sign(g, name, 3.488, 2.623, w - 0.204);
  if (!i)
    for (const s of [-1, 1])
      for (const y of [3.25, 3.492, 3.733])
        drum(g, s * 3.637, y, 2.654, 0.069, 0.104, 0xffda5b, 8).rotation.x =
          Math.PI / 2;
  // Rear service door and windows are visible from the park.
  face(g, Math.PI, (side) => {
    door(side, 0, 2.5, accent);
    for (const s of [-1, 1])
      pane(side, s * (w / 4 + 0.36), 1.618, 2.5, w / 2 - 1.562, 1.378);
  });
  const doorway = w / 2 - 1.257,
    counter = w - 2.893;
  if (i === 3) {
    box(g, 0, 1.371, 2.571, w - 0.531, 2.512, 0.166, blue);
    for (let n = 0; n < 7; n++)
      box(g, 0, 0.399 + n * 0.324, 2.662, w - 0.801, 0.302, 0.093, 0x889eb9);
    for (let n = -1; n <= 1; n++) pane(g, n * 1.301, 1.7, 2.692, 0.997, 0.349);
  } else {
    door(g, doorway, 2.5, accent, i === 0);
    for (const s of [-1, 1])
      pane(
        g,
        -1.037 + s * counter * 0.25,
        1.737,
        2.5,
        counter * 0.5 - 0.124,
        1.363,
        i === 1 ? 0x412c7c : 0x254677,
      );
    box(g, -1.037, 0.986, 2.686, counter + 0.128, 0.136, 0.512, accent);
    for (const s of [-1, 1])
      box(
        g,
        -1.037 + s * (counter / 2 - 0.027),
        0.568,
        2.628,
        0.183,
        0.915,
        0.28,
        accent,
      );
    if (!i) for (const x of [-2.734, -1.376, 0.203]) lunch(g, x, 1.058, 2.791);
  }
  canopy(
    g,
    0,
    2.569,
    w + 0.106,
    2 * Math.floor(w) + 1,
    i === 2 ? accent : i === 3 ? lemon : fascia,
  );
  for (let y = 5.015; y < h; y += 2.162) {
    const n = w > 5 ? 3 : 2;
    for (const q of [1, -1]) {
      face(g, q < 0 ? Math.PI : 0, (side) => {
        for (let j = 0; j < n; j++)
          sash(
            side,
            ((j - (n - 1) / 2) * (w - 0.509)) / n,
            y,
            2.5,
            q > 0 && (j + i) % 2 === 0,
          );
      });
      face(g, (q * Math.PI) / 2, (side) => {
        for (const x of [-1.025, 1.025]) pane(side, x, y, w / 2, 1.33, 1.257);
      });
    }
    box(g, 0, y + 0.974, 0, w + 0.226, 0.194, 5.246, milk);
  }
  roof(g, i, w, h);
}

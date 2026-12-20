import { it, expect } from "vitest";
import { Box3, Mesh } from "three";
import {
  zombieRise,
  zombieWindup,
  zombieHp,
  type Zombie,
} from "@serverbros/shared";
import { walker, shamble } from "../src/game/undead";

it("bounds all three silhouettes to eight baked parts and grounds their shuffling steps", () => {
  const faces = new Set();
  for (const variant of [0, 1, 2]) {
    const r = walker(variant);
    let calls = 0;
    r.g.traverse((o) => {
      if (o instanceof Mesh) calls++;
    });
    expect(calls).toBe(8);
    faces.add((r.head.children[0] as Mesh).geometry.attributes.position.count);
    const z: Zombie = {
      id: 1,
      variant,
      x: 0,
      z: 0,
      stride: 0,
      angle: 0,
      hp: zombieHp,
      wind: 0,
      cooldown: 0,
      dead: 0,
      rise: 0,
      hit: 0,
    };
    for (let i = 0; i < 16; i++) {
      z.stride = (i * Math.PI) / 8;
      shamble(r, z, 1 / 60, 0, false);
      const b = new Box3().setFromObject(r.g, true);
      expect(Math.abs(b.min.y - r.g.position.y)).toBeLessThan(0.025);
      expect(b.max.y - r.g.position.y).toBeLessThan(2.48);
    }
    z.rise = zombieRise;
    shamble(r, z, 0.01, 0, false);
    const low = r.hip.position.y;
    z.rise = 0;
    shamble(r, z, 0.01, 0, false);
    expect(r.hip.position.y).toBeGreaterThan(low + 0.15);
    const previous = r.limbs[0].arm.rotation.z;
    z.wind = 3;
    shamble(r, z, 0.01, 0, false);
    expect(r.limbs[0].arm.rotation.z).toBeGreaterThan(previous + 0.25);
    z.wind = 0;
    z.dead = 4;
    shamble(r, z, 0.01, 0, false);
    expect(r.g.scale.x).toBeLessThan(0.5);
    z.id++;
    z.x = 12;
    z.dead = 0;
    z.wind = zombieWindup;
    shamble(r, z, 0.01, 0, false);
    expect(r.g.position.x).toBe(12);
    expect(r.g.scale.x).toBe(1);
    expect(r.hip.rotation.z).toBe(0);
  }
  expect(faces.size).toBe(3);
});

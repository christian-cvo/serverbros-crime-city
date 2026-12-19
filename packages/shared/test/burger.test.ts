import { it, expect } from "vitest";
import { Arena, clearPath, walk, rest, solids, free } from "../src/burger";
it("cars block shots and movement, not an open lane", () => {
  expect(clearPath({ x: -6, z: -4 }, { x: -6, z: 0 })).toBe(false);
  expect(clearPath({ x: -3, z: 0 }, { x: 3, z: 0 })).toBe(true);
  let p = { x: -6, z: 0 };
  for (let i = 0; i < 80; i++) p = walk(p, 0, -1, 0.3);
  expect(p.z).toBeGreaterThan(-1);
  expect(free(p)).toBe(true);
  expect(solids.length).toBeGreaterThan(5);
});
it("kills, protects respawn and filters hidden players", () => {
  const a = new Arena(),
    p = a.join("x", "A"),
    q = a.join("y", "B");
  Object.assign(p, { x: -3, z: 0, shield: 0 });
  Object.assign(q, { x: 3, z: 0, shield: 0 });
  for (let i = 0; i < 35; i++)
    a.tick(new Map([["x", { ...rest, fire: true }]]));
  expect(p.kills).toBe(1);
  expect(q.hp).toBe(0);
  for (let i = 0; i < 90; i++) a.tick(new Map());
  expect(q.hp).toBe(100);
  expect(q.shield).toBeGreaterThan(0);
  Object.assign(p, { x: -6, z: -4 });
  Object.assign(q, { x: -6, z: 0 });
  expect(a.view("x").players.length).toBe(1);
});
it("a barrel ruptures once, hurts nearby actors and resets", () => {
  const a = new Arena(),
    p = a.join("A", "A"),
    q = a.join("B", "B");
  Object.assign(p, { x: 0, z: -2, shield: 0 });
  Object.assign(q, { x: 2, z: -1, shield: 0 });
  for (let i = 0; i < 9; i++) a.tick(new Map([["A", { ...rest, fire: true }]]));
  expect(a.view("A").barrels[0].hp).toBe(0);
  expect(q.hp).toBeLessThan(100);
  expect(p.hp).toBe(100);
  const hp = q.hp;
  for (let i = 0; i < 410; i++) a.tick(new Map());
  expect(q.hp).toBe(hp);
  expect(a.view("A").barrels[0].hp).toBe(50);
});

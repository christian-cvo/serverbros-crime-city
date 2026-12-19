import { it, expect } from "vitest";
import {
  Arena,
  place,
  halfWidth,
  kerbZ,
  innerStalls,
  rest,
  controls,
  dist,
  step,
  clearPath,
  type Keys,
} from "../src/burger";
function range() {
  const a = new Arena(),
    p = a.join("p", "A"),
    q = a.join("q", "B");
  p.shield = q.shield = 0;
  function tick(change: Partial<Keys> = {}) {
    a.tick(new Map([[p.id, { ...rest, ...change }]]));
  }
  const shoot = (slot = 0, keys: Partial<Keys> = {}) => {
    tick({ slot, fire: true, ...keys });
    return a.traces.filter((t) => t.tick === a.time);
  };
  return { a, p, q, tick, shoot };
}
it("sends a single confirmed damage value, never a hit on shield or empty air", () => {
  const { q, shoot, tick } = range();
  q.shield = 3;
  expect(shoot()[0]).toMatchObject({ impact: "shield", damage: 0, hit: false });
  for (let j = 0; j < 7; j++) tick();
  expect(shoot()[0]).toMatchObject({ impact: "player", damage: 26, hit: true });
  const lane = range();
  lane.q.z = 3;
  lane.p.x = -5;
  expect(lane.shoot(1)[0]).toMatchObject({
    impact: "miss",
    damage: 0,
    hit: false,
  });
});
it("intersects the nearest edge and does not shoot through a grazing corner or the world border", () => {
  const { a, p, q, shoot } = range();
  Object.assign(p, { x: innerStalls[1], z: -kerbZ - 2 });
  Object.assign(q, { x: innerStalls[1], z: 0 });
  const [t] = shoot(0, { angle: Math.PI / 2 });
  expect(t.impact).toBe("metal");
  expect(t.end.z).toBeCloseTo(-kerbZ - 0.875, 3);
  expect(q.hp).toBe(100);
  expect(a.view(q.id).shots).toHaveLength(0);
  const edge = range();
  Object.assign(edge.p, { x: halfWidth - 1, z: 1 });
  expect(edge.shoot()[0].end.x).toBeCloseTo(halfWidth, 3);
  const corner = range();
  Object.assign(corner.p, { x: innerStalls[1] + 1, z: -kerbZ - 1.7999 });
  const [s] = corner.shoot(0, { angle: Math.PI / 4 });
  expect(s.impact).toBe("metal");
  expect(s.end.z).toBeCloseTo(-kerbZ - 0.875, 3);
});
it("selects by distance rather than join order and caps lethal damage at remaining HP", () => {
  const { a, q, shoot, p } = range();
  const near = a.join("later", "C");
  Object.assign(near, { x: 1, z: 0, hp: 3, shield: 0 });
  expect(shoot()[0]).toMatchObject({ damage: 3, kill: true });
  expect(near.dead).toBeGreaterThan(0);
  expect(q.hp).toBe(100);
  expect(p.kills).toBe(1);
});
it("pistol rewards precise focused shots, without a bonus at the edge; bracing costs movement speed", () => {
  const { shoot } = range();
  expect(shoot(0, { focus: true })[0]).toMatchObject({
    precise: true,
    damage: 34,
  });
  const b = range();
  b.q.z = 0.32;
  expect(b.shoot(0, { focus: true })[0]).toMatchObject({
    precise: false,
    damage: 26,
  });
  const fast = range().p,
    slow = range().p;
  step(fast, { ...rest, x: 1, run: true });
  step(slow, { ...rest, x: 1, run: true, focus: true });
  expect(fast.x).toBeGreaterThan(slow.x);
});
it("SMG first round is straight, the burst opens, focus narrows it, pause resets and cooldown holds", () => {
  function spray(focus: boolean) {
    const { p, q, tick, a, shoot } = range();
    q.z = 3;
    const heights: number[] = [];
    for (let j = 0; j < 19; j++) {
      const v = shoot(1, { focus });
      if (v.length) heights.push(v[0].end.z);
    }
    expect(heights).toHaveLength(7);
    expect(p.mag[1]).toBe(23);
    expect(heights[0]).toBe(0);
    expect(Math.abs(heights[6])).toBeGreaterThan(Math.abs(heights[1]));
    for (let j = 0; j < 16; j++) tick({ slot: 1 });
    expect(shoot(1)[0].end.z).toBe(0);
    expect(a.traces).toHaveLength(1);
    return Math.max(...heights.map(Math.abs));
  }
  expect(spray(true)).toBeLessThan(spray(false));
});
it("one shell makes seven simultaneous rays, with tight aimed spread, damage falloff and a single kill", () => {
  function shot(x: number, focus = false) {
    const { p, q, shoot } = range();
    q.x = x;
    const rays = shoot(2, { focus });
    expect(rays).toHaveLength(7);
    expect(p.mag[2]).toBe(4);
    expect(rays.filter((t) => t.kill).length).toBe(p.kills);
    const amount = rays.reduce((sum, t) => sum + t.damage, 0);
    expect(100 - q.hp).toBe(amount);
    return amount;
  }
  expect(shot(-1.5)).toBe(100);
  expect(shot(1)).toBeGreaterThan(shot(4));
  expect(shot(1, true)).toBeGreaterThan(shot(1));
  expect(shot(6)).toBe(0);
});
it("a single shell cannot both break intact glass and hit through that same pane", () => {
  const { p, q, shoot, a } = range();
  Object.assign(p, place(2.04, 23.6));
  Object.assign(q, place(2.04, 26.3));
  const rays = shoot(2, { angle: Math.PI / 2 });
  expect(rays.every((t) => t.impact === "glass")).toBe(true);
  expect(q.hp).toBe(100);
  expect(a.objects.some((o) => o.kind === "glass" && o.timer > 0)).toBe(true);
});
it("a moving shooter aims from the post-step position, not a supplied origin; ignores invalid vectors", () => {
  const { p, q, shoot } = range();
  const point = { x: q.x, z: q.z };
  const [t] = shoot(0, { z: 1, angle: 1, aimPoint: point });
  expect(t.hit).toBe(true);
  expect(t.z).toBe(p.z);
  expect(dist(t.end, q)).toBeCloseTo(0.43, 3);
  for (const val of [
    { origin: point },
    { aimPoint: { x: 1e10, z: 0 } },
    { focus: "true" },
    { damage: 1000 },
    { aimPoint: { x: 0, z: 0, id: "q" } },
  ])
    expect(controls.safeParse({ ...rest, ...val }).success).toBe(false);
});
it("passenger shoots from the moving seat and cannot hit their own car; no driver shot", () => {
  const { a, p, q } = range(),
    c = a.cars[0];
  Object.assign(p, { x: c.x, z: c.z + 1.6 });
  Object.assign(q, { x: c.x, z: c.z - 1.6 });
  c.yaw = Math.PI / 2;
  a.tick(
    new Map([p, q].map((w) => [w.id, { ...rest, use: true, fire: true }])),
  );
  expect(a.traces).toHaveLength(1);
  const [shot] = a.traces;
  expect(shot.owner).toBe(q.id);
  expect(shot.x).toBeCloseTo(c.x - 0.48);
  expect(c.hp).toBe(145);
});
it("short press fires once even if the last packet stays in memory; no replay after cancel", () => {
  const { p, tick } = range();
  for (let i = 0; i < 15; i++) tick({ tap: true, seq: 1, slot: 1 });
  expect(p.mag[1]).toBe(29);
  tick({ seq: 2, slot: 1, reload: true, tap: true });
  for (let i = 0; i < 48; i++) tick({ seq: 2, slot: 1 });
  expect(p.mag[1]).toBe(30);
});
it("one shot on an oblique car hits the visible side and never the player behind", () => {
  const { a, p, q, shoot } = range();
  const c = a.cars[0];
  Object.assign(c, { x: 0, z: 0, yaw: Math.PI / 4 });
  const [t] = shoot();
  expect(t.impact).toBe("car");
  expect(t.end.x).toBeCloseTo(-0.875 * Math.SQRT2, 3);
  expect(c.hp).toBe(119);
  expect(q.hp).toBe(100);
  expect(a.view(p.id).shots).toHaveLength(1);
});
it("SMG and shotgun damage fades over distance rather than changing at an arbitrary tick", () => {
  const trial = (slot: number, x: number) => {
    const { q, shoot } = range();
    q.x = x;
    return Math.max(...shoot(slot).map((t) => t.damage));
  };
  expect(trial(1, 1)).toBeGreaterThan(trial(1, 9.5));
  expect(trial(2, 0)).toBeGreaterThan(trial(2, 4));
});
it("wood, concrete, glass and water have distinct contacts, fish knocks back but cannot hit at distance", () => {
  const probe = (x: number, z: number, angle: number) => {
    const { p, shoot } = range();
    Object.assign(p, place(x, z));
    return shoot(0, { angle })[0].impact;
  };
  expect(probe(-3, 3, Math.PI / 2)).toBe("wood");
  expect(probe(-4, -3, -Math.PI / 2)).toBe("wall");
  expect(probe(-1.6, -2, -Math.PI / 2)).toBe("water");
  const { p, q, shoot } = range();
  q.x = p.x + 1;
  const before = q.x;
  expect(shoot(3)[0].damage).toBe(52);
  expect(q.x).toBeGreaterThan(before);
  expect(range().shoot(3)[0].hit).toBe(false);
});

it("filters individual pellet endpoints but preserves a visible shooter's firing event", () => {
  const { p, q, shoot, a } = range();
  p.z = q.z = -kerbZ - 2.2;
  shoot(2, { angle: -1.1 });
  const own = a.view(p.id).shots,
    visible = a.view(q.id).shots;
  expect(own).toHaveLength(7);
  expect(visible).toHaveLength(5);
  expect(visible).toEqual(own.filter((t) => clearPath(q, t.end)));
  const lane = range();
  lane.p.z = lane.q.z = -kerbZ - 2.2;
  lane.shoot(1, { angle: -0.94 });
  const view = lane.a.view(lane.q.id);
  expect(view.shots).toEqual([]);
  expect(view.players.find((v) => v.id === lane.p.id)).toMatchObject({
    firedAt: view.time,
    firedSlot: 1,
  });
});
it.each([0, 1])(
  "preserves the chamber on a shorter tactical reload and only commits on the final tick, slot %i",
  (slot) => {
    const { p, tick, q, a } = range();
    p.mag[slot] = 3;
    tick({ slot, reload: true });
    const swap = p.loading;
    expect(swap).toBe(slot ? 33 : 27);
    for (let t = 1; t < swap; t++) tick({ slot, fire: true });
    expect(p.mag[slot]).toBe(3);
    expect(a.traces).toHaveLength(0);
    tick({ slot });
    expect(p.mag[slot]).toBe(slot ? 30 : 12);
    p.mag[slot] = 0;
    tick({ slot });
    expect(p.loading).toBe(swap + 9);
    const other = a.view(q.id).players.find((v) => v.id === p.id)!;
    expect(other.reload).toBe(p.loading);
    expect(other.mag[slot]).toBe(0);
    tick({ slot: 3 });
    expect(p.mag[slot]).toBe(0);
    expect(p.loading).toBe(0);
  },
);
it("finishes the final shot before empty auto-load, without a second shot or negative ammo", () => {
  for (const slot of [0, 1, 2]) {
    const { p, tick, a } = range();
    p.mag[slot] = 1;
    tick({ slot, fire: true });
    const start = p.firedAt;
    expect(p.mag[slot]).toBe(0);
    while (p.cd > 1) {
      tick({ slot, fire: true });
      expect(p.reload).toBe(0);
      expect(p.mag[slot]).toBe(0);
    }
    tick({ slot, fire: true });
    expect(p.reload).toBeGreaterThan(0);
    expect(p.firedAt).toBe(start);
    expect(a.traces.every((t) => t.tick === start)).toBe(true);
  }
});
it("only a new click interrupts the feed and spends one fully inserted shell on both sockets", () => {
  const { p, q, tick, a } = range();
  p.mag[2] = 0;
  const load = (seq: number, tap = false) => tick({ slot: 2, seq, tap });
  load(1);
  for (let i = 0; i < 16; i++) load(i + 2, true);
  expect(p.mag[2]).toBe(0);
  expect(a.traces).toHaveLength(0);
  load(17, true); // the held packet must not turn a rejected tap into a delayed shot
  expect(p.mag[2]).toBe(1);
  expect(p.reload).toBeGreaterThan(0);
  load(18, true);
  expect(p.mag[2]).toBe(0);
  expect(p.reload).toBe(0);
  expect(a.traces).toHaveLength(7);
  for (const id of [p.id, q.id]) {
    const view = a.view(id);
    expect(view.players.find((v) => v.id === p.id)).toMatchObject({
      reload: 0,
      loading: 0,
      firedAt: a.time,
    });
    expect(view.shots.filter((t) => t.owner === p.id)).toHaveLength(7);
  }
  const last = p.firedAt;
  load(19, true);
  expect(p.firedAt).toBe(last);
});
it("cannot shortcut a pump cooldown with reload then tap, or gain a round by switching", () => {
  const { p, tick, a } = range();
  tick({ slot: 2, fire: true });
  const last = p.firedAt;
  tick({ slot: 2, reload: true });
  tick({ slot: 2, seq: 3, tap: true });
  expect(p.firedAt).toBe(last);
  expect(p.reload).toBeGreaterThan(0);
  expect(p.mag[2]).toBe(4);
  tick({ slot: 0 });
  for (let i = 0; i < 25; i++) tick();
  expect(p.mag[2]).toBe(4);
  expect(a.traces).toHaveLength(0);
});

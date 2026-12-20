import { it, expect } from "vitest";
import { AdaptiveQuality } from "../src/game/quality";

function rig() {
  const q = new AdaptiveQuality();
  let t = 0;
  function frames(hz: number, seconds: number) {
    for (let i = 0; i < hz * seconds; i++) q.rendered((t += 1000 / hz));
  }
  const ratio = (dpr = 1) => q.pixelRatio(dpr, 1920, 1080, 8192);
  return { q, ratio, frames };
}

it("reduces both scene and shadow resolution under sustained load, then restores them", () => {
  const { q, ratio, frames } = rig();
  expect(ratio(3)).toBe(1.6);
  frames(30, 3);
  expect([ratio(), q.shadows]).toEqual([0.9, 1536]);
  frames(20, 10);
  expect([ratio(), q.shadows]).toEqual([0.7, 768]);
  frames(60, 4);
  expect(ratio()).toBe(0.7);
  frames(60, 15);
  expect([ratio(), q.shadows]).toEqual([1, 2048]);
});

it("does not chase a brief hitch, a tab change or borderline refresh rates", () => {
  const { q, ratio, frames } = rig();
  frames(20, 1);
  q.reset();
  frames(60, 4);
  frames(52, 9);
  q.rendered(90000);
  q.rendered(90017);
  expect([ratio(), q.shadows]).toEqual([1, 2048]);
});

it("backs off after an unsuccessful promotion and bounds wide drawing buffers", () => {
  const { q, ratio, frames } = rig();
  frames(25, 3);
  frames(120, 7);
  expect(ratio()).toBe(1);
  frames(30, 3);
  frames(60, 6);
  expect(ratio()).toBe(0.9);
  frames(60, 6);
  expect(ratio()).toBe(1);
  expect(ratio(0.5)).toBe(0.5);
  expect(q.pixelRatio(2, 9600, 1080, 8192) * 9600).toBeLessThanOrEqual(8192);
});

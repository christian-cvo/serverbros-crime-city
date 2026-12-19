import { expect, it } from "vitest";
import { FrameRate } from "../src/game/frameRate";

it.each([30, 60, 144, 240])(
  "reports %i FPS at the browser cadence without counting the first draw twice",
  (hz) => {
    const meter = new FrameRate();
    for (let i = 0; i < hz / 2; i++) meter.rendered(123 + (1000 * i) / hz);
    expect(meter.label).toBe("– FPS");
    meter.rendered(623);
    expect(meter.label).toBe(`${hz} FPS`);
    for (let i = 1; i <= hz / 2; i++) meter.rendered(623 + (1000 * i) / hz);
    expect(meter.fps).toBe(hz);
  },
);

it("measures whole frames over real elapsed time, including slow paints and overshoot", () => {
  const meter = new FrameRate();
  for (const t of [0, 20, 110, 220, 260, 700]) meter.rendered(t);
  expect(meter.label).toBe("7 FPS");
  expect(meter.duration).toBe("140,0 ms/Bild");
  meter.rendered(900);
  expect(meter.label).toBe("7 FPS");
  meter.rendered(1200);
  expect(meter.label).toBe("4 FPS");
});

it("discards background time and stale samples after a tab switch", () => {
  const meter = new FrameRate();
  meter.rendered(0);
  meter.rendered(500);
  meter.rendered(520);
  meter.reset();
  meter.rendered(40000);
  expect(meter.label).toBe("– FPS");
  expect(meter.duration).toBe("");
  for (let i = 1; i <= 30; i++) meter.rendered(40000 + (1000 * i) / 60);
  expect(meter.label).toBe("60 FPS");
  expect(meter.duration).toBe("16,7 ms/Bild");
});

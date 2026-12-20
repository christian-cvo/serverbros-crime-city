// Run on an isolated production build, never against a shared or public room.
// node tools/comic-smoke.cjs http://127.0.0.1:3231 [outputDir]
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { chromium } = require("@playwright/test");
const base = process.argv[2],
  output = process.argv[3];
assert(
  /^http:\/\/127\.0\.0\.1:\d+$/.test(base),
  "Private test server required",
);
if (output) fs.mkdirSync(output, { recursive: true });
async function empty() {
  const res = await fetch(base + "/api/v1/rooms", { cache: "no-store" });
  assert(res.ok);
  const { count, rooms } = await res.json();
  return count === 0 && rooms.length === 0;
}
// Check the browser's actual pixels, including the first frame composition.
// A loaded JS chunk or a successful room join would not catch a cropped roof.
async function colours(page, image) {
  return page.evaluate(async (bytes) => {
    const png = Uint8Array.from(atob(bytes), (c) => c.charCodeAt(0));
    const bmp = await createImageBitmap(new Blob([png], { type: "image/png" }));
    const ctx = new OffscreenCanvas(1280, 720).getContext("2d");
    ctx.drawImage(bmp, 0, 0);
    bmp.close();
    const { data } = ctx.getImageData(0, 0, 1280, 720);
    let bun = 0,
      lettuce = 0,
      fascia = 0,
      asphalt = 0;
    for (let i = 0; i < data.length; i += 4) {
      const x = (i / 4) % 1280,
        y = Math.floor(i / (4 * 1280)),
        r = data[i],
        g = data[i + 1],
        b = data[i + 2];
      if (x > 805 && x < 1060 && y < 128) {
        if (r > 195 && g > 95 && g < 204 && b < 117 && r > g + 37) bun++;
        if (g > 105 && g > r + 16 && g > b + 36) lettuce++;
      }
      if (
        x > 725 &&
        x < 1060 &&
        y > 130 &&
        y < 272 &&
        r > 170 &&
        g < 102 &&
        b < 108
      )
        fascia++;
      if (
        y > 445 &&
        y < 586 &&
        r > 65 &&
        r < 140 &&
        g > r &&
        b > r + 19 &&
        b < 185
      )
        asphalt++;
    }
    return { bun, lettuce, fascia, asphalt };
  }, image.toString("base64"));
}
(async () => {
  assert(await empty(), "Occupied");
  const failures = [];
  const browser = await chromium.launch({
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 720 },
      deviceScaleFactor: 1,
    });
    page.on("pageerror", (err) => failures.push(err.message));
    page.on("response", (res) => {
      if (res.status() >= 400)
        failures.push(res.status() + " " + new URL(res.url()).pathname);
    });
    // Observe the nameplate and the map without replacing the renderer,
    // controlling time, moving spawns or intercepting network responses.
    await page.addInitScript(() => {
      const ctx = CanvasRenderingContext2D.prototype,
        draw = ctx.fillText;
      window.hud = {};
      ctx.fillText = function (label, x, y, ...rest) {
        if (this.canvas.isConnected) {
          if (/^Nova(?: |$)/.test(label)) window.hud.player = y;
          if (label === "INDUSTRIE" || label === "STADTPARK")
            window.hud[label] = true;
          if (label.includes("WASD")) window.hud.controls = true;
          if (label.includes(" FPS")) window.hud.fps = true;
        }
        return draw.call(this, label, x, y, ...rest);
      };
    });
    await page.goto(base);
    await page.getByRole("button", { name: "Nova", exact: true }).click();
    await page.waitForFunction(
      () =>
        window.hud.controls &&
        window.hud.fps &&
        window.hud.player > 420 &&
        window.hud.player < 516,
    );
    const shot = async (n) =>
      page.screenshot(output ? { path: `${output}/${n}.png` } : {});
    const sample = await colours(page, await shot("arrival"));
    console.log("First guest view (pixels)", sample);
    assert(
      sample.bun > 900 &&
        sample.lettuce > 70 &&
        sample.fascia > 2600 &&
        sample.asphalt > 30000,
    );
    await page.keyboard.down("w");
    try {
      await page.waitForFunction(
        () => window.hud.player < 335 && window.hud.player > 212,
      );
    } finally {
      await page.keyboard.up("w");
    }
    await shot("walk");
    await page.keyboard.press("b");
    await page.waitForFunction(
      () => window.hud.INDUSTRIE && window.hud.STADTPARK,
    );
    await shot("map");
    await page.keyboard.press("b");
    await page.mouse.wheel(0, -267);
    await page.mouse.move(602, 370);
    await page.mouse.down({ button: "middle" });
    await page.mouse.move(677, 432);
    await page.mouse.up({ button: "middle" });
    await page.keyboard.press("Home");
    await page.evaluate(() => {
      window.hud.player = undefined;
    });
    await page.waitForFunction(
      () => window.hud.player < 335 && window.hud.player > 212,
    );
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Nova", exact: true }).waitFor();
    assert.deepEqual(failures, []);
  } finally {
    await browser.close();
  }
  for (let i = 0; i < 60; i++) {
    if (await empty()) {
      console.log(
        "PASS roof in opening shot, tactical framing, map, camera, menu and cleanup",
      );
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw Error("Room still present after leaving");
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

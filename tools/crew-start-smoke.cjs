// Run against a private, empty test server serving the matching production build.
// node tools/crew-start-smoke.cjs http://127.0.0.1:3231 [outputDir]
const { chromium } = require("@playwright/test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const {
  decode,
} = require("../apps/client/node_modules/colyseus.js/lib/msgpack");
const { Client } = require("../apps/client/node_modules/colyseus.js");
const base = process.argv[2];
assert(
  /^http:\/\/127\.0\.0\.1:\d+$/.test(base),
  "Only an isolated loopback test server",
);
const output = process.argv[3];
if (output) fs.mkdirSync(output, { recursive: true });
const names = ["Vera", "Chris", "Nova", "Arne", "Jules"];
const header = Buffer.from([13, 0xa5, ...Buffer.from("frame")]);
const errors = [];
const wait = async (check, message) => {
  const end = Date.now() + 14000;
  while (Date.now() < end) {
    if (await check()) return;
    await new Promise((r) => setTimeout(r, 60));
  }
  throw Error(message);
};
async function empty() {
  const r = await fetch(base + "/api/v1/rooms");
  assert(r.ok);
  const data = await r.json();
  return data.count === 0 && data.rooms.length === 0;
}
async function capture(p, name) {
  if (!output) return;
  await p.screenshot({ path: `${output}/${name}.png`, animations: "disabled" });
}
async function menu(browser, width = 1120, height = 696, mobile = false) {
  const p = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: 1,
    reducedMotion: "reduce",
    isMobile: mobile,
    hasTouch: mobile,
  });
  const view = { p, links: [], frames: 0, joinBodies: [] };
  p.on("pageerror", (err) => errors.push(err.message));
  p.on("request", (req) => {
    if (req.url().includes("/matchmake/")) {
      assert(req.url().endsWith("/joinOrCreate/game"), req.url());
      view.joinBodies.push(req.postDataJSON());
    }
  });
  p.on("response", async (res) => {
    if (res.url().endsWith("/joinOrCreate/game") && res.ok())
      view.id = (await res.json()).sessionId;
  });
  p.on("websocket", (socket) => {
    view.links.push(socket.url());
    socket.on("framereceived", ({ payload: b }) => {
      if (!Buffer.isBuffer(b) || !b.subarray(0, header.length).equals(header))
        return;
      const f = decode(
        b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength),
        header.length,
      );
      view.players = f.players;
      view.frames++;
    });
  });
  // A previously stored account token must not be sent by a direct guest choice.
  await p.addInitScript(() => {
    localStorage.setItem("sessionToken", "test-only-old-session");
  });
  await p.goto(base + "/");
  await p.getByRole("button", { name: "Chris", exact: true }).waitFor();
  await p.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((i) => i.decode()));
  });
  assert.deepEqual(await p.locator("button").allTextContents(), names);
  assert.equal(await p.locator("input,form,canvas").count(), 0);
  assert.equal(view.links.length, 0);
  assert.equal(view.joinBodies.length, 0);
  return view;
}
async function checkLayout(p) {
  const report = await p.locator("button").evaluateAll((bs) =>
    bs.map((b) => {
      const box = b.getBoundingClientRect();
      const face = b.querySelector("img");
      const a = face.getBoundingClientRect();
      const label = b.querySelector("span:last-child").getBoundingClientRect();
      const hit = (r) =>
        b.contains(
          document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2),
        );
      return {
        name: b.textContent,
        center: (box.left + box.right) / 2,
        feet: a.bottom,
        height: a.height,
        middle: innerWidth / 2,
        fit:
          box.left >= -1 &&
          box.right <= innerWidth + 1 &&
          a.top > 0 &&
          label.bottom < innerHeight &&
          hit(a) &&
          hit(label),
        pixels: face.naturalHeight,
      };
    }),
  );
  const [vera, chris, nova, arne, jules] = report;
  assert(Math.abs(nova.center - nova.middle) < 1);
  assert(
    vera.center < chris.center &&
      chris.center < nova.center &&
      nova.center < arne.center &&
      arne.center < jules.center,
  );
  assert(
    vera.feet < chris.feet &&
      chris.feet < nova.feet &&
      jules.feet < arne.feet &&
      arne.feet < nova.feet,
  );
  assert(nova.height > chris.height && nova.height > arne.height);
  assert(
    report.every((q) => q.fit && q.pixels > 500),
    JSON.stringify(report),
  );
}
async function enter(v, name, mode = "click") {
  const { p } = v;
  const button = p.getByRole("button", { name, exact: true });
  const before = v.joinBodies.length;
  if (mode === "touch") await button.tap();
  else if (mode === "keyboard") await button.press("Enter");
  else if (mode === "double")
    await button.evaluate((b) => {
      b.click();
      b.click();
    });
  else await button.click();
  await p.locator("canvas").first().waitFor({ timeout: 15000 });
  await wait(
    () => v.frames >= 3 && v.players?.some((a) => a.id === v.id),
    "No local actor: " + name,
  );
  const me = v.players.find((a) => a.id === v.id);
  const skin = "lpc_" + name.toLowerCase();
  assert.equal(me.skin, skin);
  assert(me.name.startsWith(name), me.name);
  assert.equal(v.joinBodies.length, before + 1);
  assert.deepEqual(v.joinBodies.at(-1), { guestSkin: skin });
  assert.equal(v.links.length, 1);
  assert.equal(
    await p.locator('.crew-start, form, input:not([type="range"])').count(),
    0,
  );
  assert.deepEqual(await p.evaluate(() => window.__errs), []);
  assert.equal(
    await p.evaluate(() => localStorage.getItem("sessionToken")),
    "test-only-old-session",
  );
  await p.waitForFunction(() => document.querySelector("canvas").width > 300);
  console.log("PASS", mode, me.name, me.skin);
  return me;
}
async function pair(a, b, same) {
  await wait(
    () => [a, b].every((v) => v.players?.length === 2),
    "Two actors missing",
  );
  const looks = (v) => v.players.map((x) => [x.id, x.skin, x.name]).sort();
  assert.deepEqual(looks(a), looks(b));
  const [x, y] = a.players;
  assert.notEqual(x.name, y.name);
  assert.equal(x.skin === y.skin, same);
  console.log("PASS same cast on both screens:", x.name, y.name);
}
(async () => {
  assert(await empty(), "Not an empty test server");
  const browser = await chromium.launch({
    args: [
      "--enable-unsafe-swiftshader",
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding",
      "--disable-backgrounding-occluded-windows",
    ],
  });
  try {
    const a = await menu(browser, 1920, 1080);
    for (const [w, h] of [
      [1920, 1080],
      [1366, 768],
      [1200, 800],
      [2560, 1080],
      [1024, 768],
      [880, 880],
      [820, 900],
      [768, 1024],
      [390, 844],
      [360, 640],
      [320, 568],
      [844, 390],
      [667, 375],
    ]) {
      await a.p.setViewportSize({ width: w, height: h });
      await checkLayout(a.p);
      if ([1920, 1366, 1200, 390, 320, 844, 1024, 880, 820, 768].includes(w))
        await capture(a.p, `start-${w}`);
    }
    console.log("PASS layouts, all portraits loaded, zero lobby requests");
    await a.p.setViewportSize({ width: 1600, height: 900 });
    await a.p.getByRole("button", { name: "Chris", exact: true }).hover();
    await capture(a.p, "focus");
    await a.p.route("**/joinOrCreate/game", (route) => route.abort(), {
      times: 1,
    });
    await a.p.getByRole("button", { name: "Vera", exact: true }).click();
    await a.p.getByRole("alert").waitFor();
    assert.equal(await a.p.locator("button:enabled").count(), names.length);
    assert.equal(a.links.length, 0);
    console.log("PASS failed join returns to usable selection");
    await enter(a, "Chris", "double");
    const b = await menu(browser, 960, 640);
    await enter(b, "Chris", "keyboard");
    await pair(a, b, true);
    assert.deepEqual(a.players.map((x) => x.name).sort(), ["Chris", "Chris 2"]);
    await Promise.all([a.p.close(), b.p.close()]);
    await wait(empty, "First room still in use");
    // Fresh spawn pairs: an idle spectator can be displaced by a zombie and
    // disappear from the next guest's filtered frame in a long-lived room.
    for (const [left, right] of [
      ["Vera", "Jules"],
      ["Nova", "Arne"],
    ]) {
      const touch = left === "Vera";
      const [one, two] = await Promise.all([
        touch ? menu(browser, 390, 844, true) : menu(browser, 1120, 696),
        menu(browser, 1024, 640),
      ]);
      await enter(one, left, touch ? "touch" : "click");
      await enter(two, right);
      await pair(one, two, false);
      if (right === "Arne") {
        await one.p.waitForTimeout(540);
        await capture(one.p, "game");
        await capture(two.p, "game-arne");
      }
      const me = () => two.players.find((x) => x.id === two.id);
      const { x, z } = me();
      await two.p.keyboard.down("KeyD");
      await wait(() => Math.hypot(me().x - x, me().z - z) > 0.15, "Movement");
      await two.p.keyboard.up("KeyD");
      await two.p.keyboard.press("Escape");
      await two.p.getByRole("button", { name: "Jules", exact: true }).waitFor();
      await Promise.all([one.p.close(), two.p.close()]);
      await wait(empty, "Room not cleaned up");
    }
    const api = new Client(base.replace("http", "ws"));
    for (const guestSkin of [
      "lpc_zombie",
      "lpc_marcel",
      "lpc_dennis",
      "lpc_rocco",
      "lpc_milo",
      "../../admin",
      42,
    ]) {
      await assert.rejects(api.joinOrCreate("game", { guestSkin }), {
        code: 400,
      });
    }
    await assert.rejects(
      api.joinOrCreate("game", {
        guestSkin: "lpc_arne",
        characterId: "not-an-account",
      }),
      { code: 403 },
    );
    await wait(empty, "Invalid joins left a session");
    assert.deepEqual(errors, []);
    console.log(
      "PASS moved, Esc back to crew, rejected invalid skins, clean server, no runtime errors",
    );
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

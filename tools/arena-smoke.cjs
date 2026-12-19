// Browser smoke test for an empty, isolated Crime City room. No accounts and no test hooks in the game.
const { chromium } = require(process.cwd() + "/node_modules/@playwright/test");
const assert = require("node:assert/strict");
const base = process.argv[2] || "http://127.0.0.1:3199";
const dir = process.env.CC_CAPTURE || require("node:os").tmpdir();
if (
  !["127.0.0.1", "localhost"].includes(new URL(base).hostname) &&
  process.env.CC_EMPTY_STAGING !== "yes"
)
  throw Error("Target must be an isolated test server.");
async function empty() {
  const response = await fetch(base + "/api/v1/rooms");
  assert(response.ok);
  assert.equal((await response.json()).count, 0, "Only run on an empty room");
}
const wait = async (p, text, ms = 9000) => {
  await p.waitForFunction(
    (t) => window.labels.some((l) => l[0].includes(t)),
    text,
    { timeout: ms, polling: 50 },
  );
};
const shot = (p, name) =>
  p.screenshot({ path: `${dir}/CrimeCity-${name}.png` });
const newFrame = (p) =>
  p.evaluate(() => {
    window.labels = [];
  });
(async () => {
  await empty();
  const browser = await chromium.launch({
    args: ["--enable-unsafe-swiftshader"],
  });
  const pages = [],
    errors = [];
  try {
    for (let i = 0; i < 2; i++) {
      const p = await browser.newPage({
        deviceScaleFactor: 0.55,
        viewport: { width: 1366, height: 840 },
      });
      pages.push(p);
      p.on("pageerror", (e) =>
        errors.push(e.name + ": " + e.message.slice(0, 120)),
      );
      p.setDefaultTimeout(10000);
      await p.addInitScript(() => {
        window.labels = [];
        window.frameText = [];
        const proto = CanvasRenderingContext2D.prototype,
          old = proto.fillText,
          clear = proto.clearRect;
        proto.clearRect = function (...a) {
          if (this.canvas.isConnected) {
            window.frameText = [];
          }
          return clear.apply(this, a);
        };
        proto.fillText = function (t, ...a) {
          if (this.canvas.isConnected) {
            window.labels.push([t, ...a]);
            window.frameText.push([t, ...a]);
            if (window.labels.length > 800) window.labels.shift();
          }
          return old.call(this, t, ...a);
        };
      });
      await p.goto(base + "/?gast");
      await wait(p, "ONLINE", 22000);
    }
    const [p, q] = pages;
    for (const c of pages) await wait(c, "2 ONLINE");
    console.log("PASS two isolated pages, one room");
    await p.waitForTimeout(1700);
    await p.mouse.move(1034, 287);
    await p.mouse.click(1034, 287);
    await wait(p, "11 / 12");
    await Promise.all(pages.map(newFrame));
    await p.keyboard.press("r");
    await Promise.all([wait(p, "Magazin wechseln"), wait(q, "LÄDT …")]);
    await Promise.all([shot(p, "Laden"), shot(q, "Perspektive")]);
    await wait(p, "12 / 12");
    console.log("PASS one press, pistol 11→12, reload visible on spectator");
    await p.keyboard.press("3");
    await wait(p, "Schrot");
    await p.mouse.click(992, 262);
    await wait(p, "4 / 5");
    await p.waitForTimeout(840);
    await p.mouse.click(992, 262);
    await wait(p, "3 / 5");
    await newFrame(p);
    await p.keyboard.press("r");
    await wait(p, "Patronen laden");
    await wait(p, "4 / 5");
    await wait(p, "5 / 5");
    console.log("PASS shotgun 3→4→5");
    await p.keyboard.press("2");
    await newFrame(p);
    await wait(p, "SMG");
    await p.mouse.click(1002, 260);
    await wait(p, "29 / 30");
    await newFrame(p);
    await p.keyboard.press("r");
    await wait(p, "Magazin wechseln");
    await p.keyboard.press("1");
    await wait(p, "Pistole");
    await p.waitForTimeout(350);
    await p.mouse.move(1056, 527);
    await p.waitForTimeout(550);
    await shot(p, "Alpha03");
    console.log("PASS SMG reload cancelled → pistol");
    const coords = await p.evaluate(() =>
      frameText.find((l) => l[0].startsWith("Gast-") && l[1] > 800),
    );
    assert(coords, "other player visible");
    const [, x, y] = coords;
    assert(
      await p.evaluate(() => frameText.some((l) => l[0].includes("2 ONLINE"))),
    );
    await p.mouse.move(x, y + 76);
    await p.mouse.down();
    await wait(p, "1 KILL", 6500);
    await p.mouse.up();
    await wait(q, "Erwischt", 5000);
    console.log("PASS PvP kill + death");
    await q.waitForTimeout(3400);
    await newFrame(q);
    await wait(q, "♥ 100");
    console.log("PASS respawn with 100 HP");
    await q.mouse.move(600, 400);
    await q.mouse.down({ button: "middle" });
    await q.mouse.move(350, 480, { steps: 4 });
    await q.mouse.up({ button: "middle" });
    await q.mouse.wheel(0, -200);
    await q.keyboard.down("w");
    await q.waitForTimeout(710);
    await q.keyboard.up("w");
    await shot(q, "Kamera03");
    await p.keyboard.press("b");
    await wait(p, "SCHLIESSEN");
    await shot(p, "Stadtplan");
    await p.keyboard.press("b");
    console.log("PASS city plan, camera inputs; page errors:", errors.length);
    assert.equal(errors.length, 0);
  } catch (e) {
    for (const p of pages)
      console.error(
        "HUD:",
        await p
          .evaluate(() => [...new Set(labels.map((l) => l[0]))])
          .catch(() => []),
      );
    console.error("Errors:", errors);
    throw e;
  } finally {
    await browser.close();
  }
  await new Promise((r) => setTimeout(r, 700));
  await empty();
  console.log("PASS disconnect cleanup");
})().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});

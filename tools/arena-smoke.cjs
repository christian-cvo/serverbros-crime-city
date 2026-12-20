// Browser smoke test for an empty, isolated Crime City room. No accounts and no test hooks in the game.
const { chromium } = require(process.cwd() + "/node_modules/@playwright/test");
const assert = require("node:assert/strict");
const { decode } = require(
  process.cwd() + "/apps/client/node_modules/colyseus.js/lib/msgpack",
);
// Colyseus 0.15 ROOM_DATA + fixstr("frame"). Software WebGL may skip
// a short intermediate shell pose. Check the actual updates in BOTH tabs.
const frameHeader = Buffer.from([13, 0xa5, ...Buffer.from("frame")]);
function trackShells(page, shots) {
  const rounds = [];
  page.on("websocket", (socket) => {
    socket.on("framereceived", ({ payload }) => {
      if (
        !Buffer.isBuffer(payload) ||
        !payload.subarray(0, frameHeader.length).equals(frameHeader)
      )
        return;
      const bytes = payload.buffer.slice(
        payload.byteOffset,
        payload.byteOffset + payload.byteLength,
      );
      const frame = decode(bytes, frameHeader.length);
      for (const s of frame.shots) {
        if (shots.size < 60) {
          const key = s.owner + ":" + s.tick;
          if (shots.has(key)) continue;
          const same = frame.shots.filter(
            (v) => v.owner === s.owner && v.tick === s.tick,
          );
          const viewer = frame.players.find((actor) => actor.id !== s.owner);
          shots.set(key, {
            observer: viewer && { x: viewer.x, z: viewer.z },
            street: {
              damage: frame.damage,
              cars: frame.cars,
              objects: frame.objects,
            },
            ends: same.map((ray) => ray.end),
            slot: s.slot,
            rays: same.length,
            precise: s.precise,
            damage: same.reduce((sum, v) => sum + v.damage, 0),
            kill: same.some((v) => v.kill),
          });
        }
      }
      const shooter = frame.players.find(
        (actor) => actor.slot === 2 && actor.reload > 0,
      );
      if (shooter && rounds.length < 10 && rounds.at(-1) !== shooter.mag[2])
        rounds.push(shooter.mag[2]);
    });
  });
  return rounds;
}
let base = process.argv[2];
const dir = process.env.CC_CAPTURE || require("node:os").tmpdir();
if (
  base &&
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
  await p
    .waitForFunction((t) => window.labels.some((l) => l[0].includes(t)), text, {
      timeout: ms,
      polling: 50,
    })
    .catch(() => {
      throw Error("No HUD feedback: " + text);
    });
};
const shot = (p, name) =>
  p.screenshot({ path: `${dir}/CrimeCity-${name}.png` });
const newFrame = (p) =>
  p.evaluate(() => {
    window.labels = [];
  });
async function run() {
  await empty();
  const browser = await chromium.launch({
    args: [
      "--enable-unsafe-swiftshader",
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding",
      "--disable-backgrounding-occluded-windows",
    ],
  });
  const pages = [],
    shells = [],
    shots = [new Map(), new Map()],
    errors = [];
  try {
    for (let i = 0; i < 2; i++) {
      const p = await browser.newPage({
        deviceScaleFactor: 0.4,
        viewport: { width: 1366, height: 840 },
      });
      pages.push(p);
      shells.push(trackShells(p, shots[i]));
      p.on("pageerror", (e) =>
        errors.push(e.name + ": " + e.message.slice(0, 120)),
      );
      p.setDefaultTimeout(10000);
      await p.addInitScript(() => {
        window.labels = [];
        window.frameText = [];
        window.sounds = [];
        const start = AudioBufferSourceNode.prototype.start;
        AudioBufferSourceNode.prototype.start = function (...args) {
          if (this.buffer && window.sounds.length < 80)
            window.sounds.push(this.buffer.duration.toFixed(3));
          return start.apply(this, args);
        };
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
    for (const c of pages) {
      await wait(c, "2 ONLINE");
      assert.equal(await c.evaluate(() => document.visibilityState), "visible");
    }
    await q.keyboard.press("Control"); // unlock WebAudio in the observing tab too
    console.log("PASS two isolated pages, one room");
    await p.waitForTimeout(1700);
    // Default camera, 1366x840: the corner on the -120° sightline hides
    // the pistol impact and part (but not all) of the pellet fan.
    const corner = [670, 159];
    await p.mouse.move(...corner);
    await p.mouse.click(...corner);
    await wait(p, "11 / 12");
    await Promise.all(pages.map(newFrame));
    await p.keyboard.press("r");
    await Promise.all([wait(p, "Magazin wechseln"), wait(q, "LÄDT …")]);
    await Promise.all([shot(p, "Laden"), shot(q, "Perspektive")]);
    await wait(p, "12 / 12");
    console.log("PASS one press, pistol 11→12, reload visible on spectator");
    await p.keyboard.press("3");
    await wait(p, "Schrot");
    await p.mouse.click(...corner);
    await wait(p, "4 / 5");
    await p.waitForTimeout(840);
    await p.mouse.click(...corner);
    await wait(p, "3 / 5");
    await Promise.all(pages.map(newFrame));
    await p.keyboard.press("r");
    await Promise.all([wait(p, "Patronen laden"), wait(q, "LÄDT …")]);
    await wait(p, "5 / 5");
    for (const seen of shells) assert.deepEqual(seen, [3, 4, 5]);
    console.log("PASS shotgun 3→4→5 on both sockets and both reload HUDs");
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
    await shot(p, "Waffen");
    console.log("PASS SMG reload cancelled → pistol");
    const { clearPath } = await import(
      process.cwd() + "/packages/shared/dist/burger.js"
    );
    assert.deepEqual(
      Array.from(shots[0].values(), (r) => [r.slot, r.rays]),
      [
        [0, 1],
        [2, 7],
        [2, 7],
        [1, 1],
      ],
      "all rounds in the shooter's stream",
    );
    // Both players are stationary and in sight. The observer gets only the
    // endpoints on their side of cover, not every pellet the shooter gets.
    const visible = [];
    for (const [key, r] of shots[0]) {
      assert(r.observer, "observer in view");
      const exposed = r.ends.filter((pt) =>
        clearPath(r.observer, pt, r.street),
      );
      if (exposed.length) visible.push([key, exposed]);
    }
    assert(
      visible.some(([key, ends]) => ends.length < shots[0].get(key).rays),
      "fixture must include partial cover",
    );
    assert(
      visible.length < shots[0].size,
      "fixture must include a fully hidden impact",
    );
    assert.deepEqual(
      Array.from(shots[1], ([key, r]) => [key, r.ends]),
      visible,
      "observer visibility mask",
    );
    for (const [i, page] of pages.entries()) {
      assert(
        Array.from(shots[i].values()).every((r) => !r.damage),
        "shooting into scenery must not hurt opponent",
      );
      const audio = await page.evaluate(() => sounds);
      for (const [duration, expected] of [
        ["0.350", 1],
        ["0.560", 2],
        ["0.217", 1],
      ])
        assert.equal(
          audio.filter((a) => a === duration).length,
          expected,
          "one report per visible trigger, page " +
            i +
            ", duration " +
            duration,
        );
    }
    console.log(
      "PASS 1 pistol, 2 × 7 pellets, 1 SMG; visible rays for observer:",
      visible.map(([, ends]) => ends.length),
      "; one sound per trigger in both browsers",
    );
    // Focus and primary button held together produce pointer chords, not two pointerdowns.
    await p.mouse.down({ button: "right" });
    const locate = () =>
      p.evaluate(() =>
        frameText.find((l) => l[0].startsWith("Gast-") && l[1] > 800),
      );
    await p.waitForTimeout(890);
    for (let n = 0; n < 3; n++) {
      const coords = await locate();
      assert(coords, "other player visible");
      await p.mouse.move(coords[1], coords[2] + (n === 0 ? 45 : 89));
      await p.waitForTimeout(290);
    }
    await Promise.all(pages.map(newFrame));
    const point = await locate();
    await p.mouse.move(point[1], point[2] + 48);
    await p.mouse.down();
    await p.mouse.up();
    await Promise.all([wait(p, "PRÄZISE"), wait(p, "−34"), wait(q, "♥ 66")]);
    assert(
      !(await q.evaluate(() => labels.some((l) => l[0] === "−34"))),
      "private damage number",
    );
    await p.waitForTimeout(300);
    const second = await locate();
    await p.mouse.move(second[1], second[2] + 48);
    await p.mouse.down();
    await wait(p, "1 KILL", 6500);
    await p.mouse.up();
    await p.mouse.up({ button: "right" });
    await wait(q, "Erwischt", 5000);
    await wait(p, "K.O.");
    for (const log of shots) {
      const damage = Array.from(log.values()).filter((r) => r.damage);
      assert.deepEqual(
        damage.map((r) => r.damage),
        [34, 34, 32],
      );
      assert(damage.every((r) => r.precise));
      assert.equal(damage.filter((r) => r.kill).length, 1);
    }
    console.log(
      "PASS right + left, 34 → 34 → 32, shooter-only HUD, KO + death",
    );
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
    console.error(
      "Shots:",
      shots.map((log) =>
        Array.from(log.values(), (r) => [r.slot, r.rays, r.damage, r.precise]),
      ),
    );
    console.error("Errors:", errors);
    throw e;
  } finally {
    await browser.close();
  }
  await new Promise((r) => setTimeout(r, 700));
  await empty();
  console.log("PASS disconnect cleanup");
}
async function main() {
  if (base) return run();
  const fixture = await require("./duel-server.cjs").startDuel();
  base = fixture.origin;
  try {
    await run();
  } finally {
    await fixture.close();
  }
}
main().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});

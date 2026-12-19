// Run against a staging instance with two guest pages in a dedicated room.
const { chromium } = require(process.cwd() + "/node_modules/@playwright/test");
const assert = require("node:assert/strict");
const { decode } = require(
  process.cwd() + "/apps/client/node_modules/colyseus.js/lib/msgpack",
);
// Decode real Colyseus 0.15 ROOM_DATA messages (fixstr frame) on both sockets.
const frameHeader = Buffer.from([13, 0xa5, ...Buffer.from("frame")]);
const seen = [[], []];
function watch(page, index) {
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
      if (
        frame.board.length > 2 ||
        frame.players.some((a) => !ourSeats.has(a.id))
      ) {
        console.error("Third player detected; leaving test");
        void page.context().browser()?.close();
        return;
      }
      const c = frame.cars[0],
        a = frame.players.find((x) => x.id === [...ourSeats][index]);
      seen[index].push({
        t: frame.time,
        ...c,
        px: a?.x,
        pz: a?.z,
        driving: a?.driver,
        seat: a?.car,
        mag: a?.mag[0],
      });
      if (seen[index].length > 900) seen[index].shift();
    });
  });
}
const base = process.argv[2] || "http://127.0.0.1:3213";
function assertServer() {
  assert(
    /^http:\/\/127\.0\.0\.1:\d+$/.test(base) ||
      (process.env.CC_LIVE_TEST === "yes" &&
        base === "https://scc.nova.serverbro.de"),
    "Use the isolated local server or explicitly enable the dedicated guest test",
  );
}

let ownRoom;
const ourSeats = new Set();
const rooms = async () => {
  assertServer();
  const r = await fetch(base + "/api/v1/rooms", { cache: "no-store" });
  assert(r.ok);
  const data = await r.json();
  assert.equal(data.rooms.length, data.count);
  return data.rooms;
};
let preexisting;
async function empty() {
  const active = await rooms();
  if (!preexisting) {
    preexisting = new Set(active.map((r) => r.roomId));
    console.log("Prior games kept separate:", preexisting.size);
    return;
  }
  assert(ownRoom && !preexisting.has(ownRoom));
  assert(
    !active.some(
      (r) => r.roomId === ownRoom || r.sessions.some((s) => ourSeats.has(s)),
    ),
  );
  console.log(
    "Own room disposed, own sessions removed. Other active games:",
    active.length,
  );
}
async function confirmOnlyUs() {
  const active = (await rooms()).find((r) => r.roomId === ownRoom);
  assert(active);
  assert.equal(ourSeats.size, 2);
  for (const ids of [active.sessions, active.players])
    assert(
      ids.length === 2 && ids.every((s) => ourSeats.has(s)),
      "expect only our two test players",
    );
  console.log("PASS dedicated game; our two guest sessions only");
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
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
const latest = (i) => seen[i].at(-1);
async function until(test, label, timeout = 9000) {
  const end = Date.now() + timeout;
  do {
    if (test()) return;
    await delay(25);
  } while (Date.now() < end);
  throw Error("Missing: " + label);
}
const audio = (page) => page.evaluate(() => window.soundReport());

(async () => {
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
    errors = [];
  try {
    for (let i = 0; i < 2; i++) {
      const p = await browser.newPage({
        deviceScaleFactor: 0.28,
        reducedMotion:
          process.env.CC_REDUCED === "1" ? "reduce" : "no-preference",
        viewport: { width: 1366, height: 840 },
      });
      pages.push(p);
      watch(p, i);
      p.on("pageerror", (e) =>
        errors.push(e.name + ": " + e.message.slice(0, 120)),
      );
      p.setDefaultTimeout(10000);
      await p.addInitScript(() => {
        window.labels = [];
        window.frameText = [];
        window.sounds = [];
        const links = new WeakMap(),
          loops = [];
        const connect = AudioNode.prototype.connect,
          start = AudioBufferSourceNode.prototype.start;
        let bus,
          volume = 0,
          analyser,
          peak = 0;
        AudioNode.prototype.connect = function (node, ...rest) {
          links.set(this, node);
          if (
            this instanceof GainNode &&
            node instanceof DynamicsCompressorNode
          )
            bus = this;
          if (
            this instanceof DynamicsCompressorNode &&
            node instanceof AudioDestinationNode
          ) {
            analyser = this.context.createAnalyser();
            analyser.fftSize = 1024;
            connect.call(this, analyser);
          }
          return connect.call(this, node, ...rest);
        };
        AudioBufferSourceNode.prototype.start = function (...args) {
          if (this.loop) {
            const item = {
              src: this,
              meter: this.context.createAnalyser(),
              max: 0,
              maxRate: 0,
              ended: false,
            };
            // Capture the actual sound after each gain. Slow software WebGL can
            // block JS timers during an entire skid; retain recent PCM too.
            item.meter.fftSize = 32768;
            connect.call(links.get(this), item.meter);
            loops.push(item);
            this.addEventListener("ended", () => {
              item.ended = true;
            });
          } else window.sounds.push(this.buffer.duration.toFixed(3));
          return start.apply(this, args);
        };
        const samples = new Float32Array(1024),
          layerSamples = new Float32Array(32768);
        setInterval(() => {
          if (analyser) {
            analyser.getFloatTimeDomainData(samples);
            volume = 0;
            for (const x of samples) volume = Math.max(volume, Math.abs(x));
            peak = Math.max(peak, volume);
          }
          for (const v of loops) {
            if (!v.ended) {
              v.meter.getFloatTimeDomainData(layerSamples);
              for (let i = 0; i < layerSamples.length; i += 4)
                v.max = Math.max(v.max, Math.abs(layerSamples[i]));
              v.maxRate = Math.max(v.maxRate, v.src.playbackRate.value);
            }
          }
        }, 80);
        window.soundReport = () => ({
          sounds: window.sounds,
          bus: bus?.gain.value,
          peak,
          volume,
          layers: loops.map(({ max, maxRate, ended }) => ({
            max,
            maxRate,
            ended,
          })),
        });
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
      await p.route("**/matchmake/joinOrCreate/game", async (route) => {
        try {
          assert.equal(route.request().method(), "POST");
          const url =
            base +
            "/matchmake/" +
            (i === 0
              ? "create/game"
              : "joinById/" + encodeURIComponent(ownRoom));
          const response = await route.fetch({ url, maxRedirects: 0 });
          assert(response.ok());
          const real = await response.json();
          assert(
            real.room.name === "game" && real.room.roomId && real.sessionId,
          );
          if (i === 0) {
            assert(!preexisting.has(real.room.roomId));
            ownRoom = real.room.roomId;
          }
          assert(real.room.roomId === ownRoom);
          ourSeats.add(real.sessionId);
          await route.fulfill({ response });
        } catch {
          await route.abort();
          console.error("Guest matchmaking failed");
        }
      });
      await p.goto(base + "/?gast");
      await wait(p, "ONLINE", 22000);
    }
    const [p, q] = pages;
    await confirmOnlyUs();
    await Promise.all(
      pages.map(async (page, i) => {
        await wait(page, "2 ONLINE", 16000);
        await page.mouse.move(400, 380);
        await page.mouse.down({ button: "middle" });
        await page.mouse.move(454, 380);
        await page.mouse.up({ button: "middle" });
        // The pair of spawn points face a two-way avenue, with the GT in a
        // raised bay. Cross the street on foot, then park along the kerb.
        if (i) {
          await page.keyboard.down("a");
          await until(
            () => latest(i).px <= latest(i).x + 0.74,
            "walk across to GT",
          );
          await page.keyboard.up("a");
        }
        await page.keyboard.down("s");
        await until(() => latest(i).pz >= latest(i).z - 1.92, "reach Komet GT");
        await page.keyboard.up("s");
        await wait(page, "Einsteigen");
      }),
    );
    const slider = p.getByRole("slider", { name: "Spiellautstärke" });
    const expectLevel = async (page, percent) => {
      await page.waitForFunction(
        (pct) => Math.abs(window.soundReport().bus - pct / 100) < 0.001,
        percent,
        { polling: 50, timeout: 4000 },
      );
      assert.equal(
        await page
          .getByRole("slider", { name: "Spiellautstärke" })
          .inputValue(),
        String(percent),
      );
    };
    await Promise.all(pages.map((page) => expectLevel(page, 30)));
    // Exercise native range, keyboard increments and mute; do not inject values.
    await slider.press("End");
    await expectLevel(p, 100);
    await slider.press("ArrowLeft");
    await expectLevel(p, 99);
    await slider.press("Home");
    await expectLevel(p, 0);
    await p.getByRole("button", { name: "Ton an (M)" }).click();
    await expectLevel(p, 99);
    await slider.click();
    const level = Number(await slider.inputValue());
    assert(level >= 47 && level <= 53);
    await expectLevel(p, level);
    await expectLevel(q, 30);
    assert.equal(
      await p.evaluate(() => localStorage.getItem("scc.volume")),
      String(level),
    );
    assert.equal(latest(0).mag, 12, "range must not trigger fire");
    console.log(
      "PASS master bus 30% from first unlock, keyboard, click, mute/restore, stored",
      level,
      "second player 30%",
    );
    await p.keyboard.press("e");
    await wait(p, "Sauber geparkt");
    await wait(p, "Linksklick Hupe");
    await wait(p, "km/h");
    await q.keyboard.press("e");
    await wait(q, "Beifahrer");
    await until(
      () => latest(0).driving && latest(1).rider && latest(1).seat === 0,
      "both seats",
    );
    await p.mouse.click(785, 360);
    await until(() => latest(1).hornAt > 0, "horn");
    await delay(400);
    assert.equal(latest(0).mag, 12, "driver must not shoot");
    console.log("PASS driver HUD, passenger, horn without firing");
    // Hold the brake before accelerating. Under slow software rendering, a
    // second keydown can otherwise arrive after the entire run to the bumper.
    await p.keyboard.down("Space");
    await until(() => latest(0).brake, "handbrake");
    await p.keyboard.down("w");
    await until(() => seen[0].some((s) => s.travel > 0.15), "first gear");
    await until(
      () => seen[0].some((s) => s.skid > 0.25 && s.brake),
      "brake under throttle",
    );
    await until(
      () => latest(0).bumpAt > 0 && latest(1).bumpAt > 0,
      "bumper impact",
    );
    await p.keyboard.up("Space");
    await p.keyboard.up("w");
    await delay(670);
    const other = new Map(seen[1].map((s) => [s.t, s]));
    let common = 0;
    for (const a of seen[0]) {
      const b = other.get(a.t);
      if (!a.rider || !b || a.travel < 0.05) continue;
      for (const k of ["x", "z", "travel", "skid", "brake", "bumpAt", "hornAt"])
        assert.equal(a[k], b[k]);
      common++;
    }
    assert(common >= 5);
    assert(Math.abs(latest(0).x - (12.5 - 3.85)) < 0.005);
    assert(seen.every((arr) => arr.some((f) => f.skid > 0.25 && f.brake)));
    console.log(
      "PASS matched driver/passenger motion on",
      common,
      "moving snapshots, brakes + bumper at x",
      latest(0).x.toFixed(2),
    );
    for (const page of pages) {
      const a = await audio(page);
      for (const d of ["0.519", "0.327", "0.438"])
        assert.equal(
          a.sounds.filter((x) => x === d).length,
          1,
          "ignition/horn/crash " + d,
        );
      assert(a.peak > 0.02);
      assert.equal(a.layers.length, 3);
      assert(a.layers[0].maxRate > 1.5);
      assert(a.layers.every((l) => l.max > 0.01));
      console.log(
        "PASS start, horn, crash once; engine, road, skid PCM peak",
        a.layers.map((v) => v.max.toFixed(2)),
        "engine rate",
        a.layers[0].maxRate.toFixed(2),
        "output peak",
        a.peak.toFixed(3),
      );
    }
    await p.keyboard.press("m");
    await delay(400);
    const muted = await audio(p);
    assert(muted.bus < 0.001 && muted.volume < 0.001);
    assert((await audio(q)).volume > 0.001);
    await p.keyboard.press("m");
    await p.keyboard.down("s");
    await until(
      () => latest(1).x < 5 && latest(1).travel < -0.1,
      "reverse away",
    );
    await p.keyboard.up("s");
    await until(() => Math.abs(latest(0).travel) < 0.009, "coast to idle");
    await q.keyboard.press("e");
    await until(() => latest(1).seat < 0, "passenger exit");
    await p.keyboard.press("e");
    await until(() => latest(0).seat < 0, "driver exit");
    await delay(720);
    for (const page of pages) {
      const a = await audio(page);
      await expectLevel(page, page === p ? level : 30);
      assert(a.layers.every((l) => l.ended));
      assert(a.volume < 0.001);
    }
    assert.deepEqual(errors, []);
    console.log(
      "PASS independent mute, reverse, both exits and engine shutdown. Browser errors: 0",
    );
  } catch (err) {
    console.error(
      "Snapshot:",
      seen.map((a) => a.at(-1)),
      "Audio:",
      JSON.stringify(
        await Promise.all(pages.map((page) => audio(page).catch(() => null))),
      ),
      "Page error count:",
      errors.length,
    );
    throw err;
  } finally {
    await browser.close();
    await delay(650);
    if (ownRoom) await empty();
  }
})().catch((err) => {
  console.error(err.message.slice(0, 200));
  process.exitCode = 1;
});

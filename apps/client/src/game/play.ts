import { walker, shamble } from "./undead";
import { streetDamage } from "./streetDamage";
import { cityBreeze, silhouette } from "./cityLife";
import { surfaceY } from "./pavement";
import { weaponStrip } from "./shotArt";
import { streetLight } from "./streetLight";
import { feedback } from "./feedback";
import { openDisplay, type Display } from "./graphics";
import { FrameRate } from "./frameRate";
import { pose, collapse, loadDisplay } from "./reload";
import { radar, cityPlan } from "./map";
import { barrel, streetItem } from "./block";
import { roadster, carName } from "./cars";
import { dashboard, rubberMarks } from "./driving";
import * as T from "three";
import { Client, type Room } from "colyseus.js";
import {
  Arena,
  zombieHp,
  zombieWindup,
  arenaSkin,
  fuel,
  parkingBay,
  ShoutDeck,
  shouts,
  shoutCooldown,
  type Shout,
  rest,
  step,
  clearPath,
  fixtures,
  supplyNear,
  supplyHint,
  dist,
  aimAngle,
  strideAt,
  weaponSway,
  firingOrigin,
  solids,
  type SelectableSkin,
  type Keys,
  type Frame,
} from "@serverbros/shared";
import { street, avatar } from "./block";
// Only accept the chosen model from an authoritative player frame. In particular,
// an old server that ignores guestSkin must not silently put us in a random outfit.
export async function startGuest(
  host: HTMLElement,
  guestSkin: SelectableSkin,
  signal: AbortSignal,
) {
  const client = new Client(location.origin.replace(/^http/, "ws"));
  const display = await openDisplay(undefined, signal);
  let joined: Room | undefined;
  try {
    const room = await client.joinOrCreate("game", { guestSkin });
    joined = room;
    // Matchmaking can finish after the UI timeout or after a retry.
    if (signal.aborted) throw new Error("Expired join");
    await new Promise<void>((resolve, reject) => {
      const closed = () => finish(false);
      const off = room.onMessage<Frame>("frame", ({ players }) => {
        const me = players.find((p) => p.id === room.sessionId);
        if (me) finish(me.skin === guestSkin);
      });
      function finish(accepted: boolean) {
        off();
        room.onLeave.remove(closed);
        signal.removeEventListener("abort", closed);
        if (accepted) resolve();
        else reject(new Error("No matching guest"));
      }
      room.onLeave(closed);
      signal.addEventListener("abort", closed, { once: true });
    });
    const unmount = mount(host, display, room, true);
    return () => {
      unmount();
      void room.leave(false);
    };
  } catch (e) {
    display.dispose();
    void joined?.leave(false);
    throw e;
  }
}
export async function start(host: HTMLElement, training: boolean) {
  const display = await openDisplay();
  let room: Room | undefined;
  try {
    if (!training)
      room = await new Client(
        location.origin.replace(/^http/, "ws"),
      ).joinOrCreate("game", {});
    const unmount = mount(host, display, room);
    return () => {
      unmount();
      void room?.leave(false);
    };
  } catch (error) {
    display.dispose();
    void room?.leave(false);
    throw error;
  }
}
export function mount(
  host: HTMLElement,
  display: Display,
  room?: Room,
  streetView = false,
  sample?: (now: number) => void,
) {
  let canvas = display.canvas;
  const overlay = document.createElement("canvas");
  host.replaceChildren(canvas, overlay);
  for (const el of [canvas, overlay])
    el.style.cssText =
      "position:fixed;inset:0;width:100%;height:100%;z-index:100;cursor:crosshair;touch-action:none";
  overlay.style.pointerEvents = "none";
  const ctx = overlay.getContext("2d")!;
  const world = new T.Scene(),
    camera = new T.OrthographicCamera(-9, 9, 5, -5, 0.1, 95);
  world.background = new T.Color(0x9acedc);
  const blocks = street(world),
    outlines = blocks.map(silhouette),
    breeze = cityBreeze(world),
    contact = streetLight(world),
    marks = rubberMarks(world);
  const sun = new T.DirectionalLight(0xfff4e3, 2.33),
    sunlight = new T.Vector3(-7, 14, 9);
  sun.position.copy(sunlight);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -19,
    right: 19,
    top: 19,
    bottom: -19,
    near: 0.1,
    far: 48,
  });
  sun.shadow.normalBias = 0.023;
  sun.shadow.bias = -0.00015;
  // Cool bounce light keeps side walls readable without flattening the key.
  const rim = new T.DirectionalLight(0xd0eeff, 0.724);
  rim.position.set(6, 5, -4);
  world.add(new T.HemisphereLight(0xf3f8ff, 0xcbb9dd, 1.836), sun, rim);
  let W = 0,
    H = 0,
    mx = innerWidth * 0.7,
    my = innerHeight * 0.61,
    rot = false,
    tap = false,
    useTap = false,
    reloadTap = false,
    rollTap = false,
    mapOpen = false,
    fire = false,
    // Give the crew an establishing view down the block. No cutscene:
    // movement and aim work immediately; Home still restores the combat view.
    yaw = 0.49,
    pitch = streetView ? 0.44 : 0.68,
    zoom = streetView ? 27 : 22,
    opening = streetView ? 1 : 0,
    manualCamera = false,
    lock = false,
    lastMid = -500,
    slot = 0,
    seq = 0,
    help = false,
    aim = false,
    started = false,
    disconnected = false;
  const key = new Set<string>(),
    controller = new AbortController(),
    signal = controller.signal;
  function reset() {
    streetView = false;
    opening = 0;
    yaw = 0.49;
    pitch = 0.68;
    zoom = 22;
    rot = false;
  }
  function stop() {
    key.clear();
    tap = useTap = reloadTap = rollTap = fire = rot = aim = false;
    mapOpen = false;
  }
  const meter = new FrameRate();
  let showFps = true;
  try {
    showFps = localStorage.getItem("scc.fps") !== "off";
  } catch {
    /* Storage is optional. */
  }
  document.addEventListener(
    "visibilitychange",
    () => {
      meter.reset();
      display.quality.reset();
    },
    {
      signal,
    },
  );
  window.addEventListener("blur", stop, { signal });
  window.addEventListener(
    "keydown",
    (e) => {
      if (sample) return;
      if (
        e.code === "F3" &&
        !e.ctrlKey &&
        !e.altKey &&
        !e.metaKey &&
        !e.shiftKey
      ) {
        e.preventDefault();
        if (!e.repeat) {
          showFps = !showFps;
          try {
            localStorage.setItem("scc.fps", showFps ? "on" : "off");
          } catch {
            /* Keep the toggle usable without storage. */
          }
        }
        return;
      }
      if (e.code === "Tab" || e.code === "Space") e.preventDefault();
      key.add(e.code);
      if (e.repeat) return;
      if (
        e.code === "KeyV" &&
        !e.ctrlKey &&
        !e.metaKey &&
        !mapOpen &&
        !disconnected
      ) {
        e.preventDefault();
        const me = frame?.players.find((a) => a.id === id),
          now = performance.now();
        if (!me || me.dead || !me.hp || now < nextShout) return;
        nextShout = now + shoutCooldown;
        if (room) room.send("shout", e.altKey);
        else {
          const event = deck.pick(id, now, e.altKey);
          if (event) hear(event);
        }
      }
      if (e.code === "KeyR") reloadTap = true;
      if (e.code === "KeyE") useTap = true;
      if (e.code === "Space") rollTap = true;
      if (e.code === "KeyB") mapOpen = !mapOpen;
      if (e.code === "KeyC") {
        manualCamera = true;
        streetView = false;
        lock = !lock;
        rot = false;
      }
      if (e.code === "Home") reset();
      if (e.code === "KeyH") help = !help;
      if (e.code === "Escape") {
        if (mapOpen) {
          mapOpen = false;
          return;
        }
        if (location.protocol === "file:") location.reload();
        else location.assign("/");
      }
      if (/^Digit[1-4]$/.test(e.code)) slot = Number(e.code[5]) - 1;
      if (e.code === "KeyF") slot = 3;
    },
    { signal },
  );
  window.addEventListener("keyup", (e) => key.delete(e.code), { signal });
  function bindCanvas(canvas: HTMLCanvasElement) {
    if (sample) return;
    canvas.oncontextmenu = (e) => e.preventDefault();
    canvas.onwheel = (e) => {
      e.preventDefault();
      if (!lock) {
        manualCamera = true;
        streetView = false;
        zoom = T.MathUtils.clamp(zoom + e.deltaY * 0.012, 8.5, 27);
      }
    };
    // Pointer events send one pointerdown for a chord: pressing fire while
    // already holding focus arrives as a pointermove with both button bits set.
    function buttons(e: PointerEvent) {
      const left = !!(e.buttons & 1);
      if (left && !fire && !rot && !mapOpen) {
        tap = true;
        started = true;
      }
      fire = left;
      aim = !!(e.buttons & 2);
      if (!(e.buttons & 4)) rot = false;
    }
    canvas.onpointerdown = (e) => {
      effects.control.blur();
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
      started = true;
      mx = e.clientX;
      my = e.clientY;
      buttons(e);
      if (e.button === 1 && !lock) {
        manualCamera = true;
        streetView = false;
        const now = performance.now();
        if (now - lastMid < 360) reset();
        else rot = true;
        lastMid = now;
      }
    };
    canvas.onpointermove = (e) => {
      // A drag that began over a HUD control must never become a shot.
      if (e.buttons && !canvas.hasPointerCapture(e.pointerId)) return;
      buttons(e);
      if (rot) {
        yaw -= (e.clientX - mx) * 0.009;
        pitch = T.MathUtils.clamp(pitch + (e.clientY - my) * 0.006, 0.44, 1.36);
      }
      mx = e.clientX;
      my = e.clientY;
    };
    canvas.onpointerup = buttons;
    canvas.onpointercancel = stop;
  }
  bindCanvas(canvas);
  const id = room?.sessionId ?? "local",
    sim = new Arena(),
    pending: Keys[] = [];
  let frame: Frame | undefined;
  const walkers: ReturnType<typeof walker>[] = [];
  const actors = new Map<string, ReturnType<typeof avatar>>();
  const damage = streetDamage(world, blocks, sim.barrels.length),
    effects = feedback(signal, id, host),
    props = sim.barrels.map((o) => {
      const mesh = barrel(o.z === fuel.z);
      mesh.position.set(o.x, 0, o.z);
      world.add(mesh);
      return mesh;
    });
  const cars = sim.cars.map((a, i) => {
      const rig = roadster(i);
      world.add(rig.model);
      rig.model.position.set(a.x, 0, a.z);
      return rig;
    }),
    items = sim.objects.map((a) => {
      const m = streetItem(a.kind);
      world.add(m);
      return m;
    });
  let age = 0,
    picked = 0,
    elapsed = 0;
  function receive(f: Frame) {
    const p = f.players.find((a) => a.id === id);
    if (!p) return;
    effects.observe(f, p, xy, W);
    frame = f;
    elapsed = 0;
    if (p.pickAt > picked) {
      picked = p.pickAt;
      slot = p.pick;
    }
    age = 0;
    while (pending.length && pending[0].seq <= p.ack) pending.shift();
    if (!p.dead) for (const k of pending) step(p, k, f);
  }
  const deck = new ShoutDeck();
  let nextShout = 0;
  let caption: { speaker: string; line: string; until: number } | undefined;
  function hear(event: Shout) {
    const actor = frame?.players.find((a) => a.id === event.speaker),
      me = frame?.players.find((a) => a.id === id);
    const line = shouts[event.clip];
    if (!actor || !me || !line || document.hidden) return;
    const now = performance.now();
    if (actor.id !== id && caption?.speaker === id && caption.until > now)
      return;
    caption = {
      speaker: actor.id,
      line: event.radio ? `Chris · Funk: ${line}` : line,
      until: now + Math.min(4300, Math.max(1950, 1100 + line.length * 88)),
    };
    const dx = actor.x - me.x,
      dz = actor.z - me.z;
    void effects.shout(
      event,
      actor.skin,
      (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / 10,
      0.95 / (1 + 0.092 * Math.hypot(dx, dz)),
    );
  }
  const offShout = room?.onMessage<Shout>("shout", hear);
  const off = room?.onMessage<Frame>("frame", receive);
  const left = () => {
    disconnected = true;
    effects.silence();
    stop();
  };
  room?.onLeave(left);
  if (!room) {
    sim.join(id, "Chris").skin = "lpc_chris";
    sim.join("bot", "Dega · Bot").skin = "lpc_milo";
    receive(sim.view(id));
  }
  const ray = new T.Raycaster(),
    plane = new T.Plane(new T.Vector3(0, 1, 0), -1.16),
    target = new T.Vector3(),
    center = new T.Vector3();
  function tick() {
    const me = frame?.players.find((a) => a.id === id);
    if (!me) return;
    const x = +key.has("KeyD") - +key.has("KeyA"),
      z = +key.has("KeyS") - +key.has("KeyW"),
      c = Math.cos(yaw),
      s = Math.sin(yaw);
    if (x || z || useTap || reloadTap) started = true;
    if (x || z || rollTap || useTap || me.dead) streetView = false;
    const input = {
      x: x * c + z * s,
      z: z * c - x * s,
      angle: aimAngle(firingOrigin(me, frame!.cars), target, me.angle),
      aimPoint: { x: target.x, z: target.z },
      focus: aim && !rot && !mapOpen,
      seq: ++seq,
      use: useTap,
      gas: -z,
      steer: x,
      run: key.has("ShiftLeft") || key.has("ShiftRight"),
      roll: rollTap || key.has("Space"),
      reload: reloadTap,
      slot,
      tap: tap && !rot && !mapOpen,
      fire: fire && !tap && !rot && !mapOpen,
    };
    const len = Math.max(1, Math.hypot(input.x, input.z));
    tap = reloadTap = useTap = rollTap = false;
    input.x /= len;
    input.z /= len;
    if (room) {
      if (disconnected) return;
      if (
        input.tap &&
        !input.reload &&
        !input.roll &&
        !input.use &&
        !me.dead &&
        !me.driver &&
        !me.reload &&
        !me.cd &&
        me.roll <= 46 &&
        me.slot === slot &&
        me.mag[slot]
      ) {
        effects.anticipate(slot, input.seq);
        if ((input.x || input.z) && me.car < 0 && !me.air) me.sway = 1;
      }
      room.send("keys", input);
      if (pending.length < 9 && !me.dead) {
        pending.push(input);
        step(me, input, frame);
      }
      return;
    }
    if (!started) return;
    const bot = sim.people.get("bot")!,
      t = sim.time,
      vis = clearPath(bot, me, sim),
      dir = Math.atan2(me.z - bot.z, me.x - bot.x),
      chase = dist(me, bot) > 5 || !vis;
    const angle = chase
      ? dir
      : dir + Math.PI * 0.5 * Math.sign(Math.cos(t * 0.052));
    sim.tick(
      new Map([
        [id, input],
        [
          "bot",
          {
            ...rest,
            x: 0.47 * Math.cos(angle),
            z: 0.47 * Math.sin(angle),
            angle: dir + 0.14 * Math.sin(t * 0.12),
            fire: vis && t % 17 === 0 && t > 60,
          },
        ],
      ]),
    );
    receive(sim.view(id));
  }
  function tag(
    x: number,
    y: number,
    text: string,
    color = "white",
    size = 15,
    maxWidth?: number,
  ) {
    ctx.fillStyle = color;
    ctx.font = `900 ${size}px system-ui`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#131326";
    ctx.strokeText(text, x, y, maxWidth);
    ctx.fillText(text, x, y, maxWidth);
  }
  function panel(x: number, y: number, w: number, h: number) {
    ctx.fillStyle = "#10172bef";
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
  }
  function xy(x: number, z: number, y: number) {
    const v = new T.Vector3(x, y, z).project(camera);
    return [((1 + v.x) * W) / 2, ((1 - v.y) * H) / 2];
  }
  let zoomFactor = 1,
    clock = performance.now(),
    acc = 0,
    raf = 0;
  const still =
    !!sample || matchMedia("(prefers-reduced-motion: reduce)").matches;
  function draw(now: number) {
    raf = requestAnimationFrame(draw);
    // The local A/B test holds the same training frame for both renderers.
    const dt = sample ? 0 : Math.min(0.12, (now - clock) / 1000);
    clock = now;
    if (room) age += dt;
    elapsed += dt;
    acc = Math.min(0.13, acc + dt);
    if (W !== innerWidth || H !== innerHeight) {
      W = overlay.width = Math.max(1, innerWidth);
      H = overlay.height = Math.max(1, innerHeight);
      display.quality.reset();
    }
    ctx.clearRect(0, 0, W, H);
    if (!frame || disconnected) {
      tag(
        W / 2,
        H / 2,
        disconnected ? "Verbindung verloren · Neu laden" : "Verbinde …",
      );
      return;
    }
    const player = frame.players.find((a) => a.id === id)!;
    const focusing = aim && !rot && !mapOpen && !player.driver && !player.dead;
    // Ease into the existing tactical framing when the player starts moving.
    // Never override a user drag, wheel input or a locked camera.
    if (!streetView && opening > 0) {
      opening = still ? 0 : Math.max(0, opening - dt * 2.7);
      if (!manualCamera && !lock) {
        pitch = 0.68 - 0.24 * opening;
        zoom = 22 + 5 * opening;
      }
    }
    const desiredZoom = lock ? 1 : focusing ? 0.87 : player.driver ? 1.26 : 1;
    zoomFactor +=
      (desiredZoom - zoomFactor) * (still ? 1 : 1 - Math.exp(-dt * 20));
    const w =
        Math.min(28, Math.max(zoom, ((zoom * W) / H) * 0.54)) * zoomFactor,
      h = (w * H) / W;
    Object.assign(camera, {
      left: -w / 2,
      right: w / 2,
      top: h / 2,
      bottom: -h / 2,
    });
    camera.updateProjectionMatrix();
    const s = Math.sin(yaw),
      c = Math.cos(yaw),
      lead = still || rot ? 0 : focusing ? 1.5 : 0.65;
    const dest = new T.Vector3(
      player.x + lead * ((mx / W - 0.5) * c + (my / H - 0.5) * s),
      0.7 + opening * Math.min(4.634, h * (W > 930 ? 0.304 : 0.19)),
      player.z + lead * ((my / H - 0.5) * c - (mx / W - 0.5) * s),
    );
    center.lerp(
      dest,
      seq < 2 || center.distanceTo(dest) > 4 ? 1 : 1 - Math.exp(-dt * 17),
    );
    camera.position
      .set(s * Math.cos(pitch), Math.sin(pitch), c * Math.cos(pitch))
      .multiplyScalar(36)
      .add(center);
    camera.lookAt(center);
    sun.target.position.copy(center);
    sun.target.updateMatrixWorld();
    sun.position.copy(center).add(sunlight);
    camera.updateMatrixWorld();
    ray.setFromCamera(
      new T.Vector2((mx / W) * 2 - 1, 1 - (my / H) * 2),
      camera,
    );
    ray.ray.intersectPlane(plane, target);
    const px = W / w;
    // The trigger plane goes through torso height. If the pointer is over a
    // visible model, remove just its projected height (not lateral error).
    // Otherwise a click on the cap can land a whole street tile behind it.
    let nearest = Infinity;
    for (const other of [...frame.players, ...frame.zombies]) {
      if (
        other.dead ||
        other.id === id ||
        ("air" in other && (other.air || other.car >= 0))
      )
        continue;
      const level = surfaceY(other.x, other.z);
      const [x, y] = xy(other.x, other.z, 1.16 + level);
      const offset = (mx - x) / px;
      if (
        Math.abs(offset) > 0.33 ||
        Math.abs(my - y) > px * 0.79 * Math.cos(pitch) ||
        Math.abs(my - y) >= nearest
      )
        continue;
      nearest = Math.abs(my - y);
      target.set(other.x + c * offset, 1.16, other.z - s * offset);
    }
    while (acc >= 1 / 30) {
      tick();
      acc -= 1 / 30;
    }
    const f = frame,
      me = f.players.find((a) => a.id === id)!;
    const phase = Math.min(room ? 1.95 : 0.99, room ? elapsed * 30 : acc * 30);
    const localSway = still ? 0 : weaponSway(me, acc * 30);
    effects.prepare(f, me, xy, W, dt, still);
    const showCursor =
      !mapOpen && !me.dead && !me.driver && !rot && !key.has("Tab");
    canvas.style.cursor = showCursor ? "none" : rot ? "grabbing" : "default";
    f.cars.forEach((car, i) => {
      const { model, update } = cars[i];
      const mix =
        !model.visible || dist(model.position, car) > 3
          ? 1
          : 1 - Math.exp(-dt * 30);
      model.visible = car.hp > 0;
      if (model.visible) {
        model.position.lerp(
          new T.Vector3(car.x, surfaceY(car.x, car.z), car.z),
          mix,
        );
        const diff = -car.yaw - model.rotation.y;
        model.rotation.y += Math.atan2(Math.sin(diff), Math.cos(diff)) * mix;
        update(car, dt, still);
      }
      if (car.reset > 399) {
        const [x, y] = xy(car.x, car.z, 0.9);
        tag(x, y, "BUMM!", yellowFlash, 32);
      } else if (car.hp > 0 && car.hp < 145 && !car.driver && !car.rider) {
        const [x, y] = xy(car.x, car.z, 2);
        tag(x, y, `${car.hp} HP`, yellowFlash, 11);
      }
    });
    // Reuse a hidden rig of the same shift when visibility changes. Never
    // interpolate an old zombie's position into a newly spawned one.
    for (const rig of walkers) rig.g.visible = false;
    for (const z of f.zombies) {
      let rig =
        walkers.find((r) => r.id === z.id) ??
        walkers.find(
          (r) =>
            r.kind === z.variant &&
            !r.g.visible &&
            !f.zombies.some((o) => o.id === r.id),
        );
      if (!rig) {
        rig = walker(z.variant);
        walkers.push(rig);
        world.add(rig.g);
      }
      shamble(rig, z, dt, phase, still);
      if (z.dead) continue;
      const pos = rig.g.position;
      if (z.wind) {
        const [u, v] = xy(pos.x, pos.z, pos.y + 0.046);
        ctx.save();
        ctx.translate(u, v);
        ctx.scale(1, Math.sin(pitch));
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#ff773d";
        ctx.fillStyle = "#fe63212c";
        ctx.beginPath();
        ctx.arc(0, 0, 1.24 * px, 0, 2 * Math.PI);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(
          0,
          0,
          1.24 * px,
          -Math.PI / 2,
          Math.PI * (1.5 - (2 * (z.wind - phase)) / zombieWindup),
        );
        ctx.stroke();
        ctx.restore();
        tag(u, v + 1.24 * px * Math.sin(pitch) + 13, "BISS!", "#ffbd63", 13);
      } else if (z.hp < zombieHp || dist(z, me) > 2.35) {
        const [u, v] = xy(pos.x, pos.z, pos.y + 2.52);
        tag(u, v, "Zombie", z.hit ? "#fff5b4" : "#c6fb92", 12);
        if (z.hp < zombieHp) {
          panel(u - 23, v + 8, 46, 7);
          ctx.fillStyle = "#afe865";
          ctx.fillRect(u - 21, v + 10, (42 * z.hp) / zombieHp, 3);
        }
      }
    }
    for (const a of actors.values()) a.g.visible = false;
    for (const a of f.players) {
      let rig = actors.get(a.id);
      const skin = arenaSkin(a.skin);
      if (!rig || rig.skin !== skin) {
        if (rig) {
          world.remove(rig.g);
          dispose(rig.g);
        }
        rig = avatar(skin);
        world.add(rig.g);
        actors.set(a.id, rig);
        rig.g.position.set(a.x, 0, a.z);
      }
      const { g } = rig;
      g.visible = !a.dead || a.dead >= 62;
      if (a.dead) {
        collapse(rig, a, phase, still);
        continue;
      }
      g.rotation.set(0, -a.angle, 0, "YXZ");
      // Local steps already include unacknowledged inputs. Interpolate only
      // the fraction since the last local tick (remote: since the snapshot).
      const gait = strideAt(a, a.id === id ? acc * 30 : phase);

      g.position.lerp(
        new T.Vector3(a.x, 0, a.z),
        dist(g.position, a) > 2
          ? 1
          : 1 - Math.exp(-dt * (a.id === id ? 32 : 17)),
      );
      g.rotation.y =
        a.id === id
          ? -aimAngle(firingOrigin(a, f.cars), target, a.angle)
          : -a.angle;
      g.rotation.z = a.roll > 46 && !still ? ((54 - a.roll) * Math.PI) / 4 : 0;
      g.position.y = surfaceY(g.position.x, g.position.z);
      pose(rig, a, {
        time: (f.time + phase) / 30,
        speech: still ? 0 : effects.speech(a.id),
        phase,
        still,
        gait,
        dt,
        age: effects.age(a),
        aimSway: a.id === id ? localSway : still ? 0 : weaponSway(a, phase),
        turn: cars[a.car]?.turn ?? 0,
      });
      if (a.air)
        g.position.y += still ? 0.45 : 2.8 * Math.sin((a.air * Math.PI) / 31);
      const vehicle = f.cars[a.car];
      if (vehicle) {
        const q = a.driver ? -0.48 : 0.48;
        const { position: seat, rotation } = cars[a.car].model;
        g.position.set(
          seat.x + Math.sin(rotation.y) * q,
          seat.y + 0.41,
          seat.z + Math.cos(rotation.y) * q,
        );
        if (a.driver) g.rotation.y = rotation.y;
        rig.hips.visible = false;
      } else rig.hips.visible = true;

      const [tx, y] = xy(g.position.x, g.position.z, 2.52 + g.position.y);
      const ty = y - (a.driver && vehicle?.rider ? 48 : 0);
      tag(
        tx,
        ty,
        a.name +
          (a.streak >= 3 ? ` ★ ${a.streak * 100}` : "") +
          (a.shield ? " ◇" : ""),
        a.hit ? "#ffcd42" : "white",
      );
      if (caption?.speaker === a.id && caption.until > now) {
        const text = caption.line;
        ctx.font = "900 16px system-ui";
        const width = ctx.measureText(text).width;
        const size = Math.min(16, (16 * Math.max(1, W - 36)) / width);
        const half = (width * size) / 32 + 10;
        const cx = Math.max(half + 6, Math.min(tx, W - half - 6)),
          cy = Math.max(18, ty - 36);
        panel(cx - half, cy - 14, half * 2, 28);
        tag(cx, cy, text, "#ffde72", size);
      }
      panel(tx - 38, ty + 10, 76, 8);
      ctx.fillStyle = a.id === id ? "#4aeafa" : "#ff4754";
      ctx.fillRect(tx - 35, ty + 12, a.hp * 0.7, 4);
      if (a.reload) {
        ctx.fillStyle = "#ffcb54";
        ctx.fillRect(
          tx - 35,
          ty + 18,
          70 * Math.min(1, 1 - (a.reload - phase) / a.loading),
          3,
        );
        if (a.id !== id) tag(tx, ty - 17, "LÄDT …", "#ffe192", 11);
      }
    }
    for (const [k, v] of actors)
      if (!v.g.visible && k !== id) {
        world.remove(v.g);
        dispose(v.g);
        actors.delete(k);
      }
    damage(f, me, phase, still);
    const silhouettes = [...f.players, ...f.zombies];
    blocks.forEach((block, i) => {
      if (!block.visible) return;
      const b = outlines[i];
      const hidden = silhouettes.some((p) => {
        // Include the chassis, not just the driver's head, in the occlusion fade.
        const t = (b.x - p.x) * s + (b.z - p.z) * c;
        const seat = "car" in p ? f.cars[p.car] : undefined;
        const reach = seat
          ? Math.abs(Math.sin(yaw + seat.yaw)) * 1.92 +
            Math.abs(Math.cos(yaw + seat.yaw)) * 0.87
          : 0;
        const width = seat
          ? Math.abs(Math.cos(yaw + seat.yaw)) * 1.92 +
            Math.abs(Math.sin(yaw + seat.yaw)) * 0.87
          : 0.52;
        return (
          t > 0 &&
          (t - reach - (b.w * Math.abs(s) + b.d * Math.abs(c)) * 0.5) *
            Math.tan(pitch) <
            b.h &&
          Math.abs((b.x - p.x) * c - (b.z - p.z) * s) <
            (b.w * Math.abs(c) + b.d * Math.abs(s)) * 0.5 + width
        );
      });
      block.traverse((o) => {
        if (o instanceof T.Mesh && o.material.transparent !== hidden) {
          // Re-select the non-opaque shader on the state transition. Otherwise
          // baked wheels and windows can stay solid even at low opacity.
          o.material.transparent = hidden;
          o.material.opacity = hidden
            ? solids[i].kind === "car"
              ? 0.08
              : 0.12
            : 1;
          o.material.depthWrite = true;
          o.material.needsUpdate = true;
        }
      });
    });
    f.objects.forEach((o, i) => {
      const m = items[i];
      m.visible = !o.timer || ["pad", "hydrant"].includes(o.kind);
      const floating = ["smg", "schrot", "burger"].includes(o.kind);
      m.position.set(
        o.x,
        floating && !still ? 0.1 * Math.sin(now * 0.004) : 0,
        o.z,
      );
      if (floating && !still) m.rotation.y = now * 0.002;
      if (o.kind === "bin") m.rotation.x += dt * 14 * Math.hypot(o.vx, o.vz);
      if (o.kind === "glass" && o.timer > 433 && !still) {
        for (let j = 0; j < 13; j++) {
          const [x, y] = xy(
            o.x + Math.sin(j) * 0.9,
            o.z,
            2 - (450 - o.timer) * 0.09 + Math.cos(j) * 0.44,
          );
          ctx.fillStyle = "#baf7ff";
          ctx.fillRect(x, y, 6, 6);
        }
      }
      if (o.kind === "hydrant" && o.timer) {
        for (let n = 0; n < 30; n++) {
          const h = ((still ? 0 : now * 0.0015) + n / 30) % 1;
          const [x, y] = xy(
            o.x + Math.cos(n) * h * 0.58,
            o.z + Math.sin(n) * h * 0.58,
            0.68 + 3.1 * h,
          );
          ctx.fillStyle = n % 2 ? "#45bcff" : "#ccfcff";
          ctx.fillRect(x, y, 5, 8);
        }
      }
    });
    f.barrels.forEach((o, j) => {
      props[j].visible = o.hp > 0;
      props[j].rotation.z = o.hp < 50 ? 0.14 : 0;
    });
    breeze(dt, still);
    contact(f, s, c, pitch, actors);
    if (!still) marks(f);
    effects.attach(actors, still);
    display.render(world, camera, sun, W, H);
    if (canvas !== display.canvas) {
      const next = display.canvas;
      next.style.cssText = canvas.style.cssText;
      canvas.replaceWith(next);
      canvas = next;
      stop();
      bindCanvas(canvas);
      meter.reset();
    }
    if (!document.hidden) {
      meter.rendered(now);
      if (sample) sample(now);
      else display.quality.rendered(now);
    }
    effects.draw(ctx, xy, dt, still, px);
    const cyan = "#50e2fb",
      yellow = "#ffd159";
    // Only the nearby, visible object under fire gets a temporary status bar.
    for (const o of fixtures) {
      const state = f.damage[o.slot];
      if (
        !state ||
        !state.at ||
        dist(o, me) > 11 ||
        !clearPath(me, o, f, o.slot)
      )
        continue;
      const cash = o.kind === "atm" && !state.hp && !state.used;
      if (!cash && (!state.hp || f.time - state.at > 48)) continue;
      const [x, y] = xy(o.x, o.z, cash ? 1.14 : outlines[o.slot].h + 0.56);
      if (cash) {
        tag(x, y, "+100", "#95ffb0", 13);
        continue;
      }
      tag(x, y - 10, o.fixture!.label, "#fff1c8", 12);
      panel(x - 31, y, 62, 7);
      ctx.fillStyle = state.hp > o.fixture!.hp * 0.48 ? yellow : "#ff7953";
      ctx.fillRect(x - 29, y + 2, (58 * state.hp) / o.fixture!.hp, 3);
    }
    panel(16, 16, 207, 43);
    tag(
      119,
      38,
      room
        ? "CRIME CITY  /  " + f.board.length + " ONLINE"
        : "CRIME CITY  /  BOT",
      cyan,
      14,
    );
    const scoreWidth = Math.min(189, Math.max(72, W - 247)),
      scoreX = W - 16 - scoreWidth / 2,
      compact = scoreWidth < 175;
    panel(W - 16 - scoreWidth, 16, scoreWidth, showFps ? 66 : 43);
    tag(
      scoreX,
      showFps ? 30 : 38,
      compact
        ? `S${me.streak} · K${me.kills}`
        : `Serie ${me.streak}    ${me.kills} ${me.kills === 1 ? "KILL" : "KILLS"}`,
      yellow,
      compact ? 12 : 15,
    );
    if (showFps) {
      const tint = !meter.duration
        ? cyan
        : meter.fps >= 55
          ? "#9affaf"
          : meter.fps >= 30
            ? yellow
            : "#ff8979";
      const detail = !compact && meter.duration;
      tag(detail ? scoreX - 52 : scoreX, 50, meter.label, tint, 13);
      if (detail) tag(scoreX + 35, 50, meter.duration, "#c8d6ed", 12, 98);
      tag(
        scoreX,
        68,
        compact
          ? display.backend
          : `${display.backend} · ${canvas.width}×${canvas.height}`,
        cyan,
        11,
        scoreWidth - 8,
      );
    }
    panel(16, H - 67, 174, 49);
    tag(62, H - 42, "♥ " + me.hp);
    ctx.fillStyle = cyan;
    ctx.fillRect(100, H - 46, me.hp * 0.73, 9);
    if (me.driver) dashboard(ctx, f.cars[me.car], me.car);
    else weaponStrip(ctx, me);
    radar(ctx, f, me, yaw);
    if (me.reload && !me.dead) {
      loadDisplay(ctx, me, phase, still);
      panel(W / 2 - 85, H / 2 + 74, 170, 28);
      ctx.fillStyle = cyan;
      ctx.fillRect(
        W / 2 - 78,
        H / 2 + 95,
        156 * (1 - Math.max(0.03, me.reload - phase) / me.loading),
        3,
      );
      tag(
        W / 2,
        H / 2 + 86,
        me.slot === 2
          ? me.mag[2] && !me.cd && me.roll <= 46
            ? "Klick · Schießen"
            : "Patronen laden"
          : me.mag[me.slot]
            ? "Magazin wechseln"
            : "Leer · Nachladen",
        whiteColor,
        12,
      );
    }
    if (me.car >= 0) {
      const car = f.cars[me.car];
      if (me.driver && Math.abs(car.travel) < 0.012 && parkingBay(car))
        tag(W / 2, 107, "P · Sauber geparkt", "#9affaf", 14);
      if (!me.driver)
        tag(
          W / 2,
          107,
          `${carName(me.car)}  ·  ${car.hp} / 145 HP`,
          yellow,
          13,
        );
      tag(
        W / 2,
        80,
        me.driver
          ? "W/S Gas · A/D Lenken · Leertaste Drift · Linksklick Hupe · E Aussteigen"
          : "Beifahrer · Linksklick feuern · E Aussteigen",
        cyan,
        14,
      );
    } else if (
      f.cars.some(
        (c) =>
          c.hp &&
          (!c.rider || !c.driver) &&
          dist(c, me) < 2.7 &&
          clearPath(c, me, f),
      )
    )
      tag(W / 2, 80, "E · Einsteigen", yellow);
    else if (!me.dead) {
      const o = supplyNear(me, f);
      const receipt =
        f.receipt && f.time - f.receipt.at < 44 ? f.receipt.text : undefined;
      const hint =
        receipt ?? (o ? supplyHint(o.kind, f, o.slot, me) : undefined);
      if (hint) {
        ctx.font = "900 15px system-ui";
        const width = ctx.measureText(hint).width + 36;
        panel((W - width) / 2, 64, width, 33);
        tag(W / 2, 80, hint, receipt ? "#9affaf" : yellow, 15);
      }
    }
    if (me.boost && !me.dead) {
      panel(16, H - 101, 174, 28);
      tag(
        103,
        H - 87,
        `BRAUSE · TEMPO  ${Math.ceil(me.boost / 30)} s`,
        "#9affaf",
        13,
      );
    }
    if (me.bonus) tag(105, 121, `Prämie ${me.bonus}`, yellow);
    if (f.feed) tag(W / 2, 36, f.feed);
    if (me.dead)
      tag(W / 2, H / 2, "Erwischt!  " + Math.ceil(me.dead / 30), yellow, 31);
    if (lock) tag(W / 2, 65, "Kamera fixiert · C");
    if (age > 2) tag(W / 2, 95, "Verbindung stockt");
    if (streetView && !started && !help && W > 930) {
      const hintWidth = Math.min(484, W - 22);
      panel((W - hintWidth) / 2, H - 66, hintWidth, 37);
      tag(
        W / 2,
        H - 47,
        "WASD laufen   ·   Linksklick feuern   ·   B Karte   ·   H Hilfe",
        whiteColor,
        14,
        hintWidth - 20,
      );
    } else if (!started || help) {
      const helpWidth = Math.min(608, W - 24);
      panel((W - helpWidth) / 2, H - 162, helpWidth, 86);
      tag(
        W / 2,
        H - 141,
        "Linksklick feuern · Rechtsklick stabilisiert beim Laufen · Mitte anvisieren",
        yellow,
        13,
        helpWidth - 24,
      );
      tag(
        W / 2,
        H - 118,
        "WASD laufen · Shift Sprint · Leertaste Rolle · 1–4 Waffen · R laden · Rad Zoom",
        whiteColor,
        13,
        helpWidth - 24,
      );
      tag(
        W / 2,
        H - 95,
        "E Auto/Beute · V Pöbeln · Alt+V Chris-Funk · B Karte · M Ton · F3 FPS · H Hilfe",
        cyan,
        13,
        helpWidth - 24,
      );
    } else
      tag(
        W / 2,
        H - 32,
        "V  Pöbeln   ·   B  Karte   ·   H  Hilfe    ·    Tab  Rangliste    ·    Esc  Menü",
        "#ffedcf",
        12,
      );
    if (showCursor) {
      const origin = firingOrigin(me, f.cars),
        distance = dist(target, origin);
      let cx = mx,
        cy = my;
      // Project the offset only. Never feed sway back into the pointer, the
      // torso correction or the camera, even after turning or zooming.
      if (localSway && distance >= 0.06) {
        const angle = aimAngle(origin, target, me.angle) + localSway;
        const [u, v] = xy(
          origin.x + distance * Math.cos(angle),
          origin.z + distance * Math.sin(angle),
          target.y,
        );
        const [sx, sy] = xy(target.x, target.z, target.y);
        cx += u - sx;
        cy += v - sy;
      }
      effects.cursor(ctx, me, cx, cy, px, distance, focusing, still, phase);
    }
    effects.control.visible(!mapOpen && !key.has("Tab"));
    if (mapOpen) cityPlan(ctx, f, me);
    else if (key.has("Tab")) {
      panel(W / 2 - 160, 90, 320, 58 + f.board.length * 30);
      tag(W / 2, 114, "RANGLISTE", yellow);
      f.board.forEach((p, i) =>
        tag(
          W / 2,
          150 + i * 30,
          p.name +
            "     " +
            p.kills +
            "  /  Serie " +
            p.streak +
            " · $" +
            p.bonus,
        ),
      );
    }
  }
  const yellowFlash = "#ffb935",
    whiteColor = "#fff";
  function dispose(root: T.Object3D) {
    root.traverse((m) => {
      if (m instanceof T.InstancedMesh) m.dispose();
      if (m instanceof T.Mesh) {
        m.geometry.dispose();
        m.material.map?.dispose();
        m.material.dispose();
      }
    });
  }
  raf = requestAnimationFrame(draw);
  return () => {
    cancelAnimationFrame(raf);
    controller.abort();
    offShout?.();
    off?.();
    room?.onLeave.remove(left);
    dispose(world);
    sun.shadow.dispose();
    display.dispose();
    host.replaceChildren();
  };
}

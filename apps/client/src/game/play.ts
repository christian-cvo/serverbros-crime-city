import { feedback } from "./feedback";
import { barrel } from "./block";
import * as T from "three";
import { Client, type Room } from "colyseus.js";
import {
  Arena,
  rest,
  step,
  clearPath,
  dist,
  guns,
  solids,
  type Keys,
  type Frame,
} from "@serverbros/shared";
import { street, avatar } from "./block";
export async function start(host: HTMLElement, training: boolean) {
  const room = training
    ? undefined
    : await new Client(location.origin.replace(/^http/, "ws")).joinOrCreate(
        "game",
        {},
      );
  return mount(host, room);
}
export function mount(host: HTMLElement, room?: Room) {
  const renderer = new T.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(1.6, devicePixelRatio));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const canvas = renderer.domElement,
    overlay = document.createElement("canvas");
  host.replaceChildren(canvas, overlay);
  for (const el of [canvas, overlay])
    el.style.cssText =
      "position:fixed;inset:0;width:100%;height:100%;z-index:100;cursor:crosshair;touch-action:none";
  overlay.style.pointerEvents = "none";
  const ctx = overlay.getContext("2d")!;
  const world = new T.Scene(),
    camera = new T.OrthographicCamera(-9, 9, 5, -5, 0.1, 95);
  world.background = new T.Color(0xffdfb8);
  const blocks = street(world);
  const sun = new T.DirectionalLight(0xffdfa7, 3.35);
  sun.position.set(-11, 10, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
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
  world.add(new T.HemisphereLight(0xfffaff, 0xc0aac9, 1.66), sun);
  let W = 0,
    H = 0,
    mx = innerWidth * 0.7,
    my = innerHeight * 0.61,
    rot = false,
    tap = false,
    fire = false,
    yaw = 0.49,
    pitch = 0.68,
    zoom = 19,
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
    yaw = 0.49;
    pitch = 0.68;
    zoom = 19;
    rot = false;
  }
  function stop() {
    key.clear();
    tap = fire = rot = aim = false;
  }
  window.addEventListener("blur", stop, { signal });
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.code === "Tab" || e.code === "Space") e.preventDefault();
      key.add(e.code);
      if (e.repeat) return;
      if (e.code === "KeyC") {
        lock = !lock;
        rot = false;
      }
      if (e.code === "Home") reset();
      if (e.code === "KeyH") help = !help;
      if (e.code === "Escape") {
        if (location.protocol === "file:") location.reload();
        else location.assign("/");
      }
      if (/^Digit[1-4]$/.test(e.code)) slot = Number(e.code[5]) - 1;
      if (e.code === "KeyF") slot = 3;
    },
    { signal },
  );
  window.addEventListener("keyup", (e) => key.delete(e.code), { signal });
  canvas.oncontextmenu = (e) => e.preventDefault();
  canvas.onwheel = (e) => {
    e.preventDefault();
    if (!lock) zoom = T.MathUtils.clamp(zoom + e.deltaY * 0.012, 13, 23);
  };
  canvas.onpointerdown = (e) => {
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    started = true;
    mx = e.clientX;
    my = e.clientY;
    if (e.button === 0) tap = fire = true;
    if (e.button === 2) aim = true;
    if (e.button === 1 && !lock) {
      const now = performance.now();
      if (now - lastMid < 360) reset();
      else rot = true;
      lastMid = now;
    }
  };
  canvas.onpointermove = (e) => {
    if (rot) {
      yaw -= (e.clientX - mx) * 0.009;
      pitch = T.MathUtils.clamp(pitch + (e.clientY - my) * 0.006, 0.44, 1.36);
    }
    mx = e.clientX;
    my = e.clientY;
  };
  canvas.onpointerup = (e) => {
    if (e.button === 0) fire = false;
    if (e.button === 1) rot = false;
    if (e.button === 2) aim = false;
  };
  canvas.onpointercancel = stop;
  const id = room?.sessionId ?? "local",
    sim = new Arena(),
    pending: Keys[] = [];
  let frame: Frame | undefined;
  const actors = new Map<string, ReturnType<typeof avatar>>();
  const effects = feedback(signal),
    props = sim.barrels.map((o) => {
      const mesh = barrel();
      mesh.position.set(o.x, 0, o.z);
      world.add(mesh);
      return mesh;
    });
  let age = 0;
  function receive(f: Frame) {
    const p = f.players.find((a) => a.id === id);
    if (!p) return;
    frame = f;
    age = 0;
    while (pending.length && pending[0].seq <= p.ack) pending.shift();
    if (!p.dead) for (const k of pending) step(p, k);
  }
  const off = room?.onMessage<Frame>("frame", receive);
  const left = () => {
    disconnected = true;
    stop();
  };
  room?.onLeave(left);
  if (!room) {
    sim.join(id, "Chris");
    sim.join("bot", "Dega · Bot");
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
    if (x || z) started = true;
    const input = {
      x: x * c + z * s,
      z: z * c - x * s,
      angle: Math.atan2(target.z - me.z, target.x - me.x),
      seq: ++seq,
      run: key.has("ShiftLeft") || key.has("ShiftRight"),
      roll: key.has("Space"),
      reload: key.has("KeyR"),
      slot,
      fire: (tap || fire) && !rot,
    };
    const len = Math.max(1, Math.hypot(input.x, input.z));
    tap = false;
    input.x /= len;
    input.z /= len;
    if (room) {
      if (disconnected) return;
      room.send("keys", input);
      if (pending.length < 9 && !me.dead) {
        pending.push(input);
        step(me, input);
      }
      return;
    }
    if (!started) return;
    const bot = sim.people.get("bot")!,
      t = sim.time,
      vis = clearPath(bot, me),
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
  function tag(x: number, y: number, text: string, color = "white", size = 15) {
    ctx.fillStyle = color;
    ctx.font = `900 ${size}px system-ui`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#131326";
    ctx.strokeText(text, x, y);
    ctx.fillText(text, x, y);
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
  let clock = performance.now(),
    acc = 0,
    raf = 0;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function draw(now: number) {
    raf = requestAnimationFrame(draw);
    const dt = Math.min(0.12, (now - clock) / 1000);
    clock = now;
    if (room) age += dt;
    acc = Math.min(0.13, acc + dt);
    if (W !== innerWidth || H !== innerHeight) {
      W = overlay.width = innerWidth;
      H = overlay.height = innerHeight;
      renderer.setSize(W, H, false);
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
    const w =
        Math.min(24, Math.max(zoom, ((zoom * W) / H) * 0.54)) *
        (aim && !lock ? 0.87 : 1),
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
      lead = still || rot ? 0 : aim ? 1.5 : 0.65;
    const dest = new T.Vector3(
      player.x + lead * ((mx / W - 0.5) * c + (my / H - 0.5) * s),
      0.7,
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
    camera.updateMatrixWorld();
    ray.setFromCamera(
      new T.Vector2((mx / W) * 2 - 1, 1 - (my / H) * 2),
      camera,
    );
    ray.ray.intersectPlane(plane, target);
    while (acc >= 1 / 30) {
      tick();
      acc -= 1 / 30;
    }
    const f = frame,
      me = f.players.find((a) => a.id === id)!;
    for (const a of actors.values()) a.g.visible = false;
    for (const a of f.players) {
      let rig = actors.get(a.id);
      if (!rig) {
        rig = avatar(a.id === id);
        world.add(rig.g);
        actors.set(a.id, rig);
        rig.g.position.set(a.x, 0, a.z);
      }
      const { g, feet, gun, fish } = rig;
      g.visible = !a.dead;
      if (a.dead) continue;
      const moving = Math.hypot(a.vx, a.vz) > 0.05;
      rig.hips.rotation.y = moving ? a.angle - Math.atan2(a.vz, a.vx) : 0;
      rig.stride += dt * 18 * Math.hypot(a.vx, a.vz);
      g.position.lerp(
        new T.Vector3(a.x, 0, a.z),
        dist(g.position, a) > 2
          ? 1
          : 1 - Math.exp(-dt * (a.id === id ? 32 : 17)),
      );
      g.rotation.y = -a.angle;
      g.rotation.z = a.roll > 46 && !still ? ((54 - a.roll) * Math.PI) / 4 : 0;
      feet.forEach(
        (v, j) =>
          (v.rotation.z = moving
            ? Math.sin(rig.stride) * (j ? 1 : -1) * 0.66
            : 0),
      );
      const recoil = still ? 0 : Math.max(0, 1 - (guns[a.slot][2] - a.cd) / 3);
      gun.position.x = -0.14 * recoil;
      gun.rotation.z = a.reload ? -0.52 : recoil * 0.12;
      g.position.y =
        (Math.abs(a.z) > 3.4 ? 0.1 : 0) +
        (moving && !still ? 0.055 * Math.abs(Math.sin(rig.stride)) : 0);
      gun.visible = a.slot !== 3;
      gun.scale.x = [0.76, 1, 1.18, 1][a.slot];
      fish.visible = !gun.visible;
      fish.rotation.y = a.cd > 9 ? 0.75 : 0;
      const [tx, ty] = xy(g.position.x, g.position.z, 2.52);
      tag(tx, ty, a.name + (a.shield ? " ◇" : ""), a.hit ? "#ffcd42" : "white");
      panel(tx - 38, ty + 10, 76, 8);
      ctx.fillStyle = a.id === id ? "#4aeafa" : "#ff4754";
      ctx.fillRect(tx - 35, ty + 12, a.hp * 0.7, 4);
    }
    for (const [k, v] of actors)
      if (!v.g.visible && k !== id) {
        world.remove(v.g);
        dispose(v.g);
        actors.delete(k);
      }
    blocks.forEach((block, i) => {
      const b = solids[i];
      const hidden = f.players.some((p) => {
        const t = (b.x - p.x) * s + (b.z - p.z) * c;
        return (
          t > 0 &&
          t * Math.tan(pitch) <
            (b.kind === "house" ? 6 : b.kind === "tree" ? 3.5 : 1.55) &&
          Math.abs((b.x - p.x) * c - (b.z - p.z) * s) <
            (b.w * Math.abs(c) + b.d * Math.abs(s)) * 0.5 + 0.52
        );
      });
      block.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.material.transparent = hidden;
          o.material.opacity = hidden ? 0.18 : 1;
          o.material.depthWrite = !hidden;
        }
      });
    });
    f.barrels.forEach((o, j) => {
      props[j].visible = o.hp > 0;
      props[j].rotation.z = o.hp < 50 ? 0.14 : 0;
      if (o.reset > 378) {
        const [x, y] = xy(o.x, o.z, 0.7);
        ctx.save();
        ctx.globalAlpha = (o.reset - 378) / 12;
        ctx.fillStyle = "#ff8423";
        ctx.beginPath();
        ctx.arc(x, y, 18 + (390 - o.reset) * 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    });
    renderer.render(world, camera);
    effects(ctx, f, xy, id, dt, still);
    for (const t of f.shots) {
      const [x, y] = xy(t.x, t.z, 1.16),
        [u, v] = xy(t.end.x, t.end.z, 1.16);
      ctx.save();
      ctx.shadowBlur = 10;
      ctx.shadowColor = "#ff8400";
      ctx.strokeStyle = "#fff4a8";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + (u - x) * 0.16, y + (v - y) * 0.16);
      ctx.lineTo(u, v);
      ctx.stroke();
      ctx.restore();
      if (t.slot !== 3) {
        ctx.fillStyle = "#fff5ae";
        ctx.beginPath();
        const factor = Math.min(0.94, 1 / Math.max(0.01, dist(t, t.end)));
        ctx.arc(
          x + (u - x) * factor,
          y + (v - y) * factor,
          still ? 3 : 2 + t.life,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
      if (t.hit && t.owner === id)
        tag(u, v - 20, "−" + t.damage, "#ffbd2b", 19);
    }
    const cyan = "#50e2fb",
      yellow = "#ffd159";
    panel(16, 16, 207, 43);
    tag(
      119,
      38,
      room
        ? "BURGER BROS  /  " + f.board.length + " ONLINE"
        : "BURGER BROS  /  BOT",
      cyan,
      14,
    );
    panel(W - 205, 16, 189, 43);
    tag(
      W - 111,
      38,
      `★ ${Math.floor(me.streak / 3)}    ${me.kills} ${me.kills === 1 ? "KILL" : "KILLS"}`,
      yellow,
    );
    panel(16, H - 67, 174, 49);
    tag(62, H - 42, "♥ " + me.hp);
    ctx.fillStyle = cyan;
    ctx.fillRect(100, H - 46, me.hp * 0.73, 9);
    panel(W - 211, H - 67, 195, 49);
    tag(
      W - 114,
      H - 42,
      guns[me.slot][0] +
        "    " +
        (me.reload
          ? "LÄDT …"
          : me.slot === 3
            ? "∞"
            : me.mag[me.slot] + " / " + guns[me.slot][1]),
      yellow,
      17,
    );
    if (f.feed) tag(W / 2, 36, f.feed);
    if (me.dead)
      tag(W / 2, H / 2, "Erwischt!  " + Math.ceil(me.dead / 30), yellow, 31);
    if (lock) tag(W / 2, 65, "Kamera fixiert · C");
    if (age > 2) tag(W / 2, 95, "Verbindung stockt");
    if (!started || help) {
      panel(W / 2 - 278, H - 139, 556, 63);
      tag(
        W / 2,
        H - 118,
        "WASD laufen · Shift Sprint · Leertaste Rolle · 1–4 Waffen · R laden",
        whiteColor,
        13,
      );
      tag(
        W / 2,
        H - 95,
        "Mausrad ziehen: Kamera · Scrollen: Zoom · C sperren · M Ton · H Hilfe",
        cyan,
        13,
      );
    } else
      tag(
        W / 2,
        H - 32,
        "H  Hilfe    ·    Tab  Rangliste    ·    Esc  Menü",
        "#ffedcf",
        12,
      );
    if (key.has("Tab")) {
      panel(W / 2 - 160, 90, 320, 58 + f.board.length * 30);
      tag(W / 2, 114, "RANGLISTE", yellow);
      f.board.forEach((p, i) =>
        tag(
          W / 2,
          150 + i * 30,
          p.name + "     " + p.kills + "  /  Serie " + p.streak,
        ),
      );
    }
  }
  const whiteColor = "#fff";
  function dispose(root: T.Object3D) {
    root.traverse((m) => {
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
    off?.();
    room?.onLeave.remove(left);
    dispose(world);
    sun.shadow.dispose();
    renderer.dispose();
    host.replaceChildren();
  };
}

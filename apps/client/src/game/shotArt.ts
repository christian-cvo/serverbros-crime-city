import {
  guns,
  spread,
  swayWidth,
  type Actor,
  type Impact,
} from "@serverbros/shared";
type Pen = CanvasRenderingContext2D;
const ink = "#101422",
  brass = "#ffbf4a",
  teal = "#62f8ee",
  pearl = "#fff9e2";
function dot(c: Pen, x: number, y: number, r: number, tone: string) {
  c.fillStyle = tone;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}
function halo(c: Pen, x: number, y: number, r: number, tone: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, tone + "ce");
  g.addColorStop(0.4, tone + "53");
  g.addColorStop(1, tone + "00");
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}
export function flash(
  c: Pen,
  x: number,
  y: number,
  angle: number,
  scale: number,
  slot: number,
  age: number,
  still: boolean,
) {
  const a = 1 - age / (slot === 2 ? 0.089 : 0.073);
  if (a <= 0 || slot === 3) return;
  if (still) {
    dot(c, x, y, 3, pearl);
    return;
  }
  const r =
    (slot === 2 ? 1.34 : slot === 1 ? 0.79 : 1) * scale * (0.48 + 0.52 * a);
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(r, r);
  c.globalAlpha = a;
  c.globalCompositeOperation = "lighter";
  halo(c, 8, 0, 38, "#ff7b12");
  for (const [size, col] of [
    [1, "#ff8b23"],
    [0.56, "#fff6bb"],
  ] as const) {
    c.scale(size, size);
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(-2, 0);
    for (const [u, v] of [
      [2, -5],
      [6, -4],
      [15, -14],
      [12, -5],
      [33, -8],
      [20, -2],
      [45, 0],
      [17, 3],
      [24, 9],
      [9, 5],
      [11, 12],
      [2, 4],
    ])
      c.lineTo(u, v);
    c.closePath();
    c.fill();
  }
  c.restore();
}
export function tracer(
  c: Pen,
  x: number,
  y: number,
  u: number,
  v: number,
  slot: number,
  age: number,
  still: boolean,
) {
  const life = slot === 2 ? 0.135 : 0.114;
  if (age >= life || slot === 3) return;
  const t = age / life,
    dx = u - x,
    dy = v - y,
    len = Math.hypot(dx, dy);
  if (len < 2) return;
  c.save();
  c.globalAlpha = (1 - t) * (slot === 2 ? 0.81 : 1);
  c.translate(x, y);
  c.rotate(Math.atan2(dy, dx));
  const start = still ? 0 : Math.pow(t, 1.3) * len;
  const gradient = c.createLinearGradient(start, 0, len, 0);
  gradient.addColorStop(0, "#ffac4922");
  gradient.addColorStop(0.33, "#ffb33fcc");
  gradient.addColorStop(0.87, "#fff2b3");
  gradient.addColorStop(1, "#ffffff");
  c.strokeStyle = gradient;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(start, 0);
  c.lineTo(len, 0);
  c.globalCompositeOperation = "lighter";
  c.save();
  c.globalAlpha *= 0.25;
  c.lineWidth = slot === 2 ? 3 : 5;
  c.stroke();
  c.restore();
  c.lineWidth = slot === 2 ? 1.22 : 1.9;
  c.stroke();
  c.restore();
}
export function splash(
  c: Pen,
  x: number,
  y: number,
  material: Impact,
  age: number,
  still: boolean,
) {
  if (age > 0.119 || material === "miss") return;
  const shield = material === "shield",
    stone = material === "wall" || material === "wood";
  c.save();
  c.globalAlpha = 1 - age / 0.12;
  if (shield) {
    c.strokeStyle = teal;
    c.lineWidth = 2.2;
    c.beginPath();
    c.arc(x, y, still ? 13 : 9 + age * 102, 0, Math.PI * 2);
    c.stroke();
  }
  if (!still)
    halo(
      c,
      x,
      y,
      stone ? 10 : 17,
      shield || material === "glass" || material === "water"
        ? "#65f6ff"
        : material === "player"
          ? "#ff6331"
          : "#ffb039",
    );
  dot(c, x, y, stone ? 2 : 3.3, pearl);
  c.restore();
}
export function reticle(
  c: Pen,
  p: Actor,
  x: number,
  y: number,
  scale: number,
  distance: number,
  aim: boolean,
  kickAge: number,
  markerAge: number,
  marker: string,
  still: boolean,
  phase: number,
) {
  const fish = p.slot === 3,
    shotgun = p.slot === 2;
  const recoil = still
    ? 0
    : Math.max(0, 1 - kickAge / 0.18) * (shotgun ? 8 : 4);
  // Reduced motion: show the possible arc without moving the reticle.
  const cone = spread(p.slot, p.bloom, aim) + (still ? swayWidth(p) : 0);
  const radius =
    (aim ? 4.5 : 6.5) + recoil + Math.min(16, cone * distance * scale * 0.3);
  const ring = p.reload ? "#ffcd5b" : aim ? teal : pearl;
  c.save();
  c.translate(x, y);
  c.lineCap = "round";
  function outline(tone: string, width = 2) {
    c.strokeStyle = ink;
    c.lineWidth = width + 2.25;
    c.stroke();
    c.strokeStyle = tone;
    c.lineWidth = width;
    c.stroke();
  }
  c.beginPath();
  for (let j = 0; j < 4; j++) {
    if (shotgun) c.arc(0, 0, radius, -0.39, 0.39);
    else if (fish) {
      c.moveTo(6, -3);
      c.lineTo(9, 0);
      c.lineTo(6, 3);
    } else {
      c.moveTo(radius, 0);
      c.lineTo(radius + (aim ? 5 : 7), 0);
    }
    c.rotate(Math.PI / 2);
    if (shotgun) c.moveTo(radius * Math.cos(-0.39), radius * Math.sin(-0.39));
  }
  outline(ring);
  dot(c, 0, 0, 2.7, ink);
  dot(c, 0, 0, 1.55, pearl);
  if (p.reload) {
    c.beginPath();
    c.arc(
      0,
      0,
      radius + 11,
      -Math.PI / 2,
      -Math.PI / 2 +
        Math.PI * 2 * Math.min(1, 1 - (p.reload - phase) / p.loading),
    );
    outline(brass);
  }
  if (markerAge < 0.245) {
    const k = still ? 0 : Math.exp(-markerAge * 17) * 5;
    c.globalAlpha = Math.min(1, (0.245 - markerAge) * 11);
    c.rotate(Math.PI / 4);
    c.beginPath();
    for (let j = 0; j < 4; j++) {
      c.moveTo(5 + k, 0);
      c.lineTo(13 + k + (marker === "down" ? 4 : 0), 0);
      c.rotate(Math.PI / 2);
    }
    outline(
      marker === "down"
        ? "#ff534d"
        : marker === "precise"
          ? brass
          : marker === "shield"
            ? teal
            : "#ffffff",
      marker === "down" ? 3 : 2.4,
    );
  }
  c.restore();
}
// Close-up silhouettes use the same material accents as their world models.
export function weaponStrip(c: Pen, p: Actor) {
  const slot = p.slot,
    ammo = p.mag[slot],
    cap = guns[slot].size;
  const tone = [brass, teal, "#ff7652", teal][slot];
  const x = c.canvas.width - 211,
    y = c.canvas.height - 84;
  c.save();
  c.translate(x, y);
  c.fillStyle = "#10172bf3";
  c.beginPath();
  c.roundRect(0, 0, 195, 68, 10);
  c.fill();
  function part(
    left: number,
    top: number,
    w: number,
    h: number,
    color = pearl,
  ) {
    c.fillStyle = color;
    c.fillRect(left, top, w, h);
  }
  const slate = "#93a6bc";
  c.save();
  c.translate(37, 23);
  if (slot === 3) {
    c.fillStyle = tone;
    c.beginPath();
    c.ellipse(4, 0, 18, 8, 0, 0, 7);
    c.fill();
    c.beginPath();
    c.moveTo(-11, 0);
    c.lineTo(-24, -8);
    c.lineTo(-24, 8);
    c.fill();
    dot(c, 14, -2, 2, ink);
  } else {
    c.translate(slot === 0 ? -5 : -9, 0);
    part(-6, -4, slot === 0 ? 28 : 21, 8);
    part(-4, 3, 7, 10, slate);
    part(-6, -7, slot === 0 ? 26 : 20, 4, tone);
    if (slot === 0) {
      part(20, -4, 5, 4, slate);
      part(15, -9, 3, 2);
    } else {
      part(-17, -3, 12, 4, slate);
      part(-18, -5, 4, 10, slate);
      part(15, -4, slot === 2 ? 23 : 14, 4, slate);
    }
    if (slot === 1) {
      part(1, -11, 6, 5);
      part(26, -5, 5, 7, tone);
      part(8, 3, 5, 12);
      part(8, 12, 5, 3, tone);
    }
    if (slot === 2) {
      part(15, 1, 16, 2, slate);
      part(17, 0, 9, 5, tone);
      part(35, -5, 4, 6);
    }
  }
  c.restore();
  if (slot !== 3) {
    const w = 168 / cap;
    for (let i = 0; i < cap; i++)
      part(
        14 + i * w,
        50,
        w - (slot === 1 ? 1.65 : 2.7),
        6,
        i >= ammo ? "#3a475f" : ammo <= Math.ceil(cap * 0.2) ? "#ff604d" : tone,
      );
  } else part(14, 50, 168, 4, tone);
  c.fillStyle = tone;
  c.textAlign = "left";
  c.textBaseline = "middle";
  c.font = "800 14px system-ui";
  c.fillText(
    guns[slot].name + "  " + (slot === 3 ? "∞" : ammo + " / " + cap),
    slot === 2 ? 78 : 65,
    25,
    slot === 2 ? 104 : 117,
  );
  c.restore();
}

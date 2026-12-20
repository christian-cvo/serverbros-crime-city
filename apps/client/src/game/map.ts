import {
  solids,
  halfWidth,
  halfDepth,
  avenue,
  avenues,
  crossStreet,
  crossStreets,
  lots,
  outerZ,
  sideX,
  pavementWidth,
  parking,
  bayLength,
  bayWidth,
  fixtures,
  isBroken,
  empty,
  district,
  districts,
  type Actor,
  type Frame,
} from "@serverbros/shared";
export function radar(
  c: CanvasRenderingContext2D,
  f: Frame,
  me: Actor,
  yaw: number,
) {
  const size = Math.min(176, c.canvas.width * 0.2),
    k = size / (Math.max(halfWidth, halfDepth) * 2 + 3);
  c.save();
  c.translate(c.canvas.width - size / 2 - 18, 85 + size * 0.5);
  c.fillStyle = "#11192bef";
  c.beginPath();
  c.roundRect(-size * 0.5, -size * 0.52, size, size * 1.04 + 23, 9);
  c.fill();
  c.textAlign = "center";
  c.font = "bold 13px system-ui";
  c.fillStyle = "#fff4c6";
  c.fillText(district(me.x, me.z) + "   ·   B", 0, size * 0.52 + 9);
  c.scale(k, k);
  c.fillStyle = "#38455b";
  for (const z of avenues)
    c.fillRect(-halfWidth, z - avenue / 2, 2 * halfWidth, avenue);
  for (const x of crossStreets)
    c.fillRect(x - crossStreet / 2, -halfDepth, crossStreet, 2 * halfDepth);
  c.fillStyle = "#35685b";
  c.fillRect(-14, -outerZ - 6.5, 28, 13);
  for (const a of solids) {
    if (isBroken(f, a.slot)) continue;
    c.fillStyle = a.kind === "tree" ? "#72db67" : "#8b9bb9";
    c.fillRect(a.x - a.w / 2, a.z - a.d / 2, a.w, a.d);
  }
  for (const a of f.cars)
    if (a.hp && !a.driver && !a.rider) {
      c.fillStyle = "#ffc248";
      c.save();
      c.translate(a.x, a.z);
      c.rotate(a.yaw);
      c.fillRect(-1.925, -0.875, 3.85, 1.75);
      c.restore();
    }
  for (const a of f.players)
    if (!a.dead && a !== me) {
      c.fillStyle = "#ff594a";
      c.beginPath();
      c.arc(a.x, a.z, 1.92, 0, 7);
      c.fill();
    }
  c.translate(me.x, me.z);
  c.rotate(-yaw);
  c.scale(1.47, 1.47);
  c.fillStyle = "#53f6ff";
  c.beginPath();
  c.moveTo(0, -4);
  c.lineTo(2.6, 2);
  c.lineTo(0, 1);
  c.lineTo(-2.6, 2);
  c.fill();
  c.restore();
}
export function cityPlan(c: CanvasRenderingContext2D, f: Frame, me: Actor) {
  const { width: w, height: h } = c.canvas,
    scale = Math.min((h - 24) / 730, (w - 32) / 904, 1.35);
  c.save();
  c.fillStyle = "#071122aa";
  c.fillRect(0, 0, w, h);
  c.translate(w / 2, h / 2);
  c.scale(scale, scale);
  const cream = "#fff1d2",
    ice = "#62eff4",
    amber = "#ffbf4a",
    muted = "#a3b6c4";
  const rect = (
    x: number,
    y: number,
    width: number,
    height: number,
    color: string,
    r = 0,
  ) => {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x - width / 2, y - height / 2, width, height, r);
    c.fill();
  };
  const text = (
    x: number,
    y: number,
    str: string,
    col: string,
    size: number,
  ) => {
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = `800 ${size}px system-ui`;
    c.fillStyle = col;
    c.fillText(str, x, y);
  };
  rect(0, 0, 904, 730, "#101c30", 18);
  rect(0, 0, 902, 728, "#486478", 18);
  rect(0, 0, 898, 724, "#101c30", 16);
  text(-314, -324, "CRIME CITY    /    03", cream, 21);
  text(0, -324, district(me.x, me.z).toUpperCase(), ice, 19);
  text(342, -324, "B   ·   SCHLIESSEN", muted, 15);
  c.save();
  c.translate(0, -9);
  const sx = 412 / halfWidth,
    sz = 275 / halfDepth;
  c.scale(sx, sz);
  rect(0, 0, 2 * halfWidth, 2 * halfDepth, "#384f60", 1);
  for (const { x, z, w, d } of lots) {
    const col =
      !x && z === -outerZ
        ? "#287452"
        : x === sideX && z === -outerZ
          ? "#976c44"
          : x === sideX && z === outerZ
            ? "#46496a"
            : "#1c2a3c";
    rect(x, z, w, d, "#27364a", 0.74);
    rect(x, z, w - pavementWidth * 2, d - pavementWidth * 2, col, 0.48);
  }
  for (const b of parking)
    rect(
      b.x,
      b.z,
      b.vertical ? bayWidth : bayLength,
      b.vertical ? bayLength : bayWidth,
      "#354963",
      0.28,
    );
  for (const z of avenues)
    for (let n = -halfWidth + 1; n < halfWidth; n += 2.4)
      rect(n, z, 1.18, 0.19, "#93a2a3");
  for (const x of crossStreets)
    for (let n = -halfDepth + 1; n < halfDepth; n += 2.4)
      rect(x, n, 0.19, 1.18, "#93a2a3");
  for (const b of solids) {
    if (isBroken(f, b.slot)) continue;
    const color =
      b.kind === "tree"
        ? "#78dc62"
        : b.kind === "house"
          ? ["#fc4940", "#9464ff", "#00b283", "#2b92e8", "#e94a88", "#ff9564"][
              b.i
            ]
          : b.kind === "villa"
            ? "#65c5d6"
            : b.kind === "wall"
              ? "#c9dae2"
              : b.kind === "container"
                ? "#ed7444"
                : b.kind === "car"
                  ? "#5c91bd"
                  : "#788397";
    rect(b.x + 0.26, b.z + 0.31, b.w, b.d, "#09162a", 0.11);
    rect(b.x, b.z, b.w, b.d, color, Math.min(0.24, b.d / 3, b.w / 3));
  }
  for (const b of fixtures) {
    const { x, z, kind, slot } = b;
    if (kind === "atm") {
      if (f.damage[slot]?.used) continue;
      rect(x, z, 1.58, 1.87, isBroken(f, slot) ? "#a4ff87" : "#51d9c0", 0.36);
      text(x, z, "$", "#132538", 1.38);
    } else if (!isBroken(f, slot) && !empty(f, slot)) {
      if (kind === "ammo") {
        rect(x, z, 1.6, 1.75, "#f3924b", 0.22);
        for (const q of [-1, 0, 1])
          rect(x + q * 0.37, z, 0.196, 1.02, "#432328");
      }
      if (kind === "fruit" || kind === "soda") {
        rect(x, z, 1.45, 1.64, "#47ce94", 0.32);
        rect(x, z, 0.98, 0.28, "#fff");
        rect(x, z, 0.24, 1.07, "#fff");
      }
    }
  }
  for (const p of f.cars)
    if (p.hp && !p.driver && !p.rider) {
      c.save();
      c.translate(p.x, p.z);
      c.rotate(p.yaw);
      rect(0, 0, 3.85, 1.75, amber, 0.44);
      rect(0, 0, 1.3, 1.44, "#55412c", 0.16);
      c.restore();
    }
  for (const o of f.objects) {
    if (o.kind === "burger" && !o.timer) {
      rect(o.x, o.z, 1.45, 1.64, "#47ce94", 0.32);
      rect(o.x, o.z, 0.98, 0.28, "#fff");
      rect(o.x, o.z, 0.24, 1.07, "#fff");
    }
    if (o.kind === "pad") {
      rect(o.x, o.z, 1.62, 1.9, "#b484ff", 0.55);
      text(o.x, o.z, "↑", "#131830", 1.45);
    }
  }
  c.restore();
  for (const [i, t] of districts.entries()) {
    const x = [-sideX, 0, sideX][i % 3] * sx,
      z = [-outerZ + 9, 0, outerZ - 9][Math.floor(i / 3)] * sz - 9;
    const current = t === district(me.x, me.z);
    rect(x, z, 139, 25, current ? ice : "#101c30ef", 6);
    text(x, z, t.toUpperCase(), current ? "#101c30" : cream, 13);
  }
  for (const p of f.players) {
    if (p.dead || p.id === me.id) continue;
    rect(p.x * sx, p.z * sz - 9, 11, 11, "#ff6154", 6);
  }
  c.save();
  c.translate(me.x * sx, me.z * sz - 9);
  c.rotate(Math.atan2(sz * Math.sin(me.angle), sx * Math.cos(me.angle)));
  c.fillStyle = ice;
  c.strokeStyle = "#03162c";
  c.lineWidth = 2.2;
  c.beginPath();
  c.moveTo(14, 0);
  c.lineTo(-8, -9);
  c.lineTo(-5, 0);
  c.lineTo(-8, 9);
  c.closePath();
  c.fill();
  c.stroke();
  c.restore();
  for (const [i, [col, label]] of [
    [ice, "Du"],
    ["#ff6154", "Gegner"],
    [amber, "Freies Auto"],
    ["#47ce94", "Heilung"],
    ["#b484ff", "Sprungbrett"],
    ["#f3924b", "Munition"],
    ["#51d9c0", "Automat $"],
  ].entries()) {
    rect(-413 + i * 120, 313, 12, 12, col, 4);
    text(-355 + i * 120, 313, label, cream, 13);
  }
  c.restore();
}

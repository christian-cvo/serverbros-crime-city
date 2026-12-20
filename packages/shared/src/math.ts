// Vector2 Math Utilities - Shared between client and server

export interface Vec2 {
  x: number;
  y: number;
}

export interface Vec2Like {
  x: number;
  y: number;
}

export function vec2(x: number, y: number): Vec2 {
  return { x, y };
}

export function clone(v: Vec2Like): Vec2 {
  return { x: v.x, y: v.y };
}

export function copy(out: Vec2, v: Vec2Like): Vec2 {
  out.x = v.x;
  out.y = v.y;
  return out;
}

export function set(out: Vec2, x: number, y: number): Vec2 {
  out.x = x;
  out.y = y;
  return out;
}

export function add(out: Vec2, a: Vec2Like, b: Vec2Like): Vec2 {
  out.x = a.x + b.x;
  out.y = a.y + b.y;
  return out;
}

export function sub(out: Vec2, a: Vec2Like, b: Vec2Like): Vec2 {
  out.x = a.x - b.x;
  out.y = a.y - b.y;
  return out;
}

export function scale(out: Vec2, v: Vec2Like, s: number): Vec2 {
  out.x = v.x * s;
  out.y = v.y * s;
  return out;
}

export function scaleAndAdd(
  out: Vec2,
  a: Vec2Like,
  b: Vec2Like,
  s: number,
): Vec2 {
  out.x = a.x + b.x * s;
  out.y = a.y + b.y * s;
  return out;
}

export function length(v: Vec2Like): number {
  return Math.hypot(v.x, v.y);
}

export function lengthSq(v: Vec2Like): number {
  return v.x * v.x + v.y * v.y;
}

export function normalize(out: Vec2, v: Vec2Like): Vec2 {
  const len = length(v);
  if (len === 0) {
    out.x = 0;
    out.y = 0;
    return out;
  }
  out.x = v.x / len;
  out.y = v.y / len;
  return out;
}

export function dot(a: Vec2Like, b: Vec2Like): number {
  return a.x * b.x + a.y * b.y;
}

export function cross(a: Vec2Like, b: Vec2Like): number {
  return a.x * b.y - a.y * b.x;
}

export function distance(a: Vec2Like, b: Vec2Like): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function distanceSq(a: Vec2Like, b: Vec2Like): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

export function lerp(out: Vec2, a: Vec2Like, b: Vec2Like, t: number): Vec2 {
  out.x = a.x + (b.x - a.x) * t;
  out.y = a.y + (b.y - a.y) * t;
  return out;
}

export function angle(v: Vec2Like): number {
  return Math.atan2(v.y, v.x);
}

export function angleBetween(a: Vec2Like, b: Vec2Like): number {
  return Math.atan2(cross(a, b), dot(a, b));
}

export function rotate(out: Vec2, v: Vec2Like, rad: number): Vec2 {
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const x = v.x * cos - v.y * sin;
  const y = v.x * sin + v.y * cos;
  out.x = x;
  out.y = y;
  return out;
}

export function rotateAround(
  out: Vec2,
  v: Vec2Like,
  center: Vec2Like,
  rad: number,
): Vec2 {
  const dx = v.x - center.x;
  const dy = v.y - center.y;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  out.x = center.x + dx * cos - dy * sin;
  out.y = center.y + dx * sin + dy * cos;
  return out;
}

export function clamp(v: Vec2Like, min: number, max: number): Vec2 {
  return {
    x: Math.max(min, Math.max(min, Math.min(max, v.x))),
    y: Math.max(min, Math.max(min, Math.min(max, v.y))),
  };
}

export function clampLength(v: Vec2Like, max: number): Vec2 {
  const len = length(v);
  if (len <= max || len === 0) return clone(v);
  return scale(vec2(0, 0), normalize(vec2(0, 0), v), max);
}

export function floor(v: Vec2Like): Vec2 {
  return { x: Math.floor(v.x), y: Math.floor(v.y) };
}

export function ceil(v: Vec2Like): Vec2 {
  return { x: Math.ceil(v.x), y: Math.ceil(v.y) };
}

export function round(v: Vec2Like): Vec2 {
  return { x: Math.round(v.x), y: Math.round(v.y) };
}

export function min(a: Vec2Like, b: Vec2Like): Vec2 {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y) };
}

export function max(a: Vec2Like, b: Vec2Like): Vec2 {
  return { x: Math.max(a.x, b.x), y: Math.max(a.y, b.y) };
}

export function equals(a: Vec2Like, b: Vec2Like, epsilon = 0.0001): boolean {
  return Math.abs(a.x - b.x) < epsilon && Math.abs(a.y - b.y) < epsilon;
}

export function isZero(v: Vec2Like, epsilon = 0.0001): boolean {
  return Math.abs(v.x) < epsilon && Math.abs(v.y) < epsilon;
}

export function toString(v: Vec2Like): string {
  return `(${v.x.toFixed(2)}, ${v.y.toFixed(2)})`;
}

// AABB (Axis-Aligned Bounding Box)
export interface AABB {
  min: Vec2;
  max: Vec2;
}

export function aabbFromCenterSize(center: Vec2Like, halfSize: Vec2Like): AABB {
  return {
    min: { x: center.x - halfSize.x, y: center.y - halfSize.y },
    max: { x: center.x + halfSize.x, y: center.y + halfSize.y },
  };
}

export function aabbIntersects(a: AABB, b: AABB): boolean {
  return (
    a.min.x <= b.max.x &&
    a.max.x >= b.min.x &&
    a.min.y <= b.max.y &&
    a.max.y >= b.min.y
  );
}

export function aabbContains(a: AABB, point: Vec2Like): boolean {
  return (
    point.x >= a.min.x &&
    point.x <= a.max.x &&
    point.y >= a.min.y &&
    point.y <= a.max.y
  );
}

export function aabbExpand(a: AABB, amount: number): AABB {
  return {
    min: { x: a.min.x - amount, y: a.min.y - amount },
    max: { x: a.max.x + amount, y: a.max.y + amount },
  };
}

export function aabbUnion(a: AABB, b: AABB): AABB {
  return {
    min: { x: Math.min(a.min.x, b.min.x), y: Math.min(a.min.y, b.min.y) },
    max: { x: Math.max(a.max.x, b.max.x), y: Math.max(a.max.y, b.max.y) },
  };
}

export function aabbCenter(out: Vec2, a: AABB): Vec2 {
  out.x = (a.min.x + a.max.x) * 0.5;
  out.y = (a.min.y + a.max.y) * 0.5;
  return out;
}

export function aabbSize(out: Vec2, a: AABB): Vec2 {
  out.x = a.max.x - a.min.x;
  out.y = a.max.y - a.min.y;
  return out;
}

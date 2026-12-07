// Isometric city built from the Pogi City asset pack (MIT).
// Assets and the registry are produced by tools/prep_iso_assets.py.

import Phaser from 'phaser';
import registry from './data/iso-registry.json';

export const TILE_W = registry.tileWidth; // 64
export const TILE_H = registry.tileHeight; // 32
const ART_TILE = registry.artTileWidth; // 44 - the width the art was authored for
const GRID = 64; // tiles per side (the repo ships 48, we go denser)
const BLOCK = 16; // road + sidewalk + lot cadence
const ROAD_W = 4; // asphalt width, same 4x4 road segments the repo uses
const MAP_OFFSET_Y = -(GRID * TILE_H) / 2; // centre the map on the spawn point

export type TileKind = 0 | 1 | 2; // grass, asphalt, pavement

export interface IsoCity {
  bounds: Phaser.Geom.Rectangle;
  spawn: { x: number; y: number };
  tiles: TileKind[];
  blocked: Uint8Array;
  grid: number;
}

interface BuildingSprite {
  id: string;
  name: string;
  w: number;
  h: number;
  sprites: Partial<Record<'south' | 'west' | 'east' | 'north', string>>;
}

interface Registry {
  tiles: Record<string, string>;
  buildings: BuildingSprite[];
  props: { id: string; sprite: string }[];
  cars: { id: string; sprites: Partial<Record<'south' | 'west' | 'east' | 'north', string>> }[];
  characters: {
    id: string;
    sheet: string;
    artHeight?: number;
    frameW: number;
    frameH: number;
    cols: number;
    rows: number;
    frames: number;
  }[];
}

export const ISO = registry as unknown as Registry;

/** Registry id -> Phaser texture key. */
export const keyFor = {
  tile: (name: string) => `iso-tile-${name}`,
  building: (id: string, dir: string) => `iso-bld-${id}-${dir}`,
  prop: (id: string) => `iso-prop-${id}`,
  car: (id: string, dir: string) => `iso-car-${id}-${dir}`,
  character: (id: string) => `iso-char-${id}`,
};

export function isoToScreen(gx: number, gy: number): { x: number; y: number } {
  return {
    x: (gx - gy) * (TILE_W / 2),
    y: (gx + gy) * (TILE_H / 2) + MAP_OFFSET_Y,
  };
}

export function depthAt(x: number, y: number): number {
  return y * 1000 + x;
}

/** Textures for the whole pack: three tiles, sliced buildings, props, cars, chars. */
export function preloadIsoCity(scene: Phaser.Scene): void {
  for (const [name, path] of Object.entries(ISO.tiles)) {
    scene.load.image(keyFor.tile(name), path);
  }
  for (const b of ISO.buildings) {
    for (const [dir, path] of Object.entries(b.sprites)) {
      if (path) scene.load.image(keyFor.building(b.id, dir), path);
    }
  }
  for (const p of ISO.props) scene.load.image(keyFor.prop(p.id), p.sprite);
  for (const c of ISO.cars) {
    for (const [dir, path] of Object.entries(c.sprites)) {
      if (path) scene.load.image(keyFor.car(c.id, dir), path);
    }
  }
  for (const c of ISO.characters) {
    scene.load.spritesheet(keyFor.character(c.id), c.sheet, {
      frameWidth: c.frameW,
      frameHeight: c.frameH,
    });
  }
}

const DIRECTIONS = ['south', 'west', 'east', 'north'] as const;

/** Walk animations: one row per direction, `cols` frames each. */
export function createIsoCharacterAnims(scene: Phaser.Scene): void {
  for (const c of ISO.characters) {
    const texture = keyFor.character(c.id);
    DIRECTIONS.forEach((dir, row) => {
      const key = `${c.id}-walk-${dir}`;
      if (scene.anims.exists(key)) return;
      const frames = [];
      for (let col = 0; col < c.frames; col += 1) {
        frames.push({ key: texture, frame: row * c.cols + col });
      }
      scene.anims.create({ key, frames, frameRate: 12, repeat: -1 });
    });
  }
}

export function characterDef(id: string) {
  return ISO.characters.find(c => c.id === id) ?? ISO.characters[0];
}

/** 1x1 props/cars/buildings are authored for 44px tiles; display them at 64px. */
const ART_SCALE = TILE_W / ART_TILE;

function tileKind(gx: number, gy: number): TileKind {
  const rx = gx % BLOCK;
  const ry = gy % BLOCK;
  if (rx < ROAD_W || ry < ROAD_W) return 1; // asphalt
  // one-tile sidewalk ring around every lot
  if (rx === ROAD_W || ry === ROAD_W || rx === BLOCK - 1 || ry === BLOCK - 1) return 2;
  return 0;
}

export function buildIsoCity(scene: Phaser.Scene): IsoCity {
  const rnd = new Phaser.Math.RandomDataGenerator(['serverbro-iso-city-01']);
  const tiles: TileKind[] = new Array(GRID * GRID);
  const blocked = new Uint8Array(GRID * GRID);
  const tileKeys = {
    0: keyFor.tile('grass'),
    1: keyFor.tile('asphalt'),
    2: keyFor.tile('pavement'),
  } as const;

  // ---- ground
  for (let gy = 0; gy < GRID; gy += 1) {
    for (let gx = 0; gx < GRID; gx += 1) {
      const kind = tileKind(gx, gy);
      tiles[gy * GRID + gx] = kind;
      const pos = isoToScreen(gx, gy);
      scene.add.image(pos.x, pos.y, tileKeys[kind]).setOrigin(0.5, 0).setDepth(-10_000_000 + gx + gy);
    }
  }

  // ---- buildings: inner lot is 10x10, split into four 5x5 yards
  const smallBuildings = ISO.buildings.filter(b => b.w <= 4 && b.h <= 4);
  const bigBuildings = ISO.buildings.filter(b => b.w >= 5 && b.w <= 6 && b.h >= 3 && b.h <= 6);
  const lotInner = BLOCK - ROAD_W - 2; // 10 usable tiles after both sidewalks
  const yard = Math.floor(lotInner / 2); // 5x5 yards

  for (let by = 0; by < GRID; by += BLOCK) {
    for (let bx = 0; bx < GRID; bx += BLOCK) {
      const lotX = bx + ROAD_W + 1;
      const lotY = by + ROAD_W + 1;

      // one block in eight stays a park
      if (rnd.frac() < 0.12) {
        for (let i = 0; i < 7; i += 1) {
          placeProp(scene, rnd.pick(ISO.props).id, lotX + rnd.between(0, lotInner - 1), lotY + rnd.between(0, lotInner - 1));
        }
        continue;
      }

      // a landmark block: one big building plus a small neighbour
      if (rnd.frac() < 0.18) {
        const def = rnd.pick(bigBuildings);
        const gx = lotX + Math.max(0, Math.floor((lotInner - def.w) / 2));
        const gy = lotY + Math.max(0, Math.floor((lotInner - def.h) / 2));
        const dir = pickDirection(def, rnd);
        const placed = placeBuilding(scene, def, gx, gy, dir);
        if (placed) {
          paveFootprint(scene, gx, gy, def.w, def.h);
          markBlocked(blocked, gx, gy, def.w, def.h);
        } else {
          for (let k = 0; k < 3; k += 1) {
            placeProp(scene, rnd.pick(ISO.props).id, lotX + rnd.between(0, lotInner - 1), lotY + rnd.between(0, lotInner - 1));
          }
        }
        continue;
      }

      for (let cy = 0; cy < 2; cy += 1) {
        for (let cx = 0; cx < 2; cx += 1) {
          const yardX = lotX + cx * yard;
          const yardY = lotY + cy * yard;
          if (rnd.frac() < 0.16) {
            // empty yard: a bench or a tree
            placeProp(scene, rnd.pick(ISO.props).id, yardX + rnd.between(0, yard - 1), yardY + rnd.between(0, yard - 1));
            continue;
          }
          const def = rnd.pick(smallBuildings);
          const gx = yardX + rnd.between(0, Math.max(0, yard - def.w));
          const gy = yardY + rnd.between(0, Math.max(0, yard - def.h));
          const dir = pickDirection(def, rnd);
          const placed = placeBuilding(scene, def, gx, gy, dir);
          if (placed) {
            paveFootprint(scene, gx, gy, def.w, def.h);
            markBlocked(blocked, gx, gy, def.w, def.h);
          } else {
            for (let k = 0; k < 2; k += 1) {
              placeProp(scene, rnd.pick(ISO.props).id, yardX + rnd.between(0, yard - 1), yardY + rnd.between(0, yard - 1));
            }
          }
        }
      }
    }
  }

  // ---- props along the sidewalk ring
  for (let gy = 0; gy < GRID; gy += 1) {
    for (let gx = 0; gx < GRID; gx += 1) {
      if (tileKind(gx, gy) !== 2) continue;
      if (rnd.frac() > 0.08) continue;
      placeProp(scene, rnd.pick(ISO.props).id, gx, gy);
    }
  }

  // ---- cars in the outer lane of every road
  for (let gy = 0; gy < GRID; gy += 1) {
    for (let gx = 0; gx < GRID; gx += 1) {
      if (tileKind(gx, gy) !== 1) continue;
      const laneX = gx % BLOCK;
      const laneY = gy % BLOCK;
      const onVertical = laneX < ROAD_W && laneY >= ROAD_W;
      const onHorizontal = laneY < ROAD_W && laneX >= ROAD_W;
      if (!onVertical && !onHorizontal) continue;
      // keep one lane free: park only on the outermost lane
      if (onVertical && laneX !== ROAD_W - 1) continue;
      if (onHorizontal && laneY !== ROAD_W - 1) continue;
      if (rnd.frac() > 0.14) continue;
      const car = rnd.pick(ISO.cars);
      const dir = onVertical ? (rnd.frac() < 0.5 ? 'north' : 'south') : (rnd.frac() < 0.5 ? 'east' : 'west');
      placeCar(scene, car.id, gx, gy, dir);
    }
  }

  const minX = (0 - (GRID - 1)) * (TILE_W / 2);
  const maxX = (GRID - 1) * (TILE_W / 2);
  const bounds = new Phaser.Geom.Rectangle(minX - TILE_W / 2, MAP_OFFSET_Y, maxX - minX + TILE_W, GRID * TILE_H);

  return {
    bounds,
    spawn: isoToScreen(GRID / 2 + 4, GRID / 2 + 4), // sidewalk tile, away from parked cars
    tiles,
    blocked,
    grid: GRID,
  };
}

/** Cut one vertical strip out of a building texture into its own canvas texture. */
function ensureSlice(
  scene: Phaser.Scene,
  sourceKey: string,
  sliceKey: string,
  srcX: number,
  width: number,
  height: number,
): string | null {
  if (scene.textures.exists(sliceKey)) return sliceKey;
  const source = scene.textures.get(sourceKey).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
  const canvasTexture = scene.textures.createCanvas(sliceKey, Math.max(1, Math.round(width)), height);
  if (!canvasTexture) return null;
  const ctx = canvasTexture.getContext();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(source, srcX, 0, width, height, 0, 0, width, height);
  canvasTexture.refresh();
  return sliceKey;
}

function placeBuilding(
  scene: Phaser.Scene,
  def: BuildingSprite,
  gx: number,
  gy: number,
  dir: 'south' | 'west' | 'east' | 'north',
): boolean {
  const textureKey = keyFor.building(def.id, dir);
  if (!scene.textures.exists(textureKey)) return false;

  const source = scene.textures.get(textureKey).getSourceImage() as HTMLImageElement;
  const texW = source.width;
  const texH = source.height;
  const artPerTile = (ART_TILE / 2) * (texW / 512); // 11px per tile in the half-size art
  const scale = (TILE_W / ART_TILE) * (512 / texW);
  const sliceDisplay = artPerTile * scale; // 32px = half a tile

  const frontX = gx + def.w - 1;
  const frontY = gy + def.h - 1;
  const pos = isoToScreen(frontX, frontY);
  const bottomY = pos.y + TILE_H;

  // left slices walk west along the footprint, right slices walk north
  for (let i = 0; i < def.w; i += 1) {
    const srcX = texW / 2 - (i + 1) * artPerTile;
    const key = ensureSlice(scene, textureKey, `${textureKey}-L${i}`, srcX, artPerTile, texH);
    if (!key) continue;
    const img = scene.add.image(pos.x - (i + 0.5) * sliceDisplay, bottomY, key).setOrigin(0.5, 1).setScale(scale);
    const gridSum = frontX - i + frontY;
    const sortY = (gridSum * TILE_H) / 2 + MAP_OFFSET_Y + TILE_H / 2;
    img.setDepth(depthAt(0, sortY));
  }
  for (let i = 0; i < def.h; i += 1) {
    const srcX = texW / 2 + i * artPerTile;
    const key = ensureSlice(scene, textureKey, `${textureKey}-R${i}`, srcX, artPerTile, texH);
    if (!key) continue;
    const img = scene.add.image(pos.x + (i + 0.5) * sliceDisplay, bottomY, key).setOrigin(0.5, 1).setScale(scale);
    const gridSum = frontX + frontY - i;
    const sortY = (gridSum * TILE_H) / 2 + MAP_OFFSET_Y + TILE_H / 2;
    img.setDepth(depthAt(0, sortY));
  }
  return true;
}


function pickDirection(def: BuildingSprite, rnd: Phaser.Math.RandomDataGenerator): 'south' | 'west' | 'east' | 'north' {
  const available = Object.keys(def.sprites) as Array<'south' | 'west' | 'east' | 'north'>;
  const wanted = rnd.pick(['south', 'west', 'east', 'north'] as const);
  if (def.sprites[wanted]) return wanted;
  return available.length ? available[0] : 'south';
}

function markBlocked(blocked: Uint8Array, gx: number, gy: number, w: number, h: number): void {
  for (let y = gy; y < gy + h; y += 1) {
    for (let x = gx; x < gx + w; x += 1) {
      if (x >= 0 && y >= 0 && x < GRID && y < GRID) blocked[y * GRID + x] = 1;
    }
  }
}

function paveFootprint(scene: Phaser.Scene, gx: number, gy: number, w: number, h: number): void {
  for (let y = gy; y < gy + h; y += 1) {
    for (let x = gx; x < gx + w; x += 1) {
      const pos = isoToScreen(x, y);
      scene.add
        .image(pos.x, pos.y, keyFor.tile('pavement'))
        .setOrigin(0.5, 0)
        .setDepth(-9_999_000 + x + y);
    }
  }
}

function placeProp(scene: Phaser.Scene, id: string, gx: number, gy: number): void {
  const textureKey = keyFor.prop(id);
  if (!scene.textures.exists(textureKey)) return;
  const texture = scene.textures.get(textureKey).getSourceImage() as HTMLImageElement;
  // props are authored taller than a tile; damp them so the street stays readable
  const scale = ART_SCALE * (512 / texture.width) * 0.62;
  const pos = isoToScreen(gx, gy);
  const y = pos.y + TILE_H;
  scene.add
    .image(pos.x, y, textureKey)
    .setOrigin(0.5, 1)
    .setScale(scale)
    .setDepth(depthAt(pos.x, y));
}

function placeCar(
  scene: Phaser.Scene,
  id: string,
  gx: number,
  gy: number,
  dir: 'south' | 'west' | 'east' | 'north',
): void {
  const textureKey = keyFor.car(id, dir);
  if (!scene.textures.exists(textureKey)) return;
  const pos = isoToScreen(gx, gy);
  const y = pos.y + TILE_H;
  scene.add.image(pos.x, y, textureKey).setOrigin(0.5, 1).setScale(ART_SCALE).setDepth(depthAt(pos.x, y));
}

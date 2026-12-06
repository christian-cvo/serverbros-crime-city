"""Rewire the Phaser scene onto the Kenney RPG Urban Pack tileset."""

import pathlib

path = pathlib.Path('/root/serverbros-crime-city/apps/client/src/game/GameCanvas.tsx')
src = path.read_text()


def replace_block(text: str, start_marker: str, end_marker: str, new_body: str) -> str:
    start = text.index(start_marker)
    end = text.index(end_marker, start)
    return text[:start] + new_body + text[end:]


# ---------------------------------------------------------------- preload
preload = '''  preload() {
    // Kenney RPG Urban Pack: one 16x16 tilesheet drives tiles and sprites.
    this.load.image('urban-tiles', '/assets/urban/tilemap_packed.png');
    this.load.spritesheet('urban-chars', '/assets/urban/tilemap_packed.png', {
      frameWidth: 16,
      frameHeight: 16,
    });
  }

'''
src = replace_block(src, '  preload() {', '  create() {', preload)

# ---------------------------------------------------------------- create()
src = src.replace(
    "    this.physics.world.setBounds(-4096, -4096, 8192, 8192);",
    "    this.physics.world.setBounds(-2880, -2880, 5760, 5760);",
)
src = src.replace(
    "    // Setup input\n    this.setupInput();",
    "    // Walk animations for the four facing directions\n    this.createAnimations();\n\n    // Setup input\n    this.setupInput();",
)

# ---------------------------------------------------------------- city
city = '''  createAnimations() {
    const dirs: { key: string; frames: number[] }[] = [
      { key: 'walk-down', frames: [24, 51, 78] },
      { key: 'walk-up', frames: [25, 52, 79] },
      { key: 'walk-left', frames: [23, 50, 77] },
      { key: 'walk-right', frames: [26, 53, 80] },
    ];
    for (const dir of dirs) {
      if (this.anims.exists(dir.key)) continue;
      this.anims.create({
        key: dir.key,
        frames: dir.frames.map(frame => ({ key: 'urban-chars', frame })),
        frameRate: 8,
        repeat: -1,
      });
    }
  }

  /** Tile ids inside the packed Kenney tilesheet (27 columns). */
  private static readonly TILES = {
    grass: 28,
    grassAlt: 33,
    pavement: 36,
    road: 441,
    dash: 406,
    crossing: 407,
    crosswalk: 432,
    roofA: 16,
    roofB: 18,
    roofC: 20,
    roofD: 151,
    park: 0,
    carRed: 251,
    carBlue: 252,
    carVan: 253,
  };

  createBackground() {
    const T = GameScene.TILES;
    const TILE = 16;
    const SCALE = 3;
    const PX = TILE * SCALE; // 48px on screen
    const MAP = 120; // tiles per side
    const OFFSET = -(MAP * PX) / 2;
    const ROAD_EVERY = 12;

    const map = this.make.tilemap({ tileWidth: TILE, tileHeight: TILE, width: MAP, height: MAP });
    const tileset = map.addTilesetImage('urban', 'urban-tiles', TILE, TILE, 0, 0);
    if (!tileset) return;
    const layer = map.createBlankLayer('city', tileset, OFFSET, OFFSET);
    if (!layer) return;
    layer.setScale(SCALE);
    layer.setDepth(-1000);

    const rnd = new Phaser.Math.RandomDataGenerator(['serverbro-city-urban']);

    // lawn base
    for (let y = 0; y < MAP; y++) {
      for (let x = 0; x < MAP; x++) {
        layer.putTileAt(rnd.frac() < 0.1 ? T.grassAlt : T.grass, x, y);
      }
    }

    const roadLine = (v: number) => v % ROAD_EVERY < 3;
    const sideWalk = (v: number) => v % ROAD_EVERY === 3 || v % ROAD_EVERY === ROAD_EVERY - 1;

    for (let y = 0; y < MAP; y++) {
      for (let x = 0; x < MAP; x++) {
        const rx = roadLine(x);
        const ry = roadLine(y);
        if (rx && ry) layer.putTileAt(T.crossing, x, y);
        else if (rx || ry) layer.putTileAt(T.road, x, y);
        else if (sideWalk(x) || sideWalk(y)) layer.putTileAt(T.pavement, x, y);
      }
    }

    // centre dashes on the middle lane of every road
    for (let x = 0; x < MAP; x++) {
      for (let y = 0; y < MAP; y++) {
        const midX = x % ROAD_EVERY === 1;
        const midY = y % ROAD_EVERY === 1;
        if (midX && !roadLine(y) && y % 4 === 0) layer.putTileAt(T.dash, x, y);
        if (midY && !roadLine(x) && x % 4 === 0) layer.putTileAt(T.dash, x, y);
      }
    }

    // zebra crossings around each junction
    for (let k = 0; k * ROAD_EVERY < MAP; k++) {
      const base = k * ROAD_EVERY;
      for (let i = 0; i < 3; i++) {
        for (const y of [base - 1, base + 3]) {
          if (y >= 0 && y < MAP) layer.putTileAt(T.crosswalk, base + i, y);
        }
        for (const x of [base - 1, base + 3]) {
          if (x >= 0 && x < MAP) layer.putTileAt(T.crosswalk, x, base + i);
        }
      }
    }

    const roofIds = [T.roofA, T.roofB, T.roofC, T.roofD];
    const blocks = Math.floor(MAP / ROAD_EVERY);

    for (let bx = 0; bx < blocks; bx++) {
      for (let by = 0; by < blocks; by++) {
        const x0 = bx * ROAD_EVERY + 4;
        const y0 = by * ROAD_EVERY + 4;
        const size = ROAD_EVERY - 5; // 7 usable tiles

        if (rnd.frac() < 0.16) {
          // small park with a fenced plot
          const px0 = x0 + rnd.between(0, 1);
          const py0 = y0 + rnd.between(0, 1);
          for (let dy = 0; dy < 4; dy++) {
            for (let dx = 0; dx < 4; dx++) {
              layer.putTileAt(T.park, px0 + dx, py0 + dy);
            }
          }
          continue;
        }

        const roof = roofIds[rnd.between(0, roofIds.length - 1)];
        const bw = rnd.between(4, size);
        const bh = rnd.between(3, size - 1);
        const px0 = x0 + rnd.between(0, Math.max(0, size - bw));
        const py0 = y0 + rnd.between(0, Math.max(0, size - bh));
        for (let dy = 0; dy < bh; dy++) {
          for (let dx = 0; dx < bw; dx++) {
            layer.putTileAt(roof, px0 + dx, py0 + dy);
          }
        }

        // second, smaller building on the same lot
        if (rnd.frac() < 0.55) {
          const roof2 = roofIds[rnd.between(0, roofIds.length - 1)];
          const sx = x0 + rnd.between(0, 2);
          const sy = y0 + rnd.between(0, 2);
          for (let dy = 0; dy < 2; dy++) {
            for (let dx = 0; dx < 2; dx++) {
              layer.putTileAt(roof2, sx + dx, sy + dy);
            }
          }
        }
      }
    }

    // parked cars along the kerbs
    const carFrames = [T.carRed, T.carBlue, T.carVan];
    for (let i = 0; i < 40; i++) {
      const onVertical = rnd.frac() < 0.5;
      const lane = rnd.between(0, blocks - 1) * ROAD_EVERY;
      const along = rnd.between(0, MAP - 1);
      const tx = onVertical ? lane + 1 : along;
      const ty = onVertical ? along : lane + 1;
      const wx = OFFSET + tx * PX + PX / 2;
      const wy = OFFSET + ty * PX + PX / 2;
      const car = this.add
        .image(wx, wy, 'urban-chars', carFrames[rnd.between(0, carFrames.length - 1)])
        .setScale(SCALE)
        .setDepth(8000 + wy);
      if (!onVertical) car.setAngle(90);
    }
  }

'''
src = replace_block(src, '  createBackground() {', '  createPlayer() {', city)

# ---------------------------------------------------------------- player sprite
player_sprite = '''    // Player sprite: pixel character from the urban pack
    this.playerSprite = this.add.sprite(0, 0, 'urban-chars', 24);
    this.playerSprite.setScale(3);
    this.playerContainer.add(this.playerSprite);
'''
src = replace_block(src, '    // Player sprite', '    this.playerContainer.add(this.playerSprite);\n', player_sprite)

src = src.replace("    body.setSize(32, 32);\n    body.setOffset(-16, -16);",
                  "    body.setSize(26, 20);\n    body.setOffset(-13, -6);")

# ---------------------------------------------------------------- movement anims
movement = '''    body.setVelocity(vx * speed, vy * speed);

    // Pixel characters face one of four directions instead of rotating
    if (vx !== 0 || vy !== 0) {
      this.playerContainer!.rotation = 0;
      this.playerSprite!.rotation = 0;
      const dir = Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 'walk-right' : 'walk-left') : vy > 0 ? 'walk-down' : 'walk-up';
      this.playerSprite!.play(dir, true);
      this.gameStore.currentCharacter.aimDirection = { x: vx, y: vy };
    } else {
      this.playerSprite!.stop();
    }
'''
src = replace_block(src, '    body.setVelocity(vx * speed, vy * speed);', '    // Send input to server (throttled)', movement)

# ---------------------------------------------------------------- other players
src = src.replace("""        const sprite = this.add.sprite(0, 0, 'player');
        sprite.setScale(0.5);
        container.add(sprite);""",
"""        const sprite = this.add.sprite(0, 0, 'urban-chars', 51);
        sprite.setScale(3);
        sprite.play('walk-down');
        container.add(sprite);""")

src = src.replace("""        const sprite = this.add.sprite(0, 0, 'vehicle');
        sprite.setScale(0.5);
        container.add(sprite);""",
"""        const sprite = this.add.sprite(0, 0, 'urban-chars', 251);
        sprite.setScale(3);
        container.add(sprite);""")

# other players should not rotate either
src = src.replace("      container.rotation = p.aimDirection ? Math.atan2(p.aimDirection.y, p.aimDirection.x) : 0;",
                  "      container.rotation = 0;")

# ---------------------------------------------------------------- render config
src = src.replace("        antialias: true,\n        pixelArt: false,\n        roundPixels: false,",
                  "        antialias: false,\n        pixelArt: true,\n        roundPixels: true,")

path.write_text(src)
print('scene migrated to urban pack')

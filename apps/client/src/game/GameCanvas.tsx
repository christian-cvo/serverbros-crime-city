// Game Canvas - Phaser Game Integration

import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { useGameStore } from '../stores/gameStore';
import { sendInput } from '../network/colyseusClient';
import { modelFor } from '../ui/AuthShell';

// Handed to the scene before the Phaser game is constructed. Phaser's scene
// manager boots asynchronously, so the component cannot call scene.init() itself.
let sceneStore: any = null;

class GameScene extends Phaser.Scene {
  private gameStore: any;
  private playerSprite: Phaser.GameObjects.Sprite | null = null;
  private playerSheet: 'hero_a' | 'hero_b' = 'hero_a';
  private facing: 'down' | 'left' | 'right' | 'up' = 'down';
  private aimAngle = 0;
  private lastShot = 0;
  private reloading = false;
  private playerContainer: Phaser.GameObjects.Container | null = null;
  private cursors: Phaser.Types.Input.Keyboard.CursorKeys | null = null;
  private wasd: Record<string, Phaser.Input.Keyboard.Key> = {};
  private camera: Phaser.Cameras.Scene2D.Camera | null = null;
  private otherPlayers = new Map<string, Phaser.GameObjects.Container>();
  private vehicles = new Map<string, Phaser.GameObjects.Container>();
  private minimapCanvas: HTMLCanvasElement | null = null;
  private minimapCtx: CanvasRenderingContext2D | null = null;
  private lastInputTime = 0;
  private inputSequence = 0;
  private lastSyncTime = 0;

  constructor() {
    super({ key: 'GameScene' });
  }

  init() {
    // Phaser calls init() itself — never call it manually. The store is handed
    // over through a module-level reference before the game instance is created.
    this.gameStore = sceneStore;
  }

  preload() {
    // Kenney RPG Urban Pack: one 16x16 tilesheet drives tiles and sprites.
    this.load.image('urban-tiles', '/assets/urban/tilemap_packed_3x.png');
    this.load.spritesheet('urban-chars', '/assets/urban/tilemap_packed_3x.png', {
      frameWidth: 48,
      frameHeight: 48,
    });
    // 4x4 walk sheets: one row per direction, four frames each
    this.load.spritesheet('hero_a', '/assets/urban/hero_a_3x.png', { frameWidth: 48, frameHeight: 48 });
    this.load.spritesheet('hero_b', '/assets/urban/hero_b_3x.png', { frameWidth: 48, frameHeight: 48 });
  }

  create() {
    // Setup camera
    this.camera = this.cameras.main;
    this.camera.setBackgroundColor('#7fb6d9');
    this.camera.setZoom(1.75);

    // Create world bounds
    // keep the player inside the drawn city and clamp the camera to it
    this.physics.world.setBounds(-4400, -4400, 8800, 8800);
    this.cameras.main.setBounds(-4800, -4800, 9600, 9600);

    // Create simple tilemap background
    this.createBackground();

    // Create player
    this.createPlayer();

    // Walk animations for the four facing directions
    this.createAnimations();

    // Setup input
    this.setupInput();

    // Setup camera follow
    this.camera.startFollow(this.playerContainer!, true, 0.1, 0.1);
    this.camera.setDeadzone(100, 100);

    // Setup minimap
    this.setupMinimap();

    // Aim reticle and hidden OS cursor
    this.createCrosshair();
    this.gameStore.setWeapon('Pistole', 12);

    // Listen for store updates
    this.setupStoreListeners();

    (window as any).__scene = this; // debug handle for tooling
    console.log('Game scene created');
  }

  createAnimations() {
    // rows are directions (down, left, right, up), four frames per row
    const dirs = ['down', 'left', 'right', 'up'];
    for (const sheet of ['hero_a', 'hero_b']) {
      dirs.forEach((dir, row) => {
        const key = `${sheet}-walk-${dir}`;
        if (this.anims.exists(key)) return;
        this.anims.create({
          key,
          frames: [0, 1, 2, 3].map(col => ({ key: sheet, frame: row * 4 + col })),
          frameRate: 9,
          repeat: -1,
        });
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
    crosswalkH: 432,
    crosswalkV: 436,
    roofA: 16,
    roofB: 18,
    roofC: 20,
    roofD: 17,
    park: 0,
    carRed: 251,
    carBlue: 252,
    carVan: 253,
  };

  createBackground() {
    const T = GameScene.TILES;
    const TILE = 48;
    const SCALE = 1;
    const PX = TILE * SCALE; // 48px on screen
    const MAP = 200; // tiles per side (9600px, larger than the playable world)
    const OFFSET = -(MAP * PX) / 2;
    const ROAD_EVERY = 12;

    const map = this.make.tilemap({ tileWidth: TILE, tileHeight: TILE, width: MAP, height: MAP });
    const tileset = map.addTilesetImage('urban', 'urban-tiles', TILE, TILE, 0, 0);
    if (!tileset) return;
    const layer = map.createBlankLayer('city', tileset, OFFSET, OFFSET);
    if (!layer) return;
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
        if (rx && ry) layer.putTileAt(T.road, x, y);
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

    // junction plate + zebra crossings on the four approaches
    for (let k = 0; k * ROAD_EVERY < MAP; k++) {
      const base = k * ROAD_EVERY;
      layer.putTileAt(T.crossing, base + 1, base + 1);
      for (let i = 0; i < 3; i++) {
        for (const y of [base - 1, base + 3]) {
          if (y >= 0 && y < MAP) layer.putTileAt(T.crosswalkV, base + i, y);
        }
        for (const x of [base - 1, base + 3]) {
          if (x >= 0 && x < MAP) layer.putTileAt(T.crosswalkH, x, base + i);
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
        const bw = rnd.between(5, size);
        const bh = rnd.between(4, size);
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
        .setScale(1)
        .setDepth(8000 + wy);
      if (!onVertical) car.setAngle(90);
    }
  }

  private static readonly FACING_ROW: Record<'down' | 'left' | 'right' | 'up', number> = {
    down: 0,
    left: 1,
    right: 2,
    up: 3,
  };

  createCrosshair() {
    // A DOM cursor ignores camera zoom and cannot drift out of the viewport.
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32">' +
      '<circle cx="16" cy="16" r="9" fill="none" stroke="#ffffff" stroke-width="2" opacity="0.95"/>' +
      '<path d="M16 2v7M16 23v7M2 16h7M23 16h7" stroke="#ffffff" stroke-width="2" opacity="0.95"/>' +
      '<circle cx="16" cy="16" r="2" fill="#ff3b30"/>' +
      '</svg>';

    let cursor = 'crosshair';
    try {
      cursor = `url("data:image/svg+xml;base64,${window.btoa(svg)}") 16 16, crosshair`;
    } catch {
      cursor = 'crosshair';
    }

    this.input.setDefaultCursor(cursor);
    this.game.canvas.style.cursor = cursor;
  }

  updateAim() {
    const pointer = this.input.activePointer;
    if (!this.playerContainer) return;

    const world = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    const originX = this.playerContainer.x;
    const originY = this.playerContainer.y - 10;
    const angle = Math.atan2(world.y - originY, world.x - originX);
    this.aimAngle = angle;

    const deg = Phaser.Math.RadToDeg(angle);
    if (deg > 45 && deg <= 135) this.facing = 'down';
    else if (deg > 135 || deg <= -135) this.facing = 'left';
    else if (deg > -135 && deg <= -45) this.facing = 'up';
    else this.facing = 'right';

    if (this.gameStore.currentCharacter) {
      this.gameStore.currentCharacter.aimDirection = { x: Math.cos(angle), y: Math.sin(angle) };
    }
  }

  tryShoot() {
    if (this.reloading || !this.playerContainer) return;
    if (this.time.now - this.lastShot < 115) return;
    this.lastShot = this.time.now;

    const ammo = useGameStore.getState().ammo;
    if (ammo <= 0) {
      this.startReload();
      return;
    }
    this.gameStore.setAmmo(ammo - 1);
    this.spawnShot();
  }

  startReload() {
    if (this.reloading) return;
    this.reloading = true;
    this.gameStore.setReloading(true);
    this.time.delayedCall(1100, () => {
      this.reloading = false;
      this.gameStore.setReloading(false);
      this.gameStore.setAmmo(useGameStore.getState().magSize);
    });
  }

  spawnShot() {
    const px = this.playerContainer!.x;
    const py = this.playerContainer!.y - 10;
    const mx = px + Math.cos(this.aimAngle) * 22;
    const my = py + Math.sin(this.aimAngle) * 22;
    const target = this.cameras.main.getWorldPoint(this.input.activePointer.x, this.input.activePointer.y);
    const dist = Phaser.Math.Distance.Between(mx, my, target.x, target.y);
    const depth = 9000 + py;

    const tracer = this.add
      .rectangle(mx + (target.x - mx) / 2, my + (target.y - my) / 2, Math.max(dist, 16), 2, 0xfff3bf, 0.9)
      .setRotation(this.aimAngle)
      .setDepth(depth);
    this.tweens.add({ targets: tracer, alpha: 0, duration: 90, onComplete: () => tracer.destroy() });

    const flash = this.add.circle(mx, my, 6, 0xffe9a3, 0.95).setDepth(depth + 1);
    this.tweens.add({ targets: flash, alpha: 0, scale: 1.9, duration: 110, onComplete: () => flash.destroy() });

    const spark = this.add.circle(target.x, target.y, 3.5, 0xffffff, 0.9).setDepth(depth + 2);
    this.tweens.add({ targets: spark, alpha: 0, scale: 2.4, duration: 150, onComplete: () => spark.destroy() });

    this.cameras.main.shake(60, 0.002);
  }

  createPlayer() {
    const player = this.gameStore.currentCharacter;
    if (!player) return;

    this.playerContainer = this.add.container(player.position.x, player.position.y);
    this.playerContainer.setDepth(8000 + player.position.y);

    // Player sprite: pixel character from the urban pack
    const model = modelFor(this.gameStore.currentCharacter?.appearance?.skinId);
    this.playerSheet = model.sheet;
    this.playerSprite = this.add.sprite(0, 0, model.sheet, 0);
    this.playerSprite.setScale(1);
    if (model.tint !== 0xffffff) this.playerSprite.setTint(model.tint);
    this.playerContainer.add(this.playerSprite);
    this.playerContainer.add(this.playerSprite);

    // Name label
    const nameText = this.add.text(0, -40, player.characterName, {
      fontSize: '12px',
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 3,
      fontFamily: 'Arial',
    }).setOrigin(0.5);
    this.playerContainer.add(nameText);

    // Health bar above player
    const healthBarBg = this.add.graphics();
    healthBarBg.fillStyle(0x000000, 0.8);
    healthBarBg.fillRect(-30, -55, 60, 6);
    this.playerContainer.add(healthBarBg);

    const healthBar = this.add.graphics();
    healthBar.fillStyle(0x00ff00);
    healthBar.fillRect(-28, -53, 56 * (player.health / 100), 2);
    this.playerContainer.add(healthBar);
    this.playerContainer.setData('healthBar', healthBar);
    this.playerContainer.setData('healthBarBg', healthBarBg);

    // Enable physics
    this.physics.add.existing(this.playerContainer);
    const body = this.playerContainer.body as Phaser.Physics.Arcade.Body;
    body.setSize(26, 20);
    body.setOffset(-13, -6);
    body.setCollideWorldBounds(true);
    body.setMaxVelocity(300, 300);
  }

  setupInput() {
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.wasd = this.input.keyboard!.addKeys('W,A,S,D,SHIFT,SPACE,E,F,R,H,L,I,M,T,TAB,ESC') as Record<string, Phaser.Input.Keyboard.Key>;

    // Mouse wheel for zoom
    this.input.on('wheel', (_pointer: Phaser.Input.Pointer, _currentlyOver: any, _deltaX: number, deltaY: number, _deltaZ: number) => {
      if (this.camera) {
        const newZoom = Phaser.Math.Clamp(this.camera.zoom - deltaY * 0.001, 0.5, 2);
        this.camera.setZoom(newZoom);
      }
    });
  }

  setupMinimap() {
    this.minimapCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;
    if (this.minimapCanvas) {
      this.minimapCtx = this.minimapCanvas.getContext('2d');
      this.minimapCanvas.width = 200;
      this.minimapCanvas.height = 200;
    }
  }

  setupStoreListeners() {
    // In a real implementation, subscribe to store changes
    // For now, we'll poll in update()
  }

  update(_time: number, _delta: number) {
    if (!this.playerContainer || !this.playerSprite) return;

    const player = this.gameStore.currentCharacter;
    if (!player) return;

    // Aim at the cursor, then move
    this.updateAim();
    if (this.input.activePointer.isDown) this.tryShoot();
    if (Phaser.Input.Keyboard.JustDown(this.wasd.R)) this.startReload();

    // Handle movement input
    this.handleMovement();

    // keep the player sorted against buildings and props
    this.playerContainer.setDepth(8000 + this.playerContainer.y);

    // Update camera
    this.updateCamera();

    // Update minimap
    this.updateMinimap();

    // Update other players
    this.updateOtherPlayers();

    // Update vehicles
    this.updateVehicles();

    // Sync position to store (throttled)
    this.syncPosition();
  }

  handleMovement() {
    const body = this.playerContainer!.body as Phaser.Physics.Arcade.Body;
    const speed = this.wasd.SHIFT.isDown ? 300 : 200;

    let vx = 0, vy = 0;

    if (this.cursors!.left.isDown || this.wasd.A.isDown) vx = -1;
    else if (this.cursors!.right.isDown || this.wasd.D.isDown) vx = 1;

    if (this.cursors!.up.isDown || this.wasd.W.isDown) vy = -1;
    else if (this.cursors!.down.isDown || this.wasd.S.isDown) vy = 1;

    // Normalize diagonal
    if (vx !== 0 && vy !== 0) {
      const len = Math.sqrt(vx * vx + vy * vy);
      vx /= len;
      vy /= len;
    }

    body.setVelocity(vx * speed, vy * speed);

    // The body always faces the cursor; the walk cycle plays while moving
    if (vx !== 0 || vy !== 0) {
      this.playerContainer!.rotation = 0;
      this.playerSprite!.rotation = 0;
      this.playerSprite!.play(`${this.playerSheet}-walk-${this.facing}`, true);
    } else {
      this.playerSprite!.stop();
      this.playerSprite!.setFrame(GameScene.FACING_ROW[this.facing] * 4);
    }
    // Send input to server (throttled)
    this.sendInput(vx, vy);
  }

  updateCamera() {
    if (!this.camera) return;

    const player = this.gameStore.currentCharacter;
    if (!player) return;

    // Dynamic zoom based on speed
    const body = this.playerContainer!.body as Phaser.Physics.Arcade.Body;
    const speed = Math.sqrt(body.velocity.x ** 2 + body.velocity.y ** 2);
    const targetZoom = Phaser.Math.Clamp(1.75 + speed / 2000, 1.75, 2.05);
    this.camera.zoom = Phaser.Math.Linear(this.camera.zoom, targetZoom, 0.05);
  }

  updateMinimap() {
    if (!this.minimapCtx || !this.minimapCanvas) return;

    const ctx = this.minimapCtx;
    const canvas = this.minimapCanvas;
    const player = this.gameStore.currentCharacter;
    if (!player) return;

    // city bounds: 120 tiles * 48px, centred on the origin
    const CITY = 5760;
    const HALF = CITY / 2;
    const scale = canvas.width / CITY;
    const toMini = (x: number, y: number) => ({
      x: (x + HALF) * scale,
      y: (y + HALF) * scale,
    });

    // lawn
    ctx.fillStyle = '#2ac3a0';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // road grid, every 12 tiles (576px) with 3 tiles (144px) width
    ctx.fillStyle = '#5b6478';
    for (let i = 0; i <= 10; i++) {
      const road = -HALF + i * 576;
      ctx.fillRect((road + HALF) * scale, 0, 144 * scale, canvas.height);
      ctx.fillRect(0, (road + HALF) * scale, canvas.width, 144 * scale);
    }

    // player
    const p = toMini(player.position.x, player.position.y);
    ctx.fillStyle = '#ff5a1f';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,120,60,0.9)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 6.5, 0, Math.PI * 2);
    ctx.stroke();

    // other players
    this.otherPlayers.forEach((container: Phaser.GameObjects.Container) => {
      const op = toMini(container.x, container.y);
      ctx.fillStyle = '#59b6ff';
      ctx.beginPath();
      ctx.arc(op.x, op.y, 3, 0, Math.PI * 2);
      ctx.fill();
    });

    // vehicles
    this.vehicles.forEach((container: Phaser.GameObjects.Container) => {
      const vp = toMini(container.x, container.y);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(vp.x - 1.5, vp.y - 1.5, 3, 3);
    });
  }

  updateOtherPlayers() {
    const players = this.gameStore.players;
    const currentId = this.gameStore.playerId;

    players.forEach((p: any, id: string) => {
      if (id === currentId) return;

      let container = this.otherPlayers.get(id);
      if (!container) {
        container = this.add.container(p.position.x, p.position.y);
        container.setDepth(8000 + p.position.y);

        const sprite = this.add.sprite(0, 0, 'hero_a', 0);
        sprite.setScale(1);
        container.add(sprite);
        container.setData('sprite', sprite);

        const nameText = this.add.text(0, -40, p.characterName, {
          fontSize: '10px',
          color: '#00aaff',
          stroke: '#000000',
          strokeThickness: 2,
          fontFamily: 'Arial',
        }).setOrigin(0.5);
        container.add(nameText);

        this.otherPlayers.set(id, container);
      }

      // Interpolate position
      const dx = p.position.x - container.x;
      const dy = p.position.y - container.y;
      container.x = Phaser.Math.Linear(container.x, p.position.x, 0.2);
      container.y = Phaser.Math.Linear(container.y, p.position.y, 0.2);
      container.setDepth(8000 + container.y);
      container.rotation = 0;

      const sprite = container.getData('sprite') as Phaser.GameObjects.Sprite | undefined;
      if (sprite) {
        if (Math.abs(dx) + Math.abs(dy) > 1.5) {
          const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
          sprite.play(`hero_a-walk-${dir}`, true);
        } else {
          sprite.stop();
        }
      }
    });

    // Remove disconnected players
    for (const [id] of this.otherPlayers) {
      if (!players.has(id)) {
        this.otherPlayers.get(id)?.destroy();
        this.otherPlayers.delete(id);
      }
    }
  }

  updateVehicles() {
    const vehicles = this.gameStore.vehicles;

    vehicles.forEach((v: any, id: string) => {
      let container = this.vehicles.get(id);
      if (!container) {
        container = this.add.container(v.position.x, v.position.y);
        container.setDepth(8000 + v.position.y);

        const sprite = this.add.sprite(0, 0, 'urban-chars', 251);
        sprite.setScale(1);
        container.add(sprite);

        this.vehicles.set(id, container);
      }

      container.x = Phaser.Math.Linear(container.x, v.position.x, 0.15);
      container.y = Phaser.Math.Linear(container.y, v.position.y, 0.15);
      container.setDepth(8000 + container.y);
      container.rotation = v.rotation;
    });

    // Remove despawned vehicles
    for (const [id] of this.vehicles) {
      if (!vehicles.has(id)) {
        this.vehicles.get(id)?.destroy();
        this.vehicles.delete(id);
      }
    }
  }

  sendInput(vx: number, vy: number) {
    // Throttle input sending
    if (!this.lastInputTime || Date.now() - this.lastInputTime > 50) {
      this.lastInputTime = Date.now();

      const input = {
        sequence: this.inputSequence++,
        timestamp: Date.now(),
        move: { x: vx, y: vy },
        aim: this.gameStore.currentCharacter.aimDirection,
        actions: {
          attack: this.input.activePointer.isDown || false,
          secondary: false,
          interact: Phaser.Input.Keyboard.JustDown(this.wasd.E),
          enterVehicle: Phaser.Input.Keyboard.JustDown(this.wasd.F),
          sprint: this.wasd.SHIFT.isDown,
          handbrake: Phaser.Input.Keyboard.JustDown(this.wasd.SPACE),
          horn: Phaser.Input.Keyboard.JustDown(this.wasd.H),
          lights: Phaser.Input.Keyboard.JustDown(this.wasd.L),
          reload: Phaser.Input.Keyboard.JustDown(this.wasd.R),
          nextWeapon: false,
          prevWeapon: false,
        },
      };

      // Send via network
      if ((window as any).sendInput) {
        (window as any).sendInput(input);
      }
    }
  }

  syncPosition() {
    if (!this.playerContainer) return;

    if (!this.lastSyncTime || Date.now() - this.lastSyncTime > 100) {
      this.lastSyncTime = Date.now();

      this.gameStore.currentCharacter.position = {
        x: this.playerContainer.x,
        y: this.playerContainer.y,
      };
      this.gameStore.currentCharacter.rotation = this.playerContainer.rotation;
      const body = this.playerContainer.body as Phaser.Physics.Arcade.Body;
      (this.gameStore.currentCharacter as any).velocity = { x: body.velocity.x, y: body.velocity.y };
    }
  }
}

export function GameCanvas() {
  const canvasRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const store = useGameStore();
  const character = store.currentCharacter;

  useEffect(() => {
    if (!canvasRef.current || !character) return;
    sceneStore = store;

    const config: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO,
      parent: canvasRef.current,
      width: window.innerWidth,
      height: window.innerHeight,
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      physics: {
        default: 'arcade',
        arcade: {
          debug: false,
          gravity: { x: 0, y: 0 },
        },
      },
      scene: [GameScene],
      render: {
        antialias: false,
        pixelArt: true,
        roundPixels: true,
      },
      fps: {
        target: 60,
        forceSetTimeOut: false,
      },
    };

    gameRef.current = new Phaser.Game(config);

    // Expose sendInput globally for scene
    (window as any).sendInput = (input: any) => {
      sendInput(input);
    };

    return () => {
      gameRef.current?.destroy(true);
      gameRef.current = null;
      (window as any).sendInput = undefined;
    };
  }, [character]);

  return <div id="game-canvas" ref={canvasRef} style={{ width: '100%', height: '100%' }} />;
}
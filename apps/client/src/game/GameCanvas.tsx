// Game Canvas - Phaser Game Integration

import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { useGameStore } from '../stores/gameStore';
import { sendInput, sendShoot } from '../network/colyseusClient';
import { modelFor } from '../ui/AuthShell';
import {
  buildIsoCity,
  characterDef,
  createIsoCharacterAnims,
  depthAt,
  keyFor,
  preloadIsoCity,
  TILE_H,
  TILE_W,
  type TileKind,
} from './isoCity';

// Handed to the scene before the Phaser game is constructed. Phaser's scene
// manager boots asynchronously, so the component cannot call scene.init() itself.
let sceneStore: any = null;

class GameScene extends Phaser.Scene {
  private gameStore: any;
  private playerSprite: Phaser.GameObjects.Sprite | null = null;
  private playerSheet = 'apple';
  private facing: 'south' | 'north' | 'east' | 'west' = 'south';
  private aimAngle = 0;
  private lastShot = 0;
  private lastHealth = 100;
  private wasDead = false;
  private playerTint = 0xffffff;
  private reloading = false;
  private charCols = 9;
  private gunSprite: Phaser.GameObjects.Sprite | null = null;
  private cityTiles: TileKind[] = [];
  private cityBlocked: Uint8Array = new Uint8Array(0);
  private cityGrid = 40;
  private citySpawn = { x: 0, y: 0 };
  private minimapBase: HTMLCanvasElement | null = null;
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
    preloadIsoCity(this);
  }

  create() {
    // Setup camera
    this.camera = this.cameras.main;
    this.camera.setBackgroundColor('#8fc7e8');
    this.camera.setZoom(1.8);

    // Isometric city from the Pogi City pack
    const city = buildIsoCity(this);
    this.cityTiles = city.tiles;
    this.cityBlocked = city.blocked;
    this.cityGrid = city.grid;
    this.citySpawn = city.spawn;
    this.physics.world.setBounds(
      city.bounds.x + TILE_W,
      city.bounds.y + TILE_H,
      city.bounds.width - TILE_W * 2,
      city.bounds.height - TILE_H * 2,
    );
    this.cameras.main.setBounds(city.bounds.x, city.bounds.y, city.bounds.width, city.bounds.height);

    // Aim reticle + pistol texture must exist before the player sprite
    this.createGunTexture();
    this.createCrosshair();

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

    // Aim reticle, pistol sprite and hidden OS cursor
    this.createGunTexture();
    this.createCrosshair();
    this.gameStore.setWeapon('Pistole', 12);

    // Listen for store updates
    this.setupStoreListeners();

    (window as any).__scene = this; // debug handle for tooling
    console.log('Game scene created');
  }

  createAnimations() {
    createIsoCharacterAnims(this);
  }

  /** Row order of the walk sheets: south, west, east, north. */
  private static readonly FACING_ROW: Record<'south' | 'north' | 'east' | 'west', number> = {
    south: 0,
    west: 1,
    east: 2,
    north: 3,
  };
  private static readonly CHAR_HEIGHT = 44; // world px a standing character should be tall (one tile)

  createGunTexture() {
    if (this.textures.exists('pistol')) return;
    const g = this.add.graphics();
    g.fillStyle(0x2f343d, 1);
    g.fillRect(0, 4, 16, 5); // slide
    g.fillStyle(0x434a55, 1);
    g.fillRect(2, 9, 6, 5); // grip
    g.fillStyle(0x14181d, 1);
    g.fillRect(15, 5, 4, 3); // muzzle
    g.generateTexture('pistol', 20, 15);
    g.destroy();
  }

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
    const originY = this.playerContainer.y - 26;
    const angle = Math.atan2(world.y - originY, world.x - originX);
    this.aimAngle = angle;

    const deg = Phaser.Math.RadToDeg(angle);
    if (deg > 45 && deg <= 135) this.facing = 'south';
    else if (deg > 135 || deg <= -135) this.facing = 'west';
    else if (deg > -135 && deg <= -45) this.facing = 'north';
    else this.facing = 'east';

    if (this.gunSprite && this.playerContainer) {
      const handX = Math.cos(angle) * 9;
      const handY = -26 + Math.sin(angle) * 6;
      this.gunSprite.setPosition(handX, handY);
      this.gunSprite.setRotation(angle);
      this.gunSprite.setFlipY(Math.cos(angle) < 0);
      // when aiming away from the camera the pistol belongs behind the body
      this.gunSprite.setDepth(this.facing === 'north' ? -1 : 1);
    }

    if (this.gameStore.currentCharacter) {
      this.gameStore.currentCharacter.aimDirection = { x: Math.cos(angle), y: Math.sin(angle) };
    }
  }

  tryShoot() {
    if (this.reloading || !this.playerContainer || this.wasDead) return;
    if (this.time.now - this.lastShot < 115) return;
    this.lastShot = this.time.now;

    const ammo = useGameStore.getState().ammo;
    if (ammo <= 0) {
      this.startReload();
      return;
    }
    this.gameStore.setAmmo(ammo - 1);

    // the server spawns the bullet at ITS position, so the angle has to be
    // measured from the authoritative position - measuring from the locally
    // predicted one makes centre hits miss by the prediction gap
    const live = useGameStore.getState();
    const me = live.playerId ? live.players.get(live.playerId) : undefined;
    const origin = me?.position ?? { x: this.playerContainer!.x, y: this.playerContainer!.y };
    const target = this.cameras.main.getWorldPoint(this.input.activePointer.x, this.input.activePointer.y);
    const angle = Math.atan2(target.y - origin.y, target.x - origin.x);
    this.aimAngle = angle;

    this.spawnShot();
    sendShoot(angle);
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
    const py = this.playerContainer!.y - 26;
    const mx = px + Math.cos(this.aimAngle) * 26;
    const my = py + Math.sin(this.aimAngle) * 26;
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

    // a character saved outside the iso map (older world) starts at the spawn
    // a saved position on a road tile (or outside the map) would put the player
    // inside a parked car - drop those on the sidewalk spawn instead
    const a = player.position.x / (TILE_W / 2);
    const b = (player.position.y + (this.cityGrid * TILE_H) / 2) / (TILE_H / 2);
    const tileX = Math.round((a + b) / 2);
    const tileY = Math.round((b - a) / 2);
    const inBounds =
      tileX >= 0 && tileX < this.cityGrid && tileY >= 0 && tileY < this.cityGrid && Math.abs(player.position.x) < 1210;
    const kind = inBounds ? this.cityTiles[tileY * this.cityGrid + tileX] : 1;
    const start = inBounds && kind !== 1 ? player.position : this.citySpawn;

    this.playerContainer = this.add.container(start.x, start.y);
    this.playerContainer.setDepth(depthAt(start.x, start.y) + 40); // actors draw over a car on the same tile

    const model = modelFor(this.gameStore.currentCharacter?.appearance?.skinId);
    const char = characterDef(model.charId);
    this.playerSheet = char.id;
    this.charCols = char.frames;

    const charScale = GameScene.CHAR_HEIGHT / (char.artHeight ?? char.frameH);
    this.playerSprite = this.add.sprite(0, 0, keyFor.character(char.id), 0).setOrigin(0.5, 1);
    this.playerSprite.setScale(charScale);
    this.playerTint = model.tint;
    if (model.tint !== 0xffffff) this.playerSprite.setTint(model.tint);
    this.playerContainer.add(this.playerSprite);

    this.gunSprite = this.add.sprite(10, -26, 'pistol').setOrigin(0.15, 0.5).setDepth(1);
    this.playerContainer.add(this.gunSprite);

    const headY = -GameScene.CHAR_HEIGHT - 10;

    const nameText = this.add.text(0, headY - 12, player.characterName, {
      fontSize: '12px',
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 3,
      fontFamily: 'Arial',
    }).setOrigin(0.5);
    this.playerContainer.add(nameText);

    const healthBarBg = this.add.graphics();
    healthBarBg.fillStyle(0x000000, 0.8);
    healthBarBg.fillRect(-30, headY, 60, 6);
    this.playerContainer.add(healthBarBg);

    const healthBar = this.add.graphics();
    healthBar.fillStyle(0x00ff00);
    healthBar.fillRect(-28, headY + 2, 56 * (player.health / 100), 2);
    this.playerContainer.add(healthBar);
    this.playerContainer.setData('healthBar', healthBar);
    this.playerContainer.setData('healthBarBg', healthBarBg);

    this.physics.add.existing(this.playerContainer);
    const body = this.playerContainer.body as Phaser.Physics.Arcade.Body;
    body.setSize(30, 18);
    body.setOffset(-15, -18);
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
    this.playerContainer.setDepth(depthAt(this.playerContainer.x, this.playerContainer.y) + 40);

    // Update camera
    this.updateCamera();

    // Update minimap
    this.updateMinimap();

    // Update other players
    this.updateOtherPlayers();

    // Remote shots and damage feedback
    this.renderFx();
    this.updateCombatFeedback();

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

    // buildings block their footprint tiles; test each axis on its own so the
    // player slides along a wall instead of sticking
    const canStand = (wx: number, wy: number): boolean => {
      const a = wx / (TILE_W / 2);
      const b = (wy + (this.cityGrid * TILE_H) / 2) / (TILE_H / 2);
      const gx = Math.round((a + b) / 2);
      const gy = Math.round((b - a) / 2);
      if (gx < 0 || gy < 0 || gx >= this.cityGrid || gy >= this.cityGrid) return false;
      return this.cityBlocked[gy * this.cityGrid + gx] !== 1;
    };
    // test the actual destination (16px = body radius) instead of a fixed
    // look-ahead, otherwise the player slips a corner into a building
    const look = 16;
    if ((vx !== 0 || vy !== 0) && !canStand(this.playerContainer!.x + vx * look, this.playerContainer!.y + vy * look)) {
      if (vx !== 0 && !canStand(this.playerContainer!.x + vx * look, this.playerContainer!.y)) {
        vx = 0;
      } else if (vy !== 0 && !canStand(this.playerContainer!.x, this.playerContainer!.y + vy * look)) {
        vy = 0;
      } else {
        vx = 0;
        vy = 0;
      }
    }

    body.setVelocity(vx * speed, vy * speed);

    // The body always faces the cursor; the walk cycle plays while moving
    if (vx !== 0 || vy !== 0) {
      this.playerSprite!.play(`${this.playerSheet}-walk-${this.facing}`, true);
    } else {
      this.playerSprite!.stop();
      this.playerSprite!.setFrame(GameScene.FACING_ROW[this.facing] * this.charCols);
    }
    // Send input to server (throttled)
    this.sendInput(vx, vy);

    // reconcile: local prediction runs ahead of the server, but if the gap gets
    // large (respawn, wrong spawn point) snap to the authoritative position
    const live = useGameStore.getState();
    const me = live.players.get(live.playerId ?? '');
    if (me && me.position) {
      const gap = Math.hypot(me.position.x - this.playerContainer!.x, me.position.y - this.playerContainer!.y);
      if (gap > 160) {
        this.playerContainer!.setPosition(me.position.x, me.position.y);
        body.reset(me.position.x, me.position.y);
      } else if (gap > 4) {
        // soft correction: prediction drifts from the server, ease back so
        // aiming, hits and the camera all agree on one position
        const pull = gap > 60 ? 0.25 : 0.12;
        this.playerContainer!.x += (me.position.x - this.playerContainer!.x) * pull;
        this.playerContainer!.y += (me.position.y - this.playerContainer!.y) * pull;
      }
    }
  }

  updateCamera() {
    if (!this.camera) return;

    const player = this.gameStore.currentCharacter;
    if (!player) return;

    // Dynamic zoom based on speed
    const body = this.playerContainer!.body as Phaser.Physics.Arcade.Body;
    const speed = Math.sqrt(body.velocity.x ** 2 + body.velocity.y ** 2);
    const targetZoom = Phaser.Math.Clamp(1.8 + speed / 4000, 1.8, 2.0);
    this.camera.zoom = Phaser.Math.Linear(this.camera.zoom, targetZoom, 0.05);
  }

  updateMinimap() {
    if (!this.minimapCtx || !this.minimapCanvas) return;

    const canvas = this.minimapCanvas;
    const ctx = this.minimapCtx;
    const player = this.gameStore.currentCharacter;
    if (!player) return;

    // static city grid rendered once, then blitted with the live markers
    if (!this.minimapBase) {
      const base = document.createElement('canvas');
      base.width = this.cityGrid;
      base.height = this.cityGrid;
      const bctx = base.getContext('2d');
      if (!bctx) return;
      const colors: Record<number, string> = { 0: '#4b6b34', 1: '#3b3f45', 2: '#b9b3a3' };
      for (let gy = 0; gy < this.cityGrid; gy += 1) {
        for (let gx = 0; gx < this.cityGrid; gx += 1) {
          bctx.fillStyle = colors[this.cityTiles[gy * this.cityGrid + gx]] ?? '#4b6b34';
          bctx.fillRect(gx, gy, 1, 1);
        }
      }
      this.minimapBase = base;
    }

    const size = canvas.width;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(this.minimapBase, 0, 0, size, size);

    // world px -> grid coords -> minimap px
    const halfW = TILE_W / 2;
    const halfH = TILE_H / 2;
    const toMini = (x: number, y: number) => {
      const a = x / halfW;
      const b = (y + (this.cityGrid * TILE_H) / 2) / halfH;
      const gx = (a + b) / 2;
      const gy = (b - a) / 2;
      return { x: (gx / this.cityGrid) * size, y: (gy / this.cityGrid) * size };
    };

    const p = toMini(player.position.x, player.position.y);
    ctx.fillStyle = '#ff5a1f';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,140,80,0.9)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 6.5, 0, Math.PI * 2);
    ctx.stroke();

    this.otherPlayers.forEach((container: Phaser.GameObjects.Container) => {
      const op = toMini(container.x, container.y);
      ctx.fillStyle = '#59b6ff';
      ctx.beginPath();
      ctx.arc(op.x, op.y, 3, 0, Math.PI * 2);
      ctx.fill();
    });

    this.vehicles.forEach((container: Phaser.GameObjects.Container) => {
      const vp = toMini(container.x, container.y);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(vp.x - 1.5, vp.y - 1.5, 3, 3);
    });
  }

  /** Combat effects the server pushed: tracers, impacts, hit confirmation. */
  renderFx() {
    const live = useGameStore.getState();
    const events = live.pendingFx;
    if (!events.length) return;
    live.clearFx();

    for (const fx of events) {
      if (fx.kind === 'shot') {
        const dist = Phaser.Math.Distance.Between(fx.x0, fx.y0, fx.x1, fx.y1);
        const angle = Math.atan2(fx.y1 - fx.y0, fx.x1 - fx.x0);
        const midX = (fx.x0 + fx.x1) / 2;
        const midY = (fx.y0 + fx.y1) / 2;
        const depth = depthAt(midX, midY) + 60;

        const tracer = this.add
          .rectangle(midX, midY - 22, Math.max(dist, 14), 2, 0xffe08a, 0.9)
          .setRotation(angle)
          .setDepth(depth);
        this.tweens.add({ targets: tracer, alpha: 0, duration: 130, onComplete: () => tracer.destroy() });

        const flash = this.add.circle(fx.x0, fx.y0 - 22, 5, 0xffe9a3, 0.9).setDepth(depth + 1);
        this.tweens.add({ targets: flash, alpha: 0, scale: 1.8, duration: 120, onComplete: () => flash.destroy() });
        continue;
      }

      if (fx.kind === 'impact') {
        const depth = depthAt(fx.x, fx.y) + 62;
        const color = fx.hitId ? 0xff5a5a : 0xfff1b8;
        const spark = this.add.circle(fx.x, fx.y - 22, 4, color, 0.95).setDepth(depth);
        this.tweens.add({ targets: spark, alpha: 0, scale: 2.4, duration: 170, onComplete: () => spark.destroy() });
        continue;
      }

      // hit confirmed: white cross at the victim plus a floating damage number
      const victim = live.players.get(fx.victimId);
      if (!victim) continue;
      const vx = victim.position.x;
      const vy = victim.position.y - 44;
      const depth = depthAt(victim.position.x, victim.position.y) + 70;

      const cross = this.add.text(vx, vy, '✕', {
        fontSize: fx.headshot ? '22px' : '16px',
        color: fx.headshot ? '#ff3b30' : '#ffffff',
        stroke: '#000000',
        strokeThickness: 3,
        fontFamily: 'Arial',
      }).setOrigin(0.5).setDepth(depth).setScale(0.6);
      this.tweens.add({
        targets: cross,
        alpha: 0,
        scale: 1.25,
        duration: 260,
        onComplete: () => cross.destroy(),
      });

      const dmg = this.add.text(vx + 16, vy - 6, `-${fx.damage}${fx.headshot ? ' KOPF' : ''}`, {
        fontSize: '13px',
        color: fx.headshot ? '#ff7a5c' : '#ffd76e',
        stroke: '#000000',
        strokeThickness: 3,
        fontFamily: 'Arial',
      }).setOrigin(0.5).setDepth(depth);
      this.tweens.add({
        targets: dmg,
        y: vy - 34,
        alpha: 0,
        duration: 620,
        onComplete: () => dmg.destroy(),
      });
    }
  }

  /** Red flash + grey sprite while the server says we are down. */
  updateCombatFeedback() {
    const live = useGameStore.getState();
    const me = live.players.get(live.playerId ?? '');
    if (!me) return;

    const hp = typeof me.health === 'number' ? me.health : 100;
    if (hp < this.lastHealth) {
      this.cameras.main.flash(150, 170, 25, 25);
      this.cameras.main.shake(90, 0.004);
    }
    this.lastHealth = hp;

    const dead = !!me.dead;
    if (dead !== this.wasDead) {
      this.wasDead = dead;
      if (this.playerSprite) {
        if (dead) this.playerSprite.setTint(0x777777);
        else this.playerSprite.setTint(this.playerTint);
      }
    }
  }

  updateOtherPlayers() {
    const live = useGameStore.getState();
    const players = live.players;
    const currentId = live.playerId;

    players.forEach((p: any, id: string) => {
      if (id === currentId) return;
      if (!p.position || !Number.isFinite(p.position.x) || !Number.isFinite(p.position.y)) return;
      if (Math.abs(p.position.x) > 5000 || Math.abs(p.position.y) > 5000) return;

      let container = this.otherPlayers.get(id);
      if (!container) {
        container = this.add.container(p.position.x, p.position.y);
        container.setDepth(depthAt(p.position.x, p.position.y) + 40);

        const otherModel = modelFor(p.appearance?.skinId ?? p.skinId);
        const otherChar = characterDef(otherModel.charId);
        const sprite = this.add.sprite(0, 0, keyFor.character(otherChar.id), 0).setOrigin(0.5, 1);
        sprite.setScale(GameScene.CHAR_HEIGHT / (otherChar.artHeight ?? otherChar.frameH));
        container.add(sprite);
        container.setData('sprite', sprite);
        container.setData('charId', otherChar.id);

        const bar = this.add.graphics();
        container.setData('hpBar', bar);
        container.add(bar);

        const nameText = this.add.text(0, -GameScene.CHAR_HEIGHT - 12, p.characterName || 'Spieler', {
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
      container.x = Phaser.Math.Linear(container.x, p.position.x, 0.25);
      container.y = Phaser.Math.Linear(container.y, p.position.y, 0.25);
      container.setDepth(depthAt(container.x, container.y) + 40);
      container.rotation = 0;

      const hpBar = container.getData('hpBar') as Phaser.GameObjects.Graphics | undefined;
      if (hpBar) {
        const hp = Math.max(0, Math.min(100, typeof p.health === 'number' ? p.health : 100));
        hpBar.clear();
        hpBar.fillStyle(0x000000, 0.75);
        hpBar.fillRect(-22, -GameScene.CHAR_HEIGHT - 8, 44, 4);
        hpBar.fillStyle(hp > 60 ? 0x53d769 : hp > 30 ? 0xffcc00 : 0xff3b30, 1);
        hpBar.fillRect(-22, -GameScene.CHAR_HEIGHT - 8, (44 * hp) / 100, 4);
      }

      const sprite = container.getData('sprite') as Phaser.GameObjects.Sprite | undefined;
      if (sprite) {
        sprite.setTint(p.dead ? 0x777777 : 0xffffff);
        if (Math.abs(dx) + Math.abs(dy) > 1.5) {
          const dir: 'south' | 'north' | 'east' | 'west' =
            Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'east' : 'west') : dy > 0 ? 'south' : 'north';
          sprite.play(`${container.getData('charId')}-walk-${dir}`, true);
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
      container.setDepth(depthAt(container.x, container.y) + 40);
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
    (window as any).__game = gameRef.current;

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
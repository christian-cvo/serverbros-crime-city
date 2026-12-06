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
    // Kenney Mini renders (Blender -> PNG): city kit
    const CITY = [
      'wall-shop', 'wall-corner-shop', 'window-shop', 'door-shop',
      'wall-arena', 'wall-corner-arena', 'gate-arena',
      'building-a', 'building-b', 'building-c', 'wood-frame', 'platform-metal',
      'statue', 'banner', 'column-arena', 'bench', 'steps', 'rail-high', 'obstacle',
      'pallet', 'shelf', 'freezer', 'gacha', 'crate-return', 'table', 'chair',
      'tree-high', 'plant', 'rocks', 'grass', 'car',
      'floor-concrete', 'floor-wood', 'crate', 'barrel', 'fence',
    ];
    for (const key of CITY) {
      const folder = ['floor-concrete', 'floor-wood', 'crate', 'barrel', 'fence'].includes(key) ? 'props' : 'city';
      this.load.image(key, `/assets/${folder}/${key}.png`);
    }
    const model = modelFor(this.gameStore?.currentCharacter?.appearance?.skinId);
    this.load.image('player-character', `/assets/characters/${model.file}.png`);

    // Load placeholder assets
    this.load.image('player', 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjQiIGhlaWdodD0iNjQiIHZpZXdCb3g9IjAgMCA2NCA2NCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPGNpcmNsZSBjeD0iMzIiIGN5PSIyMCIgcj0iMTIiIGZpbGw9IiNmZjY2MDAiLz4KPGVsbGlwc2UgY3g9IjMyIiBjeT0iNDQiIHJ4PSIxOCIgcnk9IjEyIiBmaWxsPSIjZmY2NjAwIi8+Cjwvc3ZnPg==');
    this.load.image('vehicle', 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTI4IiBoZWlnaHQ9IjY0IiB2aWV3Qm94PSIwIDAgMTI4IDY0IiBmaWxsPSJub25lIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPgo8cmVjdCB3aWR0aD0iMTI4IiBoZWlnaHQ9IjQwIiByeD0iOCIgZmlsbD0iI2ZmNjYwMCIvPgo8Y2lyY2xlIGN4PSIyNCIgY3k9IjQwIiByPSI4IiBmaWxsPSIjMzMzIi8+CjxjaXJjbGUgY3g9IjEwNCIgY3k9IjQwIiByPSI4IiBmaWxsPSIjMzMzIi8+Cjwvc3ZnPg==');
    this.load.image('road', 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTI4IiBoZWlnaHQ9IjEyOCIgdmlld0JveD0iMCAwIDEyOCAxMjgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxyZWN0IHdpZHRoPSIxMjgiIGhlaWdodD0iMTI4IiBmaWxsPSIjMjIyIi8+CjxyZWN0IHg9IjU0IiB5PSIwIiB3aWR0aD0iMjAiIGhlaWdodD0iMTI4IiBmaWxsPSIjMzMzIi8+CjxyZWN0IHg9IjU0IiB5PSIwIiB3aWR0aD0iMjAiIGhlaWdodD0iMTI4IiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMC4yIi8+PC9zdmc+');
    this.load.image('building', 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTI4IiBoZWlnaHQ9IjEyOCIgdmlld0JveD0iMCAwIDEyOCAxMjgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxyZWN0IHdpZHRoPSIxMjgiIGhlaWdodD0iMTI4IiBmaWxsPSIjMzMzIi8+CjxyZWN0IHg9IjE2IiB5PSIxNiIgd2lkdGg9Ijk2IiBoZWlnaHQ9Ijk2IiBmaWxsPSIjNDQ0Ii8+CjxyZWN0IHg9IjI0IiB5PSIyNCIgd2lkdGg9IjIwIiBoZWlnaHQ9IjIwIiBmaWxsPSIjNjY2Ii8+CjxyZWN0IHg9Ijg0IiB5PSIyNCIgd2lkdGg9IjIwIiBoZWlnaHQ9IjIwIiBmaWxsPSIjNjY2Ii8+CjxyZWN0IHg9IjI0IiB5PSI4NCIgd2lkdGg9IjIwIiBoZWlnaHQ9IjIwIiBmaWxsPSIjNjY2Ii8+CjxyZWN0IHg9Ijg0IiB5PSI4NCIgd2lkdGg9IjIwIiBoZWlnaHQ9IjIwIiBmaWxsPSIjNjY2Ii8+PC9zdmc+');
  }

  create() {
    // Setup camera
    this.camera = this.cameras.main;
    this.camera.setBackgroundColor('#7fb6d9');
    this.camera.setZoom(1);

    // Create world bounds
    this.physics.world.setBounds(-4096, -4096, 8192, 8192);

    // Create simple tilemap background
    this.createBackground();

    // Create player
    this.createPlayer();

    // Setup input
    this.setupInput();

    // Setup camera follow
    this.camera.startFollow(this.playerContainer!, true, 0.1, 0.1);
    this.camera.setDeadzone(100, 100);

    // Setup minimap
    this.setupMinimap();

    // Listen for store updates
    this.setupStoreListeners();

    (window as any).__scene = this; // debug handle for tooling
    console.log('Game scene created');
  }

  createBackground() {
    // Bright low-poly city: 6x6 blocks, wide roads, sidewalks, props and cars.
    // Ground is drawn with Graphics (a huge TileSprite allocates a canvas texture
    // per sprite, which breaks on WebGL), everything above y is a real sprite.
    const PITCH = 790;
    const BLOCK = 530;
    const HALF = 3;
    const DEPTH = 8000; // sprites sort by world y inside this band
    const rand = new Phaser.Math.RandomDataGenerator(['serverbro-city-01']);

    const ground = this.add.graphics();
    ground.setDepth(-1000);

    // asphalt
    ground.fillStyle(0x7d848f, 1);
    ground.fillRect(-4096, -4096, 8192, 8192);

    // lane markings along the street grid
    ground.lineStyle(6, 0xf1eee2, 0.9);
    for (let i = -HALF; i <= HALF; i++) {
      const line = i * PITCH;
      for (let t = -HALF * PITCH; t < HALF * PITCH; t += 120) {
        if (Math.abs(t % PITCH) < 110) continue;
        ground.lineBetween(line, t, line, t + 62);
        ground.lineBetween(t, line, t + 62, line);
      }
    }

    // crosswalks on every intersection
    ground.fillStyle(0xeceae0, 0.95);
    for (let ix = -HALF; ix <= HALF; ix++) {
      for (let iy = -HALF; iy <= HALF; iy++) {
        const cx = ix * PITCH;
        const cy = iy * PITCH;
        for (let s = -3; s <= 3; s++) {
          ground.fillRect(cx + s * 26 - 9, cy - 96, 18, 74); // vertical crossing
          ground.fillRect(cx - 96, cy + s * 26 - 9, 74, 18); // horizontal crossing
        }
      }
    }

    const buildingKeys = ['wall-shop', 'window-shop', 'door-shop', 'wall-corner-shop', 'wall-shop', 'building-a'];
    const propKeys: { key: string; scale: number }[] = [
      { key: 'bench', scale: 0.20 },
      { key: 'crate', scale: 0.16 },
      { key: 'barrel', scale: 0.16 },
      { key: 'plant', scale: 0.18 },
      { key: 'tree-high', scale: 0.26 },
      { key: 'gacha', scale: 0.16 },
      { key: 'freezer', scale: 0.18 },
      { key: 'pallet', scale: 0.18 },
      { key: 'rocks', scale: 0.16 },
      { key: 'table', scale: 0.16 },
      { key: 'chair', scale: 0.14 },
      { key: 'crate-return', scale: 0.16 },
    ];

    for (let bx = -HALF; bx < HALF; bx++) {
      for (let by = -HALF; by < HALF; by++) {
        const cx = bx * PITCH + PITCH / 2;
        const cy = by * PITCH + PITCH / 2;

        // sidewalk slab
        ground.fillStyle(0xb7bec6, 1);
        ground.fillRect(cx - BLOCK / 2 - 40, cy - BLOCK / 2 - 40, BLOCK + 80, BLOCK + 80);

        const isPark = rand.frac() < 0.16;

        // lot surface
        ground.fillStyle(isPark ? 0x9dd08a : 0xd2ccc0, 1);
        ground.fillRect(cx - BLOCK / 2, cy - BLOCK / 2, BLOCK, BLOCK);

        if (isPark) {
          for (let i = 0; i < 4; i++) {
            const treeX = cx - BLOCK / 2 + 90 + rand.between(0, BLOCK - 180);
            const treeY = cy - BLOCK / 2 + 110 + rand.between(0, BLOCK - 210);
            this.add
              .image(treeX, treeY, 'tree-high')
              .setOrigin(0.5, 1)
              .setScale(0.30 + rand.frac() * 0.12)
              .setDepth(DEPTH + treeY);
          }
          continue;
        }

        // buildings inside the lot
        const count = rand.between(2, 4);
        for (let i = 0; i < count; i++) {
          const key = buildingKeys[rand.between(0, buildingKeys.length - 1)];
          const bw = rand.between(190, 330);
          const x = cx - BLOCK / 2 + rand.between(80, BLOCK - 80);
          const y = cy - BLOCK / 2 + rand.between(140, BLOCK - 30);
          this.add
            .image(x, y, key)
            .setOrigin(0.5, 1)
            .setScale(bw / 512)
            .setDepth(DEPTH + y);
        }

        // a tree on the sidewalk now and then
        if (rand.frac() < 0.55) {
          const tx = cx - BLOCK / 2 - 10 + rand.between(0, BLOCK + 20);
          const ty = cy + (rand.frac() < 0.5 ? -1 : 1) * (BLOCK / 2 + 26);
          this.add.image(tx, ty, 'tree-high').setOrigin(0.5, 1).setScale(0.22).setDepth(DEPTH + ty);
        }

        // street furniture around the block
        const propCount = rand.between(2, 5);
        for (let i = 0; i < propCount; i++) {
          const prop = propKeys[rand.between(0, propKeys.length - 1)];
          const onEdge = rand.frac() < 0.6;
          const x = onEdge
            ? cx + (rand.frac() < 0.5 ? -1 : 1) * (BLOCK / 2 - 24)
            : cx - BLOCK / 2 + rand.between(40, BLOCK - 40);
          const y = onEdge
            ? cy - BLOCK / 2 + rand.between(40, BLOCK - 40)
            : cy + (rand.frac() < 0.5 ? -1 : 1) * (BLOCK / 2 - 12);
          this.add
            .image(x, y, prop.key)
            .setOrigin(0.5, 1)
            .setScale(prop.scale)
            .setDepth(DEPTH + y);
        }
      }
    }

    // parked cars along the roads
    for (let i = 0; i < 16; i++) {
      const alongX = rand.frac() < 0.5;
      const lane = rand.between(-HALF, HALF - 1) * PITCH + PITCH / 2;
      const offset = rand.between(-HALF * PITCH, HALF * PITCH);
      const x = alongX ? offset : lane + 190;
      const y = alongX ? lane + 190 : offset;
      const car = this.add.image(x, y, 'car').setOrigin(0.5, 1).setScale(0.22).setDepth(DEPTH + y);
      if (!alongX) car.setRotation(Math.PI / 2);
    }
  }

  createPlayer() {
    const player = this.gameStore.currentCharacter;
    if (!player) return;

    this.playerContainer = this.add.container(player.position.x, player.position.y);
    this.playerContainer.setDepth(8000 + player.position.y);

    // Player sprite
    const key = this.textures.exists('player-character') ? 'player-character' : 'player';
    this.playerSprite = this.add.sprite(0, 0, key);
    if (key === 'player-character') {
      this.playerSprite.setDisplaySize(78, 78);
    } else {
      this.playerSprite.setScale(0.5);
    }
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
    body.setSize(32, 32);
    body.setOffset(-16, -16);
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

    // Update rotation to face movement direction
    if (vx !== 0 || vy !== 0) {
      const angle = Math.atan2(vy, vx);
      this.playerContainer!.rotation = angle;
      this.playerSprite!.rotation = -angle; // Counter-rotate sprite to keep upright

      // Update aim direction
      this.gameStore.currentCharacter.aimDirection = { x: Math.cos(angle), y: Math.sin(angle) };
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
    const targetZoom = Phaser.Math.Clamp(1 + speed / 1000, 1, 1.5);
    this.camera.zoom = Phaser.Math.Linear(this.camera.zoom, targetZoom, 0.05);
  }

  updateMinimap() {
    if (!this.minimapCtx || !this.minimapCanvas) return;

    const ctx = this.minimapCtx;
    const canvas = this.minimapCanvas;
    const player = this.gameStore.currentCharacter;
    if (!player) return;

    // Clear
    ctx.fillStyle = '#0a0a0a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw world border
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);

    // World to minimap coordinates
    const worldToMini = (x: number, y: number) => ({
      x: ((x + 4096) / 8192) * (canvas.width - 4) + 2,
      y: ((y + 4096) / 8192) * (canvas.height - 4) + 2,
    });

    // Draw player
    const p = worldToMini(player.position.x, player.position.y);
    ctx.fillStyle = '#ff6600';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fill();

    // Draw player direction
    ctx.strokeStyle = '#ff6600';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(
      p.x + Math.cos(this.playerContainer!.rotation) * 10,
      p.y + Math.sin(this.playerContainer!.rotation) * 10
    );
    ctx.stroke();

    // Draw other players
    this.otherPlayers.forEach((container: Phaser.GameObjects.Container, _id: string) => {
      const op = worldToMini(container.x, container.y);
      ctx.fillStyle = '#00aaff';
      ctx.beginPath();
      ctx.arc(op.x, op.y, 3, 0, Math.PI * 2);
      ctx.fill();
    });

    // Draw vehicles
    this.vehicles.forEach((container: Phaser.GameObjects.Container, _id: string) => {
      const v = worldToMini(container.x, container.y);
      ctx.fillStyle = '#ffaa00';
      ctx.fillRect(v.x - 4, v.y - 2, 8, 4);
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

        const sprite = this.add.sprite(0, 0, 'player');
        sprite.setScale(0.5);
        container.add(sprite);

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
      container.x = Phaser.Math.Linear(container.x, p.position.x, 0.2);
      container.y = Phaser.Math.Linear(container.y, p.position.y, 0.2);
      container.setDepth(8000 + container.y);
      container.rotation = p.aimDirection ? Math.atan2(p.aimDirection.y, p.aimDirection.x) : 0;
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

        const sprite = this.add.sprite(0, 0, 'vehicle');
        sprite.setScale(0.5);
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
        antialias: true,
        pixelArt: false,
        roundPixels: false,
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
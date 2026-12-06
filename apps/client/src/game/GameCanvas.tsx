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
    // Kenney Mini renders (Blender -> PNG) used for ground, buildings and props
    const PROPS = [
      'floor-concrete', 'floor-wood', 'wall', 'wall-corner', 'wall-window', 'wall-door',
      'bench', 'fence', 'crate', 'rail', 'mannequin', 'shopping-cart', 'column',
      'plant', 'tree', 'barrel', 'wood-structure',
    ];
    for (const prop of PROPS) {
      this.load.image(prop, `/assets/props/${prop}.png`);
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
    this.camera.setBackgroundColor('#1a1a2e');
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

    console.log('Game scene created');
  }

  createBackground() {

    // concrete ground across the whole play area
    const ground = this.add.tileSprite(-4096, -4096, 8192, 8192, 'floor-concrete');
    ground.setOrigin(0, 0);
    ground.setDepth(-1000);
    ground.setTint(0x2b3038);

    // main street running east-west through the spawn point
    const street = this.add.tileSprite(-4096, 960, 8192, 600, 'floor-concrete');
    street.setOrigin(0, 0);
    street.setDepth(-990);
    street.setTint(0x1d2229);

    // sidewalk edges
    for (const y of [930, 1552]) {
      const kerb = this.add.tileSprite(-4096, y, 8192, 18, 'floor-concrete');
      kerb.setOrigin(0, 0).setDepth(-985).setTint(0x3a424d);
    }

    // building line along the north side of the street
    const facade = ['wall', 'wall-window', 'wall', 'wall-door', 'wall-window', 'wall-corner'];
    for (let i = 0; i < 26; i++) {
      const x = -3300 + i * 256;
      const key = facade[i % facade.length];
      const base = this.add.image(x, 900, key);
      base.setOrigin(0.5, 1).setScale(0.62).setDepth(-500);
      base.setTint(0x5a636e);
      // shop interior floor peeking through every window block
      if (key === 'wall-window' || key === 'wall-door') {
        const floor = this.add.image(x, 900, 'floor-wood');
        floor.setOrigin(0.5, 1).setScale(0.44).setDepth(-501).setTint(0x3c4149);
      }
    }

    // scattered street furniture, deterministic so every visit looks the same
    const rand = new Phaser.Math.RandomDataGenerator(['crime-city-block']);
    const props: { key: string; count: number; scale: number; tint: number; depth: number }[] = [
      { key: 'bench', count: 6, scale: 0.34, tint: 0x8a939c, depth: 5 },
      { key: 'crate', count: 7, scale: 0.28, tint: 0x8e8578, depth: 5 },
      { key: 'barrel', count: 5, scale: 0.26, tint: 0x9a8f80, depth: 5 },
      { key: 'plant', count: 5, scale: 0.30, tint: 0x6f7c6a, depth: 4 },
      { key: 'fence', count: 4, scale: 0.42, tint: 0x757f89, depth: 4 },
      { key: 'shopping-cart', count: 3, scale: 0.24, tint: 0x8e969f, depth: 6 },
      { key: 'column', count: 4, scale: 0.36, tint: 0x77808a, depth: 4 },
    ];
    for (const spec of props) {
      for (let i = 0; i < spec.count; i++) {
        const x = rand.between(-2600, 2600);
        const y = rand.between(1000, 1520);
        const sprite = this.add.image(x, y, spec.key);
        sprite.setOrigin(0.5, 1).setScale(spec.scale).setTint(spec.tint).setDepth(spec.depth);
        sprite.setData('prop', true);
      }
    }

    // darker vignette-ish corners to keep the night mood
    const shade = this.add.graphics();
    shade.fillStyle(0x05070a, 0.35);
    shade.fillRect(-4096, -4096, 8192, 700);
    shade.setDepth(-900);
  }

  createPlayer() {
    const player = this.gameStore.currentCharacter;
    if (!player) return;

    this.playerContainer = this.add.container(player.position.x, player.position.y);
    this.playerContainer.setDepth(10);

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
        container.setDepth(10);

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
        container.setDepth(5);

        const sprite = this.add.sprite(0, 0, 'vehicle');
        sprite.setScale(0.5);
        container.add(sprite);

        this.vehicles.set(id, container);
      }

      container.x = Phaser.Math.Linear(container.x, v.position.x, 0.15);
      container.y = Phaser.Math.Linear(container.y, v.position.y, 0.15);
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
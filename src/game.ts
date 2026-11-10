import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { CyberAudio } from './audio';
import { createBrushedSteelTextures, createEnvironmentMap } from './textures';
import { CybertruckRig, createCybertruck } from './models/cybertruck';
import {
  AnimatedActor,
  createDivingPeacePods,
  createMarchingHippieGroup,
  createPeaceVan,
  createSkaterHippie,
  createSolarRaft,
} from './models/hippies';
import {
  CELL,
  GOAL_COLS,
  HALF_COLS,
  MAX_X,
  WorldStage,
  createWorldStage,
  rowToZ,
} from './models/world';
import { ParticleSystem } from './particles';

export type CameraMode = 'arcade' | 'chase' | 'isometric';
export type GameStatus = 'title' | 'playing' | 'paused' | 'dying' | 'gameover' | 'levelclear';

export interface HUDState {
  score: number;
  highScore: number;
  lives: number;
  level: number;
  dockedCount: number;
  batteryPct: number;
  hornReadyPct: number;
  cameraMode: CameraMode;
  status: GameStatus;
  bannerTitle: string;
  bannerSubtitle: string;
}

interface LaneData {
  row: number;
  z: number;
  type: 'road' | 'canal';
  baseSpeed: number;
  speed: number;
  wrapSpan: number; // wraps from -wrapSpan to +wrapSpan
  actors: AnimatedActor[];
}

type Direction = 'up' | 'down' | 'left' | 'right';

const STORAGE_KEY = 'cyber_frogger_highscore_v1';

export class CyberHopperGame {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private resizeObserver: ResizeObserver;

  public audio: CyberAudio;
  private particles: ParticleSystem;
  private world: WorldStage;
  private truck: CybertruckRig;

  private lanes: LaneData[] = [];
  private rafId = 0;
  private clock = new THREE.Clock();
  private elapsedTime = 0;

  // Game state
  public status: GameStatus = 'title';
  public cameraMode: CameraMode = 'arcade';
  private score = 0;
  private highScore = 0;
  private lives = 3;
  private level = 1;
  private highestRowThisLife = 0;
  private batteryTime = 45;
  private readonly maxBatteryTime = 45;

  // Player spatial & hop state
  private playerX = 0;
  private playerRow = 0;
  private hopActive = false;
  private hopTimer = 0;
  private readonly hopDuration = 0.135;
  private hopStartX = 0;
  private hopStartZ = rowToZ(0);
  private hopTargetX = 0;
  private hopTargetRow = 0;
  private targetYaw = 0;
  private currentYaw = 0;
  private queuedDir: Direction | null = null;

  // Special effects timers
  private deathTimer = 0;
  private deathReason: 'hippie' | 'water' | 'battery' = 'hippie';
  private levelClearTimer = 0;
  private wiperAnimTimer = 0;
  private hornCooldown = 0;
  private readonly hornMaxCooldown = 3.0;
  private cameraShake = 0;
  private bonusTimer = 5.0;

  private bannerTitle = 'CYBER HOPPER 3D';
  private bannerSubtitle = 'Dodge the Blue-Haired Hippies • Reach All 5 Superchargers';

  private onHUDUpdate?: (hud: HUDState) => void;

  // Smooth camera tracking vectors
  private camPosCurrent = new THREE.Vector3(0, 16, 22);
  private camLookCurrent = new THREE.Vector3(0, 0, 2);

  constructor(
    container: HTMLElement,
    options?: {
      muted?: boolean;
      cameraMode?: CameraMode;
      onHUDUpdate?: (hud: HUDState) => void;
    }
  ) {
    this.container = container;
    this.onHUDUpdate = options?.onHUDUpdate;
    if (options?.cameraMode) {
      this.cameraMode = options.cameraMode;
    }

    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) this.highScore = parseInt(saved, 10) || 0;
    } catch {
      // Ignore storage blocks inside cross-origin sandboxed iframes
    }

    this.audio = new CyberAudio(Boolean(options?.muted));

    // High-resolution WebGLRenderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.className = 'cyber-webgl-canvas';
    this.container.prepend(this.renderer.domElement);

    // Scene & twilight cyber sky
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b1324);
    this.scene.fog = new THREE.FogExp2(0x0b1324, 0.014);

    const envMap = createEnvironmentMap(this.renderer);
    this.scene.environment = envMap;

    // Camera
    const rect = this.container.getBoundingClientRect();
    const initW = Math.max(rect.width, 320);
    const initH = Math.max(rect.height, 240);
    this.camera = new THREE.PerspectiveCamera(45, initW / initH, 0.2, 140);

    // Lighting: Crisp Golden-Cyber Sun + Hemisphere Fill
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.85);
    this.scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xfff3db, 2.25);
    dirLight.position.set(14, 24, 16);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(2048, 2048);
    dirLight.shadow.camera.near = 2;
    dirLight.shadow.camera.far = 65;
    dirLight.shadow.camera.left = -20;
    dirLight.shadow.camera.right = 20;
    dirLight.shadow.camera.top = 20;
    dirLight.shadow.camera.bottom = -20;
    dirLight.shadow.bias = -0.0005;
    this.scene.add(dirLight);

    // Subtle cool rim light from Supercharger north side
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.75);
    rimLight.position.set(-12, 10, -18);
    this.scene.add(rimLight);

    // Build World & Cybertruck
    const maxAniso = Math.min(this.renderer.capabilities.getMaxAnisotropy(), 8);
    const steelTextures = createBrushedSteelTextures(maxAniso);

    this.world = createWorldStage(maxAniso, steelTextures);
    this.scene.add(this.world.group);

    this.truck = createCybertruck(steelTextures, true);
    this.scene.add(this.truck.root);

    this.particles = new ParticleSystem(this.scene);

    // Post-processing Composer with subtle Bloom on LEDs & Superchargers
    this.composer = new EffectComposer(this.renderer);
    const renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(renderPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(initW, initH),
      0.38,
      0.32,
      0.85
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // Build obstacle & raft lanes
    this.buildLanes();
    this.resetTruckPosition();
    this.handleResize();

    // Responsive ResizeObserver for seamless website embedding at any size
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.emitHUD();
    this.clock.start();
    this.loop();
  }

  private handleResize(): void {
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.bloomPass.resolution.set(w, h);

    const aspect = w / h;
    this.camera.aspect = aspect;
    // Widen vertical FOV automatically when embedded in narrow/portrait containers so all lanes fit!
    this.camera.fov = aspect < 1.0 ? Math.min(68, 46 / Math.max(0.58, aspect * 0.88)) : 44;
    this.camera.updateProjectionMatrix();
  }

  private clearLanes(): void {
    for (const lane of this.lanes) {
      for (const actor of lane.actors) {
        this.scene.remove(actor.group);
      }
    }
    this.lanes = [];
  }

  private buildLanes(): void {
    this.clearLanes();
    const wrapSpan = 20.0; // Total track loop width = 40 units (-20..+20)
    const speedScale = 1 + (this.level - 1) * 0.15;

    // --- ROWS 1..5: PROTEST BOULEVARD (BLUE-HAIRED HIPPIES!) ---
    const roadConfigs: Array<{
      row: number;
      baseSpeed: number;
      builder: (i: number, dir: number) => AnimatedActor;
      count: number;
    }> = [
      {
        row: 1,
        baseSpeed: 2.6,
        count: 4,
        builder: (i, dir) => createMarchingHippieGroup(2, i * 3 + 1, dir),
      },
      {
        row: 2,
        baseSpeed: -3.4,
        count: 3,
        builder: (i, dir) => createPeaceVan(i + 2, dir),
      },
      {
        row: 3,
        baseSpeed: 4.9,
        count: 4,
        builder: (i, dir) => createSkaterHippie(i * 2, dir),
      },
      {
        row: 4,
        baseSpeed: -2.8,
        count: 3,
        builder: (i, dir) => createMarchingHippieGroup(3, i * 5 + 2, dir),
      },
      {
        row: 5,
        baseSpeed: 4.1,
        count: 3,
        builder: (i, dir) => (i % 2 === 0 ? createPeaceVan(i + 5, dir) : createMarchingHippieGroup(2, i + 7, dir)),
      },
    ];

    for (const cfg of roadConfigs) {
      const z = rowToZ(cfg.row);
      const dir = Math.sign(cfg.baseSpeed);
      const actors: AnimatedActor[] = [];
      const spacing = (wrapSpan * 2) / cfg.count;

      for (let i = 0; i < cfg.count; i++) {
        const actor = cfg.builder(i, dir);
        const startX = -wrapSpan + i * spacing + (cfg.row % 2) * 2.3;
        actor.group.position.set(startX, 0, z);
        this.scene.add(actor.group);
        actors.push(actor);
      }

      this.lanes.push({
        row: cfg.row,
        z,
        type: 'road',
        baseSpeed: cfg.baseSpeed,
        speed: cfg.baseSpeed * speedScale,
        wrapSpan,
        actors,
      });
    }

    // --- ROWS 7..11: KOMBUCHA CANAL (RAFTS & SUBMERGING PEACE PODS!) ---
    const canalConfigs: Array<{
      row: number;
      baseSpeed: number;
      count: number;
      builder: (i: number) => AnimatedActor;
    }> = [
      {
        row: 7,
        baseSpeed: -2.4,
        count: 4,
        builder: (i) =>
          i === 1 ? createDivingPeacePods(3, i + 1) : createSolarRaft(4.4, i),
      },
      {
        row: 8,
        baseSpeed: 3.3,
        count: 4,
        builder: (i) => createSolarRaft(5.0, i + 10),
      },
      {
        row: 9,
        baseSpeed: -3.9,
        count: 4,
        builder: (i) =>
          i % 2 === 0 ? createDivingPeacePods(3, i * 2 + 3) : createSolarRaft(4.2, i + 20),
      },
      {
        row: 10,
        baseSpeed: 2.7,
        count: 4,
        builder: (i) => createSolarRaft(5.4, i + 30),
      },
      {
        row: 11,
        baseSpeed: -3.2,
        count: 4,
        builder: (i) =>
          i === 2 ? createDivingPeacePods(3, i + 9) : createSolarRaft(4.6, i + 40),
      },
    ];

    for (const cfg of canalConfigs) {
      const z = rowToZ(cfg.row);
      const actors: AnimatedActor[] = [];
      const spacing = (wrapSpan * 2) / cfg.count;

      for (let i = 0; i < cfg.count; i++) {
        const actor = cfg.builder(i);
        const startX = -wrapSpan + i * spacing + (cfg.row % 3) * 1.5;
        actor.group.position.set(startX, 0, z);
        this.scene.add(actor.group);
        actors.push(actor);
      }

      this.lanes.push({
        row: cfg.row,
        z,
        type: 'canal',
        baseSpeed: cfg.baseSpeed,
        speed: cfg.baseSpeed * speedScale,
        wrapSpan,
        actors,
      });
    }
  }

  public startNewGame(): void {
    this.score = 0;
    this.lives = 3;
    this.level = 1;
    this.world.resetBays();
    this.buildLanes();
    this.resetTruckPosition();
    this.status = 'playing';
    this.bannerTitle = '';
    this.bannerSubtitle = '';
    this.audio.startMusic();
    this.emitHUD();
  }

  public togglePause(): void {
    if (this.status === 'playing') {
      this.status = 'paused';
      this.bannerTitle = 'PAUSED';
      this.bannerSubtitle = 'Press P or Resume to keep rolling';
      this.emitHUD();
    } else if (this.status === 'paused') {
      this.status = 'playing';
      this.bannerTitle = '';
      this.bannerSubtitle = '';
      this.clock.getDelta();
      this.emitHUD();
    }
  }

  public cycleCameraMode(): CameraMode {
    const order: CameraMode[] = ['arcade', 'chase', 'isometric'];
    const next = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.cameraMode = next;
    this.emitHUD();
    return next;
  }

  public triggerHorn(): void {
    if (this.status !== 'playing' || this.hornCooldown > 0) return;
    this.hornCooldown = this.hornMaxCooldown;
    this.wiperAnimTimer = 0.55;
    this.audio.playHorn();
    this.particles.spawnHornWave(this.truck.root.position);

    // Startle nearby Blue-Haired Hippies so they jump in surprise!
    const truckPos = this.truck.root.position;
    for (const lane of this.lanes) {
      if (lane.type !== 'road') continue;
      if (Math.abs(lane.z - truckPos.z) > 5.0) continue;
      for (const actor of lane.actors) {
        if (Math.abs(actor.group.position.x - truckPos.x) < 6.0) {
          actor.startleTimer = 0.48;
        }
      }
    }
    this.emitHUD();
  }

  public queueMove(dir: Direction): void {
    if (this.status === 'title' || this.status === 'gameover') {
      this.startNewGame();
      return;
    }
    if (this.status !== 'playing') return;

    if (this.hopActive) {
      this.queuedDir = dir;
    } else {
      this.executeHop(dir);
    }
  }

  private executeHop(dir: Direction): void {
    let nextRow = this.playerRow;
    let nextX = this.playerX;

    if (dir === 'up') {
      nextRow = Math.min(12, this.playerRow + 1);
      this.targetYaw = 0;
    } else if (dir === 'down') {
      nextRow = Math.max(0, this.playerRow - 1);
      this.targetYaw = Math.PI;
    } else if (dir === 'left') {
      nextX = Math.max(-MAX_X, this.playerX - CELL);
      this.targetYaw = Math.PI / 2;
    } else if (dir === 'right') {
      nextX = Math.min(MAX_X, this.playerX + CELL);
      this.targetYaw = -Math.PI / 2;
    }

    // On solid ground rows (0..6), snap X gently toward clean grid columns on vertical hops
    if (nextRow <= 6 && (dir === 'up' || dir === 'down')) {
      nextX = THREE.MathUtils.clamp(Math.round(nextX / CELL) * CELL, -MAX_X, MAX_X);
    }

    if (nextRow === this.playerRow && Math.abs(nextX - this.playerX) < 0.05) {
      return;
    }

    // Check Row 12 Supercharger Bay alignment before completing hop into hedges/occupied stalls
    if (nextRow === 12) {
      let matchedIndex = -1;
      for (let i = 0; i < this.world.bays.length; i++) {
        if (Math.abs(nextX - this.world.bays[i].x) <= 1.38) {
          matchedIndex = i;
          break;
        }
      }
      if (matchedIndex !== -1 && !this.world.bays[matchedIndex].occupied) {
        // Snap cleanly into the Supercharger stall center!
        nextX = this.world.bays[matchedIndex].x;
      } else if (matchedIndex !== -1 && this.world.bays[matchedIndex].occupied) {
        // Stall already occupied — honk short refusal & stay on row 11
        this.cameraShake = 0.18;
        return;
      }
    }

    this.hopActive = true;
    this.hopTimer = 0;
    this.hopStartX = this.playerX;
    this.hopStartZ = rowToZ(this.playerRow);
    this.hopTargetX = nextX;
    this.hopTargetRow = nextRow;

    if (this.playerRow <= 6) {
      this.particles.spawnHopDust(this.truck.root.position);
    }
    this.audio.playHop();
  }

  private resetTruckPosition(): void {
    this.playerX = 0;
    this.playerRow = 0;
    this.highestRowThisLife = 0;
    this.hopActive = false;
    this.hopTimer = 0;
    this.queuedDir = null;
    this.targetYaw = 0;
    this.currentYaw = 0;
    this.batteryTime = this.maxBatteryTime;

    this.truck.root.visible = true;
    this.truck.root.position.set(0, 0, rowToZ(0));
    this.truck.root.rotation.set(0, 0, 0);
    this.truck.bodyTilt.rotation.set(0, 0, 0);
  }

  private triggerDeath(reason: 'hippie' | 'water' | 'battery'): void {
    if (this.status !== 'playing') return;
    this.status = 'dying';
    this.deathReason = reason;
    this.deathTimer = 1.15;
    this.queuedDir = null;
    this.hopActive = false;
    this.cameraShake = 0.45;

    if (reason === 'water') {
      this.audio.playSplash();
      this.particles.spawnSplash(this.truck.root.position);
      this.bannerTitle = 'KOMBUCHA FLOODED!';
      this.bannerSubtitle = 'Cybertruck is NOT in Wade Mode!';
      this.wiperAnimTimer = 1.1;
    } else if (reason === 'battery') {
      this.audio.playCrashHippie();
      this.particles.spawnHippieBurst(this.truck.root.position);
      this.bannerTitle = '0% BATTERY!';
      this.bannerSubtitle = 'Ran out of 48V juice before Supercharging!';
    } else {
      this.audio.playCrashHippie();
      this.particles.spawnHippieBurst(this.truck.root.position);
      const quips = [
        'Stainless Steel Covered in Flower Stickers!',
        'Surrounded by a Blue-Haired Drum Circle!',
        'Peace Van Blocked Your Angles!',
        'Splashed with Organic Oat Milk!',
      ];
      this.bannerTitle = 'VIBE CHECKED!';
      this.bannerSubtitle = quips[Math.floor(Math.random() * quips.length)];
    }

    this.lives--;
    this.emitHUD();
  }

  private handleGoalReached(): void {
    let bayIdx = -1;
    for (let i = 0; i < this.world.bays.length; i++) {
      if (Math.abs(this.playerX - this.world.bays[i].x) <= 1.38 && !this.world.bays[i].occupied) {
        bayIdx = i;
        break;
      }
    }

    if (bayIdx === -1) {
      // Crashed into the flower hedge barrier between Supercharger stalls!
      this.triggerDeath('hippie');
      return;
    }

    // Successfully docked in a Supercharger Bay!
    this.world.setBayOccupied(bayIdx, true);
    this.audio.playDock();
    this.particles.spawnChargeBurst(new THREE.Vector3(this.world.bays[bayIdx].x, 0, rowToZ(12)));

    const timeBonus = Math.round(this.batteryTime) * 5;
    let bonusPts = 250 + timeBonus;
    if (this.world.bonusMesh.visible && this.world.bonusBayIndex === bayIdx) {
      bonusPts += 300;
      this.world.bonusMesh.visible = false;
      this.world.bonusBayIndex = -1;
    }
    this.addScore(bonusPts);

    const allFilled = this.world.bays.every((b) => b.occupied);
    if (allFilled) {
      this.status = 'levelclear';
      this.levelClearTimer = 2.0;
      this.addScore(1000);
      this.audio.playLevelClear();
      this.truck.root.visible = false;
      this.bannerTitle = `WAVE ${this.level} SUPERCHARGED!`;
      this.bannerSubtitle = '+1,000 Fleet Bonus • Next Wave Incoming...';
      this.emitHUD();
    } else {
      this.resetTruckPosition();
      this.emitHUD();
    }
  }

  private addScore(points: number): void {
    this.score += points;
    if (this.score > this.highScore) {
      this.highScore = this.score;
      try {
        localStorage.setItem(STORAGE_KEY, String(this.highScore));
      } catch {
        // Ignore storage restrictions
      }
    }
  }

  private updateBonusPickup(dt: number): void {
    this.bonusTimer -= dt;
    if (this.bonusTimer <= 0) {
      if (this.world.bonusMesh.visible) {
        this.world.bonusMesh.visible = false;
        this.world.bonusBayIndex = -1;
        this.bonusTimer = 6 + Math.random() * 5;
      } else {
        const emptyIndices = this.world.bays
          .map((b, idx) => (b.occupied ? -1 : idx))
          .filter((idx) => idx !== -1);
        if (emptyIndices.length > 0) {
          const pick = emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
          this.world.bonusBayIndex = pick;
          this.world.bonusMesh.position.set(this.world.bays[pick].x, 0.65, rowToZ(12));
          this.world.bonusMesh.visible = true;
        }
        this.bonusTimer = 7.5;
      }
    }
  }

  private updateLanes(dt: number): void {
    for (const lane of this.lanes) {
      for (const actor of lane.actors) {
        // Startled hippies briefly slow down slightly!
        const slowFactor = actor.startleTimer > 0 ? 0.55 : 1.0;
        const dx = lane.speed * slowFactor * dt;
        actor.group.position.x += dx;

        if (lane.speed > 0 && actor.group.position.x > lane.wrapSpan) {
          actor.group.position.x -= lane.wrapSpan * 2;
        } else if (lane.speed < 0 && actor.group.position.x < -lane.wrapSpan) {
          actor.group.position.x += lane.wrapSpan * 2;
        }

        actor.update(this.elapsedTime, dt, lane.speed);
      }
    }
  }

  private updatePlayer(dt: number): void {
    if (this.hornCooldown > 0) {
      this.hornCooldown = Math.max(0, this.hornCooldown - dt);
    }

    // Battery countdown
    this.batteryTime -= dt;
    if (this.batteryTime <= 0) {
      this.batteryTime = 0;
      this.triggerDeath('battery');
      return;
    }

    // Smooth shortest-angle yaw rotation
    let diff = this.targetYaw - this.currentYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.currentYaw += diff * Math.min(1, dt * 20);
    this.truck.root.rotation.y = this.currentYaw;

    // Giga-Wiper sweep animation
    if (this.wiperAnimTimer > 0) {
      this.wiperAnimTimer = Math.max(0, this.wiperAnimTimer - dt);
      const sweep = Math.sin((1 - this.wiperAnimTimer / 0.55) * Math.PI * 2) * 0.95;
      this.truck.wiperPivot.rotation.z = -Math.abs(sweep);
    } else {
      this.truck.wiperPivot.rotation.z = 0;
    }

    let currentZ = rowToZ(this.playerRow);
    let hopY = 0;

    if (this.hopActive) {
      this.hopTimer += dt;
      const t = Math.min(1, this.hopTimer / this.hopDuration);
      const ease = 1 - Math.pow(1 - t, 2);

      this.playerX = THREE.MathUtils.lerp(this.hopStartX, this.hopTargetX, ease);
      const targetZ = rowToZ(this.hopTargetRow);
      currentZ = THREE.MathUtils.lerp(this.hopStartZ, targetZ, ease);
      hopY = Math.sin(t * Math.PI) * 0.48;

      // Dynamic suspension pitch & wheel spin during hop
      this.truck.bodyTilt.rotation.x = Math.cos(t * Math.PI) * 0.16;
      for (const w of this.truck.wheels) {
        w.rotation.x -= dt * 22;
      }

      if (t >= 1) {
        this.hopActive = false;
        this.playerX = this.hopTargetX;
        this.playerRow = this.hopTargetRow;
        currentZ = rowToZ(this.playerRow);
        this.truck.bodyTilt.rotation.x = 0;

        // Forward progress points!
        if (this.playerRow > this.highestRowThisLife && this.playerRow < 12) {
          this.highestRowThisLife = this.playerRow;
          this.addScore(25);
        }

        if (this.playerRow === 12) {
          this.truck.root.position.set(this.playerX, 0, currentZ);
          this.handleGoalReached();
          return;
        }

        if (this.queuedDir) {
          const next = this.queuedDir;
          this.queuedDir = null;
          this.executeHop(next);
        }
      }
    } else {
      this.truck.bodyTilt.rotation.x *= 0.85;
    }

    // Evaluate lane collisions & canal raft riding
    const activeRow = this.hopActive
      ? this.hopTimer / this.hopDuration > 0.55
        ? this.hopTargetRow
        : this.playerRow
      : this.playerRow;

    let platformY = 0;

    if (activeRow >= 1 && activeRow <= 5) {
      // Protest Boulevard: Check Blue-Haired Hippie & Peace Van collisions
      const lane = this.lanes.find((l) => l.row === activeRow);
      if (lane) {
        const truckHalfW = 0.44;
        for (const actor of lane.actors) {
          const halfSpan = actor.width * 0.5 - 0.12;
          if (Math.abs(this.playerX - actor.group.position.x) < truckHalfW + halfSpan) {
            this.truck.root.position.set(this.playerX, hopY, currentZ);
            this.triggerDeath('hippie');
            return;
          }
        }
      }
    } else if (!this.hopActive && this.playerRow >= 7 && this.playerRow <= 11) {
      // Sparkling Kombucha Canal: Must stand on a floating raft or surfaced peace pod!
      const lane = this.lanes.find((l) => l.row === this.playerRow);
      let ridingActor: AnimatedActor | null = null;
      if (lane) {
        for (const actor of lane.actors) {
          if (actor.isSubmerged) continue;
          const supportHalf = actor.width * 0.5 + 0.22;
          if (Math.abs(this.playerX - actor.group.position.x) <= supportHalf) {
            ridingActor = actor;
            break;
          }
        }
        if (ridingActor) {
          this.playerX += lane.speed * dt;
          platformY = ridingActor.group.position.y + 0.11;
          if (Math.abs(this.playerX) > MAX_X + 0.95) {
            this.truck.root.position.set(this.playerX, platformY, currentZ);
            this.triggerDeath('water');
            return;
          }
        } else {
          this.truck.root.position.set(this.playerX, -0.1, currentZ);
          this.triggerDeath('water');
          return;
        }
      }
    }

    this.truck.root.position.set(this.playerX, platformY + hopY, currentZ);
  }

  private updateCamera(dt: number): void {
    const truckPos = this.truck.root.position;
    const desiredPos = new THREE.Vector3();
    const desiredLook = new THREE.Vector3();

    // Scale distance slightly if container is narrow so full lane context stays visible
    const narrowBoost = this.camera.aspect < 1.0 ? (1.0 - this.camera.aspect) * 7.5 : 0;

    if (this.status === 'title') {
      // Dramatic showroom orbit / sweep over the action while on the title overlay
      const orbitX = Math.sin(this.elapsedTime * 0.35) * 6.5;
      desiredPos.set(orbitX, 13.5 + narrowBoost * 0.5, 19.5 + narrowBoost);
      desiredLook.set(0, 0.2, 1.5);
    } else if (this.cameraMode === 'chase') {
      desiredPos.set(
        truckPos.x * 0.72,
        5.4 + narrowBoost * 0.35,
        truckPos.z + 7.6 + narrowBoost * 0.6
      );
      desiredLook.set(truckPos.x * 0.65, 0.5, truckPos.z - 4.8);
    } else if (this.cameraMode === 'isometric') {
      desiredPos.set(
        truckPos.x * 0.38 + 10.5,
        15.8 + narrowBoost * 0.7,
        truckPos.z * 0.52 + 13.5 + narrowBoost
      );
      desiredLook.set(truckPos.x * 0.28, 0, truckPos.z * 0.45 - 2.2);
    } else {
      // 'arcade' default: Crisp elevated 3D Frogger view keeping Row 0 Cybertruck & Row 12 Superchargers both framed
      desiredPos.set(
        truckPos.x * 0.38,
        16.8 + narrowBoost * 0.85,
        truckPos.z * 0.58 + 16.4 + narrowBoost
      );
      desiredLook.set(truckPos.x * 0.28, 0, truckPos.z * 0.48 - 0.4);
    }

    const smooth = 1 - Math.exp(-dt * 7.5);
    this.camPosCurrent.lerp(desiredPos, smooth);
    this.camLookCurrent.lerp(desiredLook, smooth);

    this.camera.position.copy(this.camPosCurrent);
    if (this.cameraShake > 0) {
      this.cameraShake = Math.max(0, this.cameraShake - dt * 1.4);
      this.camera.position.x += (Math.random() - 0.5) * this.cameraShake * 0.8;
      this.camera.position.y += (Math.random() - 0.5) * this.cameraShake * 0.5;
    }
    this.camera.lookAt(this.camLookCurrent);
  }

  private hudTickAccumulator = 0;

  private emitHUD(): void {
    if (!this.onHUDUpdate) return;
    const dockedCount = this.world.bays.filter((b) => b.occupied).length;
    this.onHUDUpdate({
      score: this.score,
      highScore: this.highScore,
      lives: Math.max(0, this.lives),
      level: this.level,
      dockedCount,
      batteryPct: Math.max(0, Math.min(100, (this.batteryTime / this.maxBatteryTime) * 100)),
      hornReadyPct: Math.max(
        0,
        Math.min(100, (1 - this.hornCooldown / this.hornMaxCooldown) * 100)
      ),
      cameraMode: this.cameraMode,
      status: this.status,
      bannerTitle: this.bannerTitle,
      bannerSubtitle: this.bannerSubtitle,
    });
  }

  private loop = (): void => {
    this.rafId = requestAnimationFrame(this.loop);

    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);

    if (this.status !== 'paused') {
      this.elapsedTime += dt;
      this.world.update(this.elapsedTime, dt);
      this.updateLanes(dt);
      this.particles.update(dt);
    }

    if (this.status === 'playing') {
      this.updateBonusPickup(dt);
      this.updatePlayer(dt);
      this.hudTickAccumulator += dt;
      if (this.hudTickAccumulator >= 0.08) {
        this.hudTickAccumulator = 0;
        this.emitHUD();
      }
    } else if (this.status === 'dying') {
      this.deathTimer -= dt;
      if (this.deathReason === 'water') {
        // Sink nose-first into the Kombucha Canal!
        this.truck.root.position.y -= dt * 0.85;
        this.truck.bodyTilt.rotation.x = -0.45;
        const sweep = Math.sin(this.elapsedTime * 28) * 0.9;
        this.truck.wiperPivot.rotation.z = -Math.abs(sweep);
      } else {
        // Spin out with hazard lights flashing!
        this.truck.root.rotation.y += dt * 11;
      }

      if (this.deathTimer <= 0) {
        if (this.lives <= 0) {
          this.status = 'gameover';
          this.bannerTitle = 'TOTALED BY GOOD VIBES';
          this.bannerSubtitle = `Final Score: ${this.score.toLocaleString()} • Click or Press Enter to Reboot`;
          this.emitHUD();
        } else {
          this.resetTruckPosition();
          this.status = 'playing';
          this.bannerTitle = '';
          this.bannerSubtitle = '';
          this.emitHUD();
        }
      }
    } else if (this.status === 'levelclear') {
      this.levelClearTimer -= dt;
      if (this.levelClearTimer <= 0) {
        this.level++;
        this.world.resetBays();
        this.buildLanes();
        this.resetTruckPosition();
        this.status = 'playing';
        this.bannerTitle = '';
        this.bannerSubtitle = '';
        this.emitHUD();
      }
    }

    this.updateCamera(dt);
    this.composer.render();
  };

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    this.audio.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

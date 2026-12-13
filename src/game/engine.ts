import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { DelhiAudioEngine } from './audio';
import { buildDelhiCity, type CityBuildResult } from './cityBuilder';
import {
  createPlayerAvatar,
  spawnDelhiPedestrians,
  spawnFleetAndTraffic,
  updatePedestrians,
  updateTrafficAI,
  type PedestrianAgent,
  type PlayerAvatar,
} from './entities';
import { createEnvironmentRig, type EnvironmentRig } from './environment';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import type {
  ActiveMissionState,
  GameScreen,
  HudSnapshot,
  InputState,
  MissionDef,
  QualityPreset,
  VehicleKind,
  WeatherType,
} from './types';
import type { VehicleEntity } from './vehicles';
import {
  getDistrictAt,
  getGroundHeightAt,
  isPointBlocked,
  LANDMARKS,
  MISSIONS,
  WORLD_HALF_SIZE,
} from './worldData';

const STORAGE_KEY = 'delhi_life_save_v1';

// Pre-allocated vectors for zero-GC render loop
const _camGoalPos = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();
const _curLookTarget = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.matchMedia('(pointer: coarse)').matches
  );
}

export class DelhiLifeEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private isSoftwareGl: boolean;
  private isTouchDevice: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextureSet;
  private city: CityBuildResult;
  private envRig: EnvironmentRig;
  private audio: DelhiAudioEngine;

  private player: PlayerAvatar;
  private vehicles: VehicleEntity[];
  private pedestrians: PedestrianAgent[];
  private currentVehicle: VehicleEntity | null = null;
  private nearbyVehicle: VehicleEntity | null = null;

  // 3D Mission Waypoint Beacon & Floating Directional Arrow
  private beaconGroup: THREE.Group;
  private beaconRing: THREE.Mesh;
  private beaconBeam: THREE.Mesh;
  private navArrow: THREE.Group;
  private impactFlashMesh: THREE.Mesh;

  // Game State
  private screen: GameScreen = 'title';
  private timeOfDay = 16.3; // Golden warm Delhi afternoon at India Gate
  private timeScale = 0.08; // Real-time 24h cycle pace
  private weather: WeatherType = 'clear';
  private quality: QualityPreset;
  private rupees = 250;
  private missionsCompleted = 0;
  private activeMission: ActiveMissionState | null = null;
  private customGps: { x: number; z: number; label: string } | null = null;
  private bannerMessage: string | null = null;
  private bannerTone: 'info' | 'success' | 'warning' = 'info';
  private bannerTimer = 0;

  // Camera State
  private camYaw = Math.PI;
  private camPitch = 0.28;
  private cameraShake = 0;
  private hitstopTimer = 0;
  private titleOrbitAngle = 0.35;
  private isMouseDragging = false;
  private lastMouseX = 0;
  private lastMouseY = 0;

  // Input State (separated held vs edge-triggered)
  private keysHeld = new Set<string>();
  private touchInput: InputState = {
    forward: 0,
    right: 0,
    sprint: false,
    brake: false,
    jumpPressed: false,
    interactPressed: false,
    hornHeld: false,
    cameraYawDelta: 0,
    cameraPitchDelta: 0,
  };
  private edgeJump = false;
  private edgeInteract = false;

  // Loop Tracking
  private disposed = false;
  private frameId = 0;
  private lastTimestamp = 0;
  private elapsed = 0;
  private hudEmitAccum = 0;
  private fpsSamples = 0;
  private fpsTimeAccum = 0;
  private currentFps = 60;

  // Bound event listeners for clean teardown
  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundBlur: () => void;
  private boundResize: () => void;
  private boundMouseDown: (e: MouseEvent) => void;
  private boundMouseMove: (e: MouseEvent) => void;
  private boundMouseUp: () => void;
  private boundContextLost: (e: Event) => void;

  constructor(container: HTMLElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.isSoftwareGl = detectSoftwareGl();
    this.isTouchDevice = detectTouchDevice();
    this.quality = this.isTouchDevice ? 'android' : 'high';

    this.loadSave();

    // Renderer initialization with modern PBR pipeline & software-WebGL guard
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && !this.isTouchDevice,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.applyQualityPixelRatio();
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Scene + Studio RoomEnvironment IBL (mandatory on every device)
    this.scene = new THREE.Scene();
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    // Camera
    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(62, aspect, 0.25, 950);

    // Procedural Assets, City, Lighting & Audio
    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.city = buildDelhiCity(this.textures, this.isSoftwareGl);
    this.scene.add(this.city.group);

    this.envRig = createEnvironmentRig(this.scene, this.isSoftwareGl);
    this.envRig.setQuality(this.quality, this.isSoftwareGl);
    this.audio = new DelhiAudioEngine();

    // Player, Indian Vehicles, Traffic AI & Pedestrians
    this.player = createPlayerAvatar(this.textures.contactShadow, this.isSoftwareGl);
    this.player.group.position.set(this.player.x, this.player.y, this.player.z);
    this.player.group.rotation.y = this.player.heading;
    this.scene.add(this.player.group);

    this.vehicles = spawnFleetAndTraffic(this.scene, this.textures.contactShadow, this.isSoftwareGl);
    this.pedestrians = spawnDelhiPedestrians(this.scene, this.isSoftwareGl);

    // 3D Waypoint Beacon (Ground ring + soft vertical light pillar)
    this.beaconGroup = new THREE.Group();
    this.beaconGroup.visible = false;
    const beaconMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.beaconRing = new THREE.Mesh(new THREE.RingGeometry(2.8, 3.8, 28), beaconMat);
    this.beaconRing.rotation.x = -Math.PI / 2;
    this.beaconRing.position.y = 0.22;
    this.beaconBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 2.2, 34, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.beaconBeam.position.y = 17;
    this.beaconGroup.add(this.beaconRing, this.beaconBeam);
    this.scene.add(this.beaconGroup);

    // Floating 3D Navigation Arrow above player/vehicle when GPS or Mission active
    this.navArrow = new THREE.Group();
    this.navArrow.visible = false;
    const arrowCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.42, 1.15, 6),
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xd97706,
        emissiveIntensity: 0.65,
        roughness: 0.25,
      })
    );
    arrowCone.rotation.x = Math.PI / 2;
    this.navArrow.add(arrowCone);
    this.scene.add(this.navArrow);

    // Subtle pooled collision flash burst
    this.impactFlashMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.75, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xffe082, transparent: true, opacity: 0, depthWrite: false })
    );
    this.impactFlashMesh.visible = false;
    this.scene.add(this.impactFlashMesh);

    // Pre-warm shaders on hardware GPU
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind Input & Window Events
    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundKeyUp = this.handleKeyUp.bind(this);
    this.boundBlur = this.handleWindowBlur.bind(this);
    this.boundResize = this.handleResize.bind(this);
    this.boundMouseDown = this.handleMouseDown.bind(this);
    this.boundMouseMove = this.handleMouseMove.bind(this);
    this.boundMouseUp = this.handleMouseUp.bind(this);
    this.boundContextLost = (e: Event) => {
      e.preventDefault();
    };

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('blur', this.boundBlur);
    window.addEventListener('resize', this.boundResize);
    this.renderer.domElement.addEventListener('mousedown', this.boundMouseDown);
    window.addEventListener('mousemove', this.boundMouseMove);
    window.addEventListener('mouseup', this.boundMouseUp);
    this.renderer.domElement.addEventListener('webglcontextlost', this.boundContextLost);

    _curLookTarget.set(0, 12, 0);
    this.lastTimestamp = performance.now();
    this.emitHud();
    this.tick();
  }

  private loadSave(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { rupees?: number; missionsCompleted?: number };
      if (typeof parsed.rupees === 'number') this.rupees = parsed.rupees;
      if (typeof parsed.missionsCompleted === 'number') this.missionsCompleted = parsed.missionsCompleted;
    } catch {
      // Ignore storage errors
    }
  }

  private persistSave(): void {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ rupees: this.rupees, missionsCompleted: this.missionsCompleted })
      );
    } catch {
      // Ignore storage errors
    }
  }

  private applyQualityPixelRatio(): void {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
    } else if (this.quality === 'android') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    } else if (this.quality === 'balanced') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    } else {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    }
  }

  // =========================================================================
  // PUBLIC CONTROLS CALLED BY REACT UI
  // =========================================================================
  public startGame(): void {
    this.audio.unlock();
    this.screen = 'playing';
    this.camYaw = this.player.heading;
    this.camPitch = 0.25;
    this.showBanner('Welcome to Delhi! Walk up to any Auto, Bike, Car or Bus and press F to drive.', 'info', 5.5);
    this.emitHud();
  }

  public setPaused(paused: boolean): void {
    if (this.screen === 'title') return;
    this.screen = paused ? 'paused' : 'playing';
    if (paused) this.keysHeld.clear();
    this.emitHud();
  }

  public setTimePreset(hour: number): void {
    this.timeOfDay = ((hour % 24) + 24) % 24;
    this.emitHud();
  }

  public setWeather(w: WeatherType): void {
    this.weather = w;
    const labels: Record<WeatherType, string> = {
      clear: 'Clear Delhi Skies',
      haze: 'Golden Delhi Haze',
      rain: 'Monsoon Showers — Wet Roads',
      storm: 'Delhi Thunderstorm — Watch Traction!',
    };
    this.showBanner(labels[w], 'info', 3.0);
    this.emitHud();
  }

  public setQuality(q: QualityPreset): void {
    this.quality = q;
    this.applyQualityPixelRatio();
    this.envRig.setQuality(q, this.isSoftwareGl);
    this.emitHud();
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.isMuted());
    this.emitHud();
  }

  public startMission(missionId: string): void {
    this.audio.unlock();
    const def = MISSIONS.find((m) => m.id === missionId);
    if (!def) return;
    this.activeMission = {
      mission: def,
      stage: def.pickupX !== undefined ? 'pickup' : 'dropoff',
      timeRemaining: def.timeLimit,
      distanceToTarget: 0,
    };
    this.customGps = null;
    this.screen = 'playing';
    this.audio.playChime('pickup');
    this.showBanner(`Mission Started: ${def.title}`, 'info', 4.0);
    this.emitHud();
  }

  public cancelMission(): void {
    this.activeMission = null;
    this.showBanner('Mission cancelled. Free roam active.', 'info', 2.5);
    this.emitHud();
  }

  public setGpsLandmark(landmarkId: string): void {
    const lm = LANDMARKS.find((l) => l.id === landmarkId);
    if (!lm) return;
    this.customGps = { x: lm.x, z: lm.z, label: lm.name };
    this.showBanner(`GPS Route set to ${lm.name}`, 'info', 2.8);
    this.emitHud();
  }

  public clearGps(): void {
    this.customGps = null;
    this.emitHud();
  }

  public teleportToLandmark(landmarkId: string): void {
    const lm = LANDMARKS.find((l) => l.id === landmarkId);
    if (!lm) return;
    // Pick a clean road-side arrival spot near the landmark
    const dropSpots: Record<string, [number, number, number]> = {
      'india-gate': [0, 48, Math.PI],
      'connaught-place': [0, -118, Math.PI],
      'chandni-chowk': [132, -216, Math.PI / 2],
      'red-fort': [236, -220, Math.PI / 2],
      'karol-bagh': [-198, -135, 0],
      'qutub-minar': [0, 224, 0],
    };
    const [tx, tz, th] = dropSpots[landmarkId] ?? [lm.x, lm.z + 30, 0];
    if (this.currentVehicle) {
      this.currentVehicle.x = tx;
      this.currentVehicle.z = tz;
      this.currentVehicle.y = getGroundHeightAt(tx, tz, 0);
      this.currentVehicle.speed = 0;
      this.currentVehicle.heading = th;
      this.currentVehicle.group.position.set(tx, this.currentVehicle.y, tz);
      this.currentVehicle.group.rotation.y = th;
    } else {
      this.player.x = tx;
      this.player.z = tz;
      this.player.y = getGroundHeightAt(tx, tz, 0);
      this.player.vy = 0;
      this.player.heading = th;
      this.player.group.position.set(tx, this.player.y, tz);
    }
    this.camYaw = th;
    this.screen = 'playing';
    this.showBanner(`Arrived at ${lm.name}`, 'info', 2.6);
    this.emitHud();
  }

  public spawnPlayerVehicle(kind: VehicleKind): void {
    this.audio.unlock();
    // Find nearest non-driven vehicle of this kind or repurpose a parked one right in front of player
    const fx = this.currentVehicle ? this.currentVehicle.x : this.player.x;
    const fz = this.currentVehicle ? this.currentVehicle.z : this.player.z;
    const h = this.currentVehicle ? this.currentVehicle.heading : this.player.heading;
    if (this.currentVehicle) {
      this.exitVehicle();
    }
    const candidate = this.vehicles.find((v) => v.spec.kind === kind && !v.isPlayerDriven);
    if (candidate) {
      const sx = THREE.MathUtils.clamp(fx + Math.sin(h) * 4.5, -WORLD_HALF_SIZE + 25, WORLD_HALF_SIZE - 25);
      const sz = THREE.MathUtils.clamp(fz + Math.cos(h) * 4.5, -WORLD_HALF_SIZE + 25, WORLD_HALF_SIZE - 25);
      candidate.x = sx;
      candidate.z = sz;
      candidate.y = getGroundHeightAt(sx, sz, 0);
      candidate.heading = h;
      candidate.speed = 0;
      candidate.parked = true;
      candidate.isTrafficAI = false;
      candidate.group.position.set(sx, candidate.y, sz);
      candidate.group.rotation.y = h;
      this.enterVehicle(candidate);
    }
  }

  // Mobile Touch Input Setters
  public setTouchJoystick(right: number, forward: number): void {
    this.audio.unlock();
    this.touchInput.right = THREE.MathUtils.clamp(right, -1, 1);
    this.touchInput.forward = THREE.MathUtils.clamp(forward, -1, 1);
  }

  public setTouchSprint(active: boolean): void {
    this.touchInput.sprint = active;
  }

  public setTouchBrake(active: boolean): void {
    this.touchInput.brake = active;
  }

  public setTouchHorn(active: boolean): void {
    this.audio.unlock();
    this.touchInput.hornHeld = active;
  }

  public triggerTouchJump(): void {
    this.audio.unlock();
    this.edgeJump = true;
  }

  public triggerTouchInteract(): void {
    this.audio.unlock();
    this.edgeInteract = true;
  }

  public addTouchCameraOrbit(dx: number, dy: number): void {
    this.camYaw -= dx * 0.0065;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0045, 0.08, 0.92);
  }

  private showBanner(msg: string, tone: 'info' | 'success' | 'warning', duration = 3.2): void {
    this.bannerMessage = msg;
    this.bannerTone = tone;
    this.bannerTimer = duration;
  }

  // =========================================================================
  // INPUT HANDLERS
  // =========================================================================
  private handleKeyDown(e: KeyboardEvent): void {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
    this.audio.unlock();

    if (this.screen === 'title') {
      if (e.code === 'Enter' || e.code === 'Space') {
        this.startGame();
      }
      return;
    }

    if (e.code === 'Escape') {
      this.setPaused(this.screen === 'playing');
      return;
    }

    if (this.screen !== 'playing') return;

    if (!e.repeat) {
      if (e.code === 'Space') this.edgeJump = true;
      if (e.code === 'KeyF' || e.code === 'KeyE') this.edgeInteract = true;
      if (e.code === 'KeyM') this.toggleMute();
    }
    this.keysHeld.add(e.code);
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keysHeld.delete(e.code);
  }

  private handleWindowBlur(): void {
    this.keysHeld.clear();
    this.isMouseDragging = false;
    this.touchInput.forward = 0;
    this.touchInput.right = 0;
    this.touchInput.sprint = false;
    this.touchInput.brake = false;
    this.touchInput.hornHeld = false;
  }

  private handleMouseDown(e: MouseEvent): void {
    if (this.screen !== 'playing') return;
    this.audio.unlock();
    this.isMouseDragging = true;
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;
  }

  private handleMouseMove(e: MouseEvent): void {
    if (!this.isMouseDragging || this.screen !== 'playing') return;
    const dx = e.clientX - this.lastMouseX;
    const dy = e.clientY - this.lastMouseY;
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;
    this.camYaw -= dx * 0.0055;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.004, 0.08, 0.92);
  }

  private handleMouseUp(): void {
    this.isMouseDragging = false;
  }

  private handleResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.applyQualityPixelRatio();
  }

  // =========================================================================
  // VEHICLE BOARDING / EXITING
  // =========================================================================
  private enterVehicle(v: VehicleEntity): void {
    this.currentVehicle = v;
    v.isPlayerDriven = true;
    v.isTrafficAI = false;
    v.parked = false;
    this.player.group.visible = false;
    this.camYaw = v.heading;
    this.audio.playChime('enter');
    this.showBanner(`Driving ${v.spec.name} · Space Brake · H Horn · F Exit`, 'info', 3.4);
  }

  private exitVehicle(): void {
    if (!this.currentVehicle) return;
    const v = this.currentVehicle;
    v.isPlayerDriven = false;
    v.parked = true;
    v.speed *= 0.2;
    const exitSideX = v.x - Math.cos(v.heading) * (v.spec.width * 0.9 + 1.0);
    const exitSideZ = v.z + Math.sin(v.heading) * (v.spec.width * 0.9 + 1.0);
    this.player.x = THREE.MathUtils.clamp(exitSideX, -WORLD_HALF_SIZE + 12, WORLD_HALF_SIZE - 12);
    this.player.z = THREE.MathUtils.clamp(exitSideZ, -WORLD_HALF_SIZE + 12, WORLD_HALF_SIZE - 12);
    this.player.y = getGroundHeightAt(this.player.x, this.player.z, v.y);
    this.player.vy = 0;
    this.player.heading = v.heading;
    this.player.group.position.set(this.player.x, this.player.y, this.player.z);
    this.player.group.rotation.y = this.player.heading;
    this.player.group.visible = true;
    this.currentVehicle = null;
    this.audio.playChime('enter');
  }

  // =========================================================================
  // MAIN SIMULATION LOOP (Clamped dt, Software-WebGL afterDraw Pacing)
  // =========================================================================
  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.fpsSamples++;
    this.fpsTimeAccum += rawDt;
    if (this.fpsTimeAccum >= 0.5) {
      this.currentFps = Math.round(this.fpsSamples / this.fpsTimeAccum);
      this.fpsSamples = 0;
      this.fpsTimeAccum = 0;
    }

    if (this.screen !== 'paused') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else {
        this.stepSimulation(dt);
      }
    }

    this.renderer.render(this.scene, this.camera);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.065) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private stepSimulation(dt: number): void {
    this.elapsed += dt;

    // Advance Delhi 24h Day/Night clock continuously
    this.timeOfDay = (this.timeOfDay + dt * this.timeScale) % 24;

    // Animate city landmarks (Eternal Flame, CP Flag, Delhi Metro Train)
    this.city.updateCityAnimations(this.elapsed, dt);

    // Banner countdown
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.bannerMessage = null;
      }
    }

    // Impact flash decay
    if (this.impactFlashMesh.visible) {
      const m = this.impactFlashMesh.material as THREE.MeshBasicMaterial;
      m.opacity = Math.max(0, m.opacity - dt * 4.5);
      this.impactFlashMesh.scale.addScalar(dt * 4.5);
      if (m.opacity <= 0.01) this.impactFlashMesh.visible = false;
    }

    // Determine focus position for weather, lighting shadows & AI
    const focusX = this.screen === 'title' ? 0 : this.currentVehicle ? this.currentVehicle.x : this.player.x;
    const focusZ = this.screen === 'title' ? 0 : this.currentVehicle ? this.currentVehicle.z : this.player.z;

    const { isNight, rainIntensity } = this.envRig.update(
      this.timeOfDay,
      this.weather,
      focusX,
      focusZ,
      dt,
      this.city.roadMaterials,
      this.city.lampBulbMaterial,
      this.city.windowGlowMaterials,
      () => this.audio.playThunder()
    );

    const rainGrip = 1 - rainIntensity * 0.28;

    // Toggle vehicle headlights at night / heavy rain
    const hlEmissive = isNight ? 1.85 : rainIntensity > 0.2 ? 0.95 : 0.15;
    for (let i = 0; i < this.vehicles.length; i++) {
      this.vehicles[i].headlightMats[0].emissiveIntensity = hlEmissive;
    }

    // Update Traffic AI & Pedestrians (alive even on Title Screen!)
    updateTrafficAI(this.vehicles, focusX, focusZ, dt, rainGrip);
    updatePedestrians(this.pedestrians, focusX, focusZ, this.city.colliders, dt);

    if (this.screen === 'title') {
      // Atmospheric Live-World Camera Pan orbiting India Gate & Kartavya Path
      this.titleOrbitAngle += dt * 0.12;
      const radius = 58;
      this.camera.position.set(
        Math.sin(this.titleOrbitAngle) * radius,
        20 + Math.sin(this.titleOrbitAngle * 0.7) * 3.5,
        Math.cos(this.titleOrbitAngle) * radius
      );
      this.camera.lookAt(0, 14, -4);
      this.audio.updateContinuous(dt, false, null, 0, rainIntensity, false, false, 0);
      return;
    }

    // Combine Keyboard + Mobile Touch Inputs
    const kbFwd =
      (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp') ? 1 : 0) -
      (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown') ? 1 : 0);
    const kbRight =
      (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight') ? 1 : 0) -
      (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft') ? 1 : 0);

    const moveFwd = THREE.MathUtils.clamp(kbFwd + this.touchInput.forward, -1, 1);
    const moveRight = THREE.MathUtils.clamp(kbRight + this.touchInput.right, -1, 1);
    const sprintHeld = this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight') || this.touchInput.sprint;
    const brakeHeld = this.keysHeld.has('Space') || this.touchInput.brake;
    const hornHeld = this.keysHeld.has('KeyH') || this.touchInput.hornHeld;

    // Find closest nearby vehicle when on foot
    this.nearbyVehicle = null;
    if (!this.currentVehicle) {
      let bestDist = 5.4;
      for (const v of this.vehicles) {
        const d = Math.hypot(v.x - this.player.x, v.z - this.player.z);
        if (d < bestDist + v.spec.radius * 0.4) {
          bestDist = d;
          this.nearbyVehicle = v;
        }
      }
    }

    // Handle Enter/Exit Vehicle Edge Trigger
    if (this.edgeInteract) {
      this.edgeInteract = false;
      if (this.currentVehicle) {
        this.exitVehicle();
      } else if (this.nearbyVehicle) {
        this.enterVehicle(this.nearbyVehicle);
      }
    }

    if (this.currentVehicle) {
      this.updatePlayerDriving(dt, moveFwd, moveRight, brakeHeld, rainGrip);
      this.edgeJump = false;
    } else {
      this.updatePlayerOnFoot(dt, moveFwd, moveRight, sprintHeld);
    }

    // Update Active Mission & 3D Waypoint Beacon / Nav Arrow
    this.updateMissionsAndNavigation(dt);

    // Update Third-Person Follow Camera with smooth exponential damping + FOV feel + camera shake
    this.updateThirdPersonCamera(dt);

    // Continuous Procedural Web Audio (Engine pitch, Horn, Rain, Footsteps)
    const speedKmh = this.currentVehicle ? Math.abs(this.currentVehicle.speed) * 3.6 : this.player.speed * 3.6;
    this.audio.updateContinuous(
      dt,
      Boolean(this.currentVehicle),
      this.currentVehicle?.spec.kind ?? null,
      speedKmh,
      rainIntensity,
      hornHeld,
      !this.currentVehicle && this.player.grounded,
      this.player.speed
    );
  }

  private updatePlayerOnFoot(dt: number, moveFwd: number, moveRight: number, sprint: boolean): void {
    const p = this.player;
    const inputMag = Math.min(1, Math.hypot(moveFwd, moveRight));

    // Jump input buffering & coyote time
    if (this.edgeJump) {
      p.jumpBuffer = 0.14;
      this.edgeJump = false;
    } else {
      p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
    }
    if (p.grounded) {
      p.coyoteTimer = 0.12;
    } else {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    }

    if (p.jumpBuffer > 0 && p.coyoteTimer > 0) {
      p.vy = 8.4;
      p.grounded = false;
      p.coyoteTimer = 0;
      p.jumpBuffer = 0;
      p.bodyPivot.scale.set(0.88, 1.16, 0.88);
      this.audio.playJump();
    }

    const maxWalkSpeed = sprint ? 10.5 : 5.6;
    const targetSpeed = inputMag * maxWalkSpeed;
    p.speed = THREE.MathUtils.damp(p.speed, targetSpeed, 11, dt);

    if (inputMag > 0.08) {
      // Camera-relative movement direction
      const sinY = Math.sin(this.camYaw);
      const cosY = Math.cos(this.camYaw);
      const worldMoveX = sinY * moveFwd - cosY * moveRight;
      const worldMoveZ = cosY * moveFwd + sinY * moveRight;
      const desiredHeading = Math.atan2(worldMoveX, worldMoveZ);

      let diff = desiredHeading - p.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.heading += diff * Math.min(1, dt * 12);

      const stepX = Math.sin(desiredHeading) * p.speed * dt;
      const stepZ = Math.cos(desiredHeading) * p.speed * dt;

      const nx = THREE.MathUtils.clamp(p.x + stepX, -WORLD_HALF_SIZE, WORLD_HALF_SIZE);
      const nz = THREE.MathUtils.clamp(p.z + stepZ, -WORLD_HALF_SIZE, WORLD_HALF_SIZE);

      if (!isPointBlocked(nx, p.z, p.y, 0.45, this.city.colliders)) p.x = nx;
      if (!isPointBlocked(p.x, nz, p.y, 0.45, this.city.colliders)) p.z = nz;
    }

    // Gravity & Grounding (including Flyover!)
    p.vy -= 22.5 * dt;
    p.y += p.vy * dt;
    const groundY = getGroundHeightAt(p.x, p.z, p.y);
    if (p.y <= groundY) {
      if (!p.grounded && p.vy < -3) {
        // Landing squash feel
        p.bodyPivot.scale.set(1.14, 0.86, 1.14);
      }
      p.y = groundY;
      p.vy = 0;
      p.grounded = true;
    } else {
      p.grounded = false;
    }

    // Recover squash & stretch smoothly
    p.bodyPivot.scale.x = THREE.MathUtils.damp(p.bodyPivot.scale.x, 1, 14, dt);
    p.bodyPivot.scale.y = THREE.MathUtils.damp(p.bodyPivot.scale.y, 1, 14, dt);
    p.bodyPivot.scale.z = THREE.MathUtils.damp(p.bodyPivot.scale.z, 1, 14, dt);

    // Limb Walk/Run/Jump Animation
    if (p.grounded && p.speed > 0.3) {
      p.walkCycle += dt * (p.speed * 1.45);
      const amp = Math.min(0.85, p.speed * 0.1);
      const swing = Math.sin(p.walkCycle) * amp;
      p.leftLeg.rotation.x = swing;
      p.rightLeg.rotation.x = -swing;
      p.leftArm.rotation.x = -swing * 0.82;
      p.rightArm.rotation.x = swing * 0.82;
      p.bodyPivot.position.y = Math.abs(Math.cos(p.walkCycle)) * 0.06;
    } else if (!p.grounded) {
      p.leftLeg.rotation.x = 0.4;
      p.rightLeg.rotation.x = -0.3;
      p.leftArm.rotation.x = -0.7;
      p.rightArm.rotation.x = -0.7;
    } else {
      p.leftLeg.rotation.x = THREE.MathUtils.damp(p.leftLeg.rotation.x, 0, 10, dt);
      p.rightLeg.rotation.x = THREE.MathUtils.damp(p.rightLeg.rotation.x, 0, 10, dt);
      p.leftArm.rotation.x = THREE.MathUtils.damp(p.leftArm.rotation.x, 0, 10, dt);
      p.rightArm.rotation.x = THREE.MathUtils.damp(p.rightArm.rotation.x, 0, 10, dt);
      p.bodyPivot.position.y = THREE.MathUtils.damp(p.bodyPivot.position.y, 0, 10, dt);
    }

    p.group.position.set(p.x, p.y, p.z);
    p.group.rotation.y = p.heading;
  }

  private updatePlayerDriving(
    dt: number,
    throttle: number,
    steer: number,
    brake: boolean,
    rainGrip: number
  ): void {
    const v = this.currentVehicle!;
    const spec = v.spec;

    // Acceleration, Reverse & Handbrake
    if (brake) {
      v.speed = THREE.MathUtils.damp(v.speed, 0, 7.5 * rainGrip, dt);
      v.taillightMat.emissiveIntensity = 1.9;
    } else if (throttle > 0.05) {
      v.speed += throttle * spec.accel * dt;
      v.taillightMat.emissiveIntensity = 0.28;
    } else if (throttle < -0.05) {
      if (v.speed > 1.5) {
        v.speed += throttle * spec.brakeDecel * dt;
        v.taillightMat.emissiveIntensity = 1.6;
      } else {
        v.speed += throttle * spec.accel * 0.55 * dt;
        v.taillightMat.emissiveIntensity = 0.6;
      }
    } else {
      v.speed = THREE.MathUtils.damp(v.speed, 0, 1.4, dt);
      v.taillightMat.emissiveIntensity = 0.25;
    }

    v.speed = THREE.MathUtils.clamp(v.speed, -spec.maxSpeed * 0.35, spec.maxSpeed);

    // Steering proportional to velocity (can't spin in place)
    const speedFactor = THREE.MathUtils.clamp(Math.abs(v.speed) / 5.5, 0, 1);
    const reverseSign = v.speed >= -0.1 ? 1 : -1;
    const steerDelta = -steer * spec.turnRate * speedFactor * reverseSign * rainGrip * dt;
    v.heading += steerDelta;

    // Smooth camera auto-follow behind driving heading when not manually orbiting
    if (!this.isMouseDragging && Math.abs(v.speed) > 2.2) {
      let yawDiff = v.heading - this.camYaw;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      this.camYaw += yawDiff * Math.min(1, dt * 3.4);
    }

    const fwdX = Math.sin(v.heading);
    const fwdZ = Math.cos(v.heading);
    const nx = THREE.MathUtils.clamp(v.x + fwdX * v.speed * dt, -WORLD_HALF_SIZE + 8, WORLD_HALF_SIZE - 8);
    const nz = THREE.MathUtils.clamp(v.z + fwdZ * v.speed * dt, -WORLD_HALF_SIZE + 8, WORLD_HALF_SIZE - 8);

    // Static building collision check
    const hitStatic = isPointBlocked(nx, nz, v.y, spec.radius * 0.82, this.city.colliders);
    if (hitStatic) {
      if (Math.abs(v.speed) > 7) {
        this.triggerImpact(nx, v.y + 1.0, nz, Math.abs(v.speed) / 25);
      }
      v.speed = -v.speed * 0.28;
    } else {
      v.x = nx;
      v.z = nz;
    }

    // Vehicle-to-vehicle bump physics
    for (const other of this.vehicles) {
      if (other === v) continue;
      const dx = v.x - other.x;
      const dz = v.z - other.z;
      const minDist = (spec.radius + other.spec.radius) * 0.78;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist && distSq > 0.001) {
        const dist = Math.sqrt(distSq);
        const push = (minDist - dist) * 0.55;
        const nxDir = dx / dist;
        const nzDir = dz / dist;
        v.x += nxDir * push;
        v.z += nzDir * push;
        if (Math.abs(v.speed) > 8) {
          this.triggerImpact((v.x + other.x) * 0.5, v.y + 1.0, (v.z + other.z) * 0.5, Math.abs(v.speed) / 28);
        }
        v.speed *= 0.45;
        other.speed *= 0.35;
      }
    }

    // Ground & Flyover elevation + dynamic suspension lean/pitch
    v.y = getGroundHeightAt(v.x, v.z, v.y);
    const aheadY = getGroundHeightAt(v.x + fwdX * 2.5, v.z + fwdZ * 2.5, v.y);
    const slopePitch = Math.atan2(v.y - aheadY, 2.5);
    const leanRoll =
      spec.kind === 'bike'
        ? steer * speedFactor * 0.34
        : -steer * speedFactor * (spec.kind === 'auto' ? 0.14 : 0.07);

    v.bodyGroup.rotation.x = THREE.MathUtils.damp(v.bodyGroup.rotation.x, slopePitch, 9, dt);
    v.bodyGroup.rotation.z = THREE.MathUtils.damp(v.bodyGroup.rotation.z, leanRoll, 8, dt);

    v.group.position.set(v.x, v.y, v.z);
    v.group.rotation.y = v.heading;

    const wheelSpin = v.speed * dt * 2.6;
    for (const w of v.wheels) {
      w.rotation.x += wheelSpin;
    }

    // Keep player coordinates synced inside vehicle
    this.player.x = v.x;
    this.player.y = v.y;
    this.player.z = v.z;
    this.player.heading = v.heading;
  }

  private triggerImpact(x: number, y: number, z: number, strength: number): void {
    const clamped = THREE.MathUtils.clamp(strength, 0.25, 1.0);
    this.cameraShake = Math.max(this.cameraShake, clamped * 0.65);
    if (clamped > 0.55) {
      this.hitstopTimer = 0.038;
    }
    this.audio.playImpact(clamped);
    this.impactFlashMesh.position.set(x, y, z);
    this.impactFlashMesh.scale.setScalar(0.6);
    (this.impactFlashMesh.material as THREE.MeshBasicMaterial).opacity = 0.85;
    this.impactFlashMesh.visible = true;
  }

  private updateMissionsAndNavigation(dt: number): void {
    const px = this.currentVehicle ? this.currentVehicle.x : this.player.x;
    const py = this.currentVehicle ? this.currentVehicle.y : this.player.y;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.player.z;

    let targetX: number | null = null;
    let targetZ: number | null = null;
    let isPickup = false;

    if (this.activeMission) {
      const am = this.activeMission;
      am.timeRemaining -= dt;
      if (am.timeRemaining <= 0) {
        this.showBanner(`Time expired on "${am.mission.title}". Try again anytime!`, 'warning', 4.0);
        this.activeMission = null;
      } else {
        isPickup = am.stage === 'pickup' && am.mission.pickupX !== undefined && am.mission.pickupZ !== undefined;
        targetX = isPickup ? am.mission.pickupX! : am.mission.targetX;
        targetZ = isPickup ? am.mission.pickupZ! : am.mission.targetZ;
        const dist = Math.hypot(px - targetX, pz - targetZ);
        am.distanceToTarget = Math.round(dist);

        if (dist < 11.5) {
          if (isPickup) {
            am.stage = 'dropoff';
            this.audio.playChime('pickup');
            this.showBanner(`Picked up! Head straight to the destination marker.`, 'success', 3.5);
          } else {
            // Mission complete!
            const bonus = Math.round(am.timeRemaining * 4);
            const totalPay = am.mission.reward + bonus;
            this.rupees += totalPay;
            this.missionsCompleted += 1;
            this.persistSave();
            this.audio.playChime('complete');
            this.showBanner(`Mission Complete! Earned ₹${totalPay} (includes ₹${bonus} speed bonus)`, 'success', 5.0);
            this.activeMission = null;
            targetX = null;
            targetZ = null;
          }
        }
      }
    } else if (this.customGps) {
      targetX = this.customGps.x;
      targetZ = this.customGps.z;
      if (Math.hypot(px - targetX, pz - targetZ) < 16) {
        this.showBanner(`Arrived at ${this.customGps.label}`, 'success', 3.0);
        this.audio.playChime('pickup');
        this.customGps = null;
        targetX = null;
        targetZ = null;
      }
    }

    if (targetX !== null && targetZ !== null) {
      const gy = getGroundHeightAt(targetX, targetZ, 0);
      this.beaconGroup.visible = true;
      this.beaconGroup.position.set(targetX, gy, targetZ);
      const scale = 1 + Math.sin(this.elapsed * 4.5) * 0.1;
      this.beaconRing.scale.set(scale, scale, 1);
      const col = isPickup ? 0x10b981 : 0xf59e0b;
      (this.beaconRing.material as THREE.MeshBasicMaterial).color.setHex(col);
      (this.beaconBeam.material as THREE.MeshBasicMaterial).color.setHex(col);

      // Float 3D directional navigation arrow cleanly above player/vehicle
      this.navArrow.visible = true;
      const hoverH = this.currentVehicle ? (this.currentVehicle.spec.kind === 'bus' ? 4.8 : 3.2) : 2.9;
      this.navArrow.position.set(px, py + hoverH + Math.sin(this.elapsed * 4) * 0.14, pz);
      this.navArrow.rotation.y = Math.atan2(targetX - px, targetZ - pz);
    } else {
      this.beaconGroup.visible = false;
      this.navArrow.visible = false;
    }
  }

  private updateThirdPersonCamera(dt: number): void {
    const v = this.currentVehicle;
    const dist = v ? v.spec.cameraDist : 5.6;
    const height = v ? v.spec.cameraHeight : 2.35;
    const tx = v ? v.x : this.player.x;
    const ty = v ? v.y + 1.25 : this.player.y + 1.45;
    const tz = v ? v.z : this.player.z;

    const horizDist = dist * Math.cos(this.camPitch);
    const vertOffset = height + dist * Math.sin(this.camPitch) * 0.85;

    _camGoalPos.set(
      tx - Math.sin(this.camYaw) * horizDist,
      ty + vertOffset,
      tz - Math.cos(this.camYaw) * horizDist
    );

    // Subtle decaying camera shake on impact
    if (this.cameraShake > 0.005) {
      _camGoalPos.x += (Math.random() - 0.5) * this.cameraShake;
      _camGoalPos.y += (Math.random() - 0.5) * this.cameraShake;
      this.cameraShake = THREE.MathUtils.damp(this.cameraShake, 0, 10, dt);
    }

    // Dynamic FOV boost at high driving speed
    const speedRatio = v ? Math.min(1, Math.abs(v.speed) / 32) : 0;
    const targetFov = 62 + speedRatio * 10;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
      this.camera.updateProjectionMatrix();
    }

    const posAlpha = 1 - Math.exp(-9 * dt);
    this.camera.position.lerp(_camGoalPos, posAlpha);

    _camLookTarget.set(
      tx + Math.sin(this.camYaw) * (v ? 4.5 : 2.0),
      ty + (v ? 0.45 : 0.25),
      tz + Math.cos(this.camYaw) * (v ? 4.5 : 2.0)
    );
    _curLookTarget.lerp(_camLookTarget, 1 - Math.exp(-12 * dt));
    this.camera.lookAt(_curLookTarget);
  }

  private emitHud(): void {
    const px = this.currentVehicle ? this.currentVehicle.x : this.player.x;
    const py = this.currentVehicle ? this.currentVehicle.y : this.player.y;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.player.z;
    const heading = this.currentVehicle ? this.currentVehicle.heading : this.player.heading;
    const speedKmh = Math.round(
      (this.currentVehicle ? Math.abs(this.currentVehicle.speed) : this.player.speed) * 3.6
    );

    let gpsTarget: { x: number; z: number; label: string } | null = null;
    if (this.activeMission) {
      const m = this.activeMission.mission;
      const isPickup = this.activeMission.stage === 'pickup' && m.pickupX !== undefined && m.pickupZ !== undefined;
      gpsTarget = {
        x: isPickup ? m.pickupX! : m.targetX,
        z: isPickup ? m.pickupZ! : m.targetZ,
        label: isPickup ? 'Pickup Point' : m.title,
      };
    } else if (this.customGps) {
      gpsTarget = this.customGps;
    }

    const gpsDistance = gpsTarget ? Math.round(Math.hypot(px - gpsTarget.x, pz - gpsTarget.z)) : null;

    this.onHudUpdate({
      screen: this.screen,
      playerX: px,
      playerY: py,
      playerZ: pz,
      playerHeading: heading,
      speedKmh,
      isOnFoot: !this.currentVehicle,
      vehicleKind: this.currentVehicle?.spec.kind ?? null,
      vehicleName: this.currentVehicle?.spec.name ?? null,
      nearbyVehicleName: this.nearbyVehicle?.spec.name ?? null,
      nearbyVehicleKind: this.nearbyVehicle?.spec.kind ?? null,
      currentDistrict: getDistrictAt(px, pz),
      timeOfDay: this.timeOfDay,
      weather: this.weather,
      rupees: this.rupees,
      missionsCompleted: this.missionsCompleted,
      activeMission: this.activeMission ? { ...this.activeMission } : null,
      gpsTarget,
      gpsDistance,
      bannerMessage: this.bannerMessage,
      bannerTone: this.bannerTone,
      minimapVehicles: this.vehicles.map((v) => ({
        x: v.x,
        z: v.z,
        kind: v.spec.kind,
        isParked: v.parked,
      })),
      metroPos: { ...this.city.metroPos },
      fps: this.currentFps,
      quality: this.quality,
      muted: this.audio.isMuted(),
      isTouchDevice: this.isTouchDevice,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('blur', this.boundBlur);
    window.removeEventListener('resize', this.boundResize);
    this.renderer.domElement.removeEventListener('mousedown', this.boundMouseDown);
    window.removeEventListener('mousemove', this.boundMouseMove);
    window.removeEventListener('mouseup', this.boundMouseUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.boundContextLost);

    this.audio.dispose();
    this.envRig.dispose();
    this.textures.dispose();
    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

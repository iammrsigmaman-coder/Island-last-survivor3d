import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  DAY_DURATION_SECONDS,
  DEFAULT_SETTINGS,
  GRAPHICS_PRESETS,
  LAKE_CENTER,
  LAKE_RADIUS,
  LAKE_WATER_LEVEL,
  PLAYER_CONFIG,
  SEA_LEVEL,
  SPAWN_POINT,
  WORLD_RADIUS,
} from '../game/config';
import { BUILDING_DEFS } from '../game/craftingData';
import { ITEMS } from '../game/itemsData';
import { ACHIEVEMENTS, QUESTS } from '../game/questData';
import {
  addItemToInventory,
  applyConsumable,
  canAffordIngredients,
  clamp,
  createInitialCounters,
  createNewSaveData,
  evaluateAchievements,
  executeCraft,
  getInventoryCapacity,
  getRecipeById,
  getTimeOfDayPhase,
  isQuestComplete,
  moveInventorySlot,
  removeItemFromInventory,
  stepSurvivalStats,
} from '../game/survivalRules';
import {
  createRng,
  groundHeightAt,
  groundNormalAt,
  isInFreshwaterLake,
  LANDMARKS,
  markExploredAround,
  REGION_NAMES,
  getRegionAt,
  waterHeightAt,
} from '../game/terrainMath';
import {
  BuildingKind,
  EquippedItems,
  FishingState,
  GamePhase,
  GameSettings,
  HudSnapshot,
  InteractionPrompt,
  InventorySlot,
  PlacedBuilding,
  PlayerCounters,
  PlayerStats,
  RegionId,
  ResourceState,
  SaveData,
  ToastMessage,
  WeatherType,
} from '../game/types';
import { SoundEngine } from './audio';
import {
  buildAbandonedCamp,
  buildCaveArch,
  buildPlayerRig,
  buildResourceMesh,
  buildShipwreck,
  buildStructureMesh,
  createModelMaterials,
  ModelMaterials,
  PlayerRig,
} from './models';
import { createProceduralTextures, ProceduralTextureSet } from './proceduralTextures';
import {
  listSaveSlotsSync,
  loadPersistentAchievements,
  saveGameToSlot,
  savePersistentAchievements,
} from './saveSystem';
import { createTerrainAndWater, TerrainAndWater } from './terrainAndWater';
import { WildlifeSystem } from './wildlife';
import { generateIslandResources } from './worldPopulation';

const _v3 = new THREE.Vector3();
const _v3b = new THREE.Vector3();
const _sunDir = new THREE.Vector3();
const _skyCol = new THREE.Color();
const _fogCol = new THREE.Color();
const _hemiSky = new THREE.Color();
const _hemiGround = new THREE.Color();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

interface BurstParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

export class IslandGameEngine {
  private container: HTMLElement;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private isSoftwareGl: boolean;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: ProceduralTextureSet;
  private mats!: ModelMaterials;
  private terrainWater!: TerrainAndWater;
  private playerRig!: PlayerRig;
  private wildlife!: WildlifeSystem;
  private sound: SoundEngine;

  // Lights & sky
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private sunDisc!: THREE.Mesh;
  private moonDisc!: THREE.Mesh;
  private stars!: THREE.Points;
  private cloudsGroup = new THREE.Group();
  private rainLines!: THREE.LineSegments;
  private rainPositions!: Float32Array;
  private grassInstanced!: THREE.InstancedMesh;
  private particles: BurstParticle[] = [];
  private particleCursor = 0;

  // World groups
  private resourcesGroup = new THREE.Group();
  private resourceMeshes = new Map<string, THREE.Group>();
  private resources: ResourceState[] = [];
  private buildingsGroup = new THREE.Group();
  private buildingMeshes = new Map<string, THREE.Group>();
  private campfireLights = new Map<string, THREE.PointLight>();
  private buildGhost: THREE.Group | null = null;
  private buildGhostKind: BuildingKind | null = null;
  private buildGhostRotY = 0;
  private buildGhostValid = false;
  private buildGhostPos = new THREE.Vector3();

  // Simulation state
  private phase: GamePhase = 'title';
  private settings: GameSettings = { ...DEFAULT_SETTINGS };
  private stats: PlayerStats = {
    health: 100,
    hunger: 92,
    thirst: 88,
    stamina: 100,
    energy: 96,
    temperature: 36.9,
  };
  private dayCount = 1;
  private timeOfDay = 0.34;
  private prevDayPhaseNight = false;
  private elapsedSeconds = 0;
  private weather: WeatherType = 'sunny';
  private weatherTimer = 95;
  private thunderTimer = 14;
  private lightningFlash = 0;

  private playerX = SPAWN_POINT.x;
  private playerY = 2;
  private playerZ = SPAWN_POINT.z;
  private playerVy = 0;
  private playerYaw = SPAWN_POINT.yaw;
  private isGrounded = true;
  private isSwimming = false;
  private isUnderwater = false;
  private isCrouching = false;
  private coyoteTimer = 0;
  private walkDist = 0;
  private swingTimer = 0;
  private footstepAccum = 0;
  private trauma = 0;

  private camYaw = SPAWN_POINT.yaw + Math.PI; // Behind player looking inland
  private camPitch = 0.3;
  private camDist = 7.4;
  private camPosCurrent = new THREE.Vector3(18, 9, 78);
  private camLookCurrent = new THREE.Vector3(12, 3, 52);

  private inventory: (InventorySlot | null)[] = new Array(24).fill(null);
  private equipped: EquippedItems = { hand: null, backpack: null, clothing: null };
  private activeHotbarIndex = 0;
  private buildings: PlacedBuilding[] = [];
  private depletedResources: Record<string, number> = {};
  private discoveredRegions: RegionId[] = ['beach'];
  private exploredGrid: number[] = [];
  private completedQuests: string[] = [];
  private activeQuestId = QUESTS[0].id;
  private unlockedAchievements: string[] = [];
  private counters: PlayerCounters = createInitialCounters();
  private markers: Array<{ id: string; label: string; x: number; z: number }> = [];
  private deathReason: string | null = null;
  private buildMode: BuildingKind | null = null;
  private fishing: FishingState = {
    active: false,
    phase: 'idle',
    timer: 0,
    biteWindow: 0,
    reelProgress: 0,
  };
  private fishingBobber!: THREE.Mesh;
  private toasts: ToastMessage[] = [];
  private nextToastId = 1;
  private interaction: InteractionPrompt | null = null;
  private isNearFire = false;
  private isSheltered = false;
  private hasWorkbenchNearby = false;
  private nearCampfireId: string | null = null;
  private nearChestId: string | null = null;
  private nearWaterCollectorId: string | null = null;

  // Input state
  private keys = new Set<string>();
  private dragActive = false;
  private dragLastX = 0;
  private dragLastY = 0;
  private touchMove = { x: 0, y: 0 };
  private touchSprint = false;
  private modalOpen = false;

  // Loop & timing
  private frameId = 0;
  private lastTime = 0;
  private hudAccum = 0;
  private autoSaveAccum = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver | null = null;
  private contextLost = false;
  private isMobileLayout = false;

  constructor(container: HTMLElement, onHudUpdate: (snap: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.isMobileLayout = window.innerWidth <= 900 || 'ontouchstart' in window;
    this.sound = new SoundEngine(this.settings);

    const persistentAch = loadPersistentAchievements();
    const initial = createNewSaveData('Auto Save');
    this.applySaveState(initial);
    this.unlockedAchievements = Array.from(new Set([...this.unlockedAchievements, ...persistentAch]));

    this.initThree();
    this.bindEvents();
    this.emitHud();

    // Sync body state for testable transitions
    document.body.dataset.state = this.phase;

    this.lastTime = performance.now();
    this.tick();
  }

  private initThree(): void {
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    const preset = GRAPHICS_PRESETS[this.settings.graphicsPreset];
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, preset.pixelRatioCap)
    );
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && preset.shadowsEnabled;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.contextLost = true;
    });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.contextLost = false;
    });

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#7fc8e8');
    this.scene.fog = new THREE.FogExp2('#a6d8eb', 0.0042);

    // Zero-dependency RoomEnvironment for authentic PBR reflections on iron/water/shells
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.42;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(58, w / h, 0.25, 520);
    this.camera.position.copy(this.camPosCurrent);

    // Warm/cool tropical lighting rig
    this.hemiLight = new THREE.HemisphereLight('#a8dcff', '#5c6b42', 0.92);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff1d4', 2.25);
    this.sunLight.position.set(60, 85, 45);
    this.sunLight.castShadow = !this.isSoftwareGl && preset.shadowsEnabled;
    this.sunLight.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
    const d = 62;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 220;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight('#6ebce0', 0.55);
    this.rimLight.position.set(-55, 38, -60);
    this.scene.add(this.rimLight);

    // Sky visuals: Sun disc, Moon disc, Stars, Stylized drifting clouds
    this.sunDisc = new THREE.Mesh(
      new THREE.CircleGeometry(14, 24),
      new THREE.MeshBasicMaterial({ color: '#fff3c4', fog: false })
    );
    this.scene.add(this.sunDisc);

    this.moonDisc = new THREE.Mesh(
      new THREE.CircleGeometry(9, 20),
      new THREE.MeshBasicMaterial({ color: '#d8e4f5', fog: false })
    );
    this.scene.add(this.moonDisc);

    const starCount = 480;
    const starPos = new Float32Array(starCount * 3);
    const sRng = createRng(777);
    for (let i = 0; i < starCount; i++) {
      const th = sRng() * Math.PI * 2;
      const ph = Math.acos(sRng() * 0.85 + 0.1);
      const r = 290;
      starPos[i * 3] = Math.sin(ph) * Math.cos(th) * r;
      starPos[i * 3 + 1] = Math.cos(ph) * r;
      starPos[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: '#eef4ff', size: 1.8, sizeAttenuation: false, transparent: true, opacity: 0, fog: false })
    );
    this.scene.add(this.stars);

    // Drifting low-poly tropical clouds
    const cloudMat = new THREE.MeshStandardMaterial({ color: '#f7f9fc', roughness: 0.96, flatShading: true });
    const cRng = createRng(321);
    for (let i = 0; i < 16; i++) {
      const cg = new THREE.Group();
      for (let p = 0; p < 3; p++) {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(6 + cRng() * 5, 0), cloudMat);
        puff.position.set((p - 1) * 8, cRng() * 2, (cRng() - 0.5) * 4);
        puff.scale.set(1.5, 0.55, 1.0);
        cg.add(puff);
      }
      cg.position.set((cRng() - 0.5) * 280, 58 + cRng() * 22, (cRng() - 0.5) * 280);
      cg.userData.speed = 1.2 + cRng() * 1.4;
      this.cloudsGroup.add(cg);
    }
    this.scene.add(this.cloudsGroup);

    // Procedural textures & materials
    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.mats = createModelMaterials(this.textures);

    // Terrain + custom GLSL Ocean + Freshwater Lake + Waterfall
    this.terrainWater = createTerrainAndWater(this.textures, preset.terrainSegments, preset.waterSegments);
    this.scene.add(this.terrainWater.terrainMesh);
    this.scene.add(this.terrainWater.oceanMesh);
    this.scene.add(this.terrainWater.lakeMesh);
    this.scene.add(this.terrainWater.waterfallGroup);

    // Major World Landmarks
    const wreck = buildShipwreck(this.mats);
    wreck.position.set(24, -0.35, 76);
    wreck.rotation.y = -0.68;
    this.scene.add(wreck);

    const camp = buildAbandonedCamp(this.mats);
    camp.position.set(4, groundHeightAt(4, 36), 36);
    this.scene.add(camp);

    const cave = buildCaveArch(this.mats);
    cave.position.set(-36, groundHeightAt(-36, -42) - 0.4, -42);
    cave.rotation.y = 0.65;
    this.scene.add(cave);

    // Instanced tropical grass tufts across meadow/forest terrain
    const grassGeo = new THREE.ConeGeometry(0.18, 0.72, 3);
    grassGeo.translate(0, 0.36, 0);
    const grassMat = new THREE.MeshStandardMaterial({ color: '#619942', roughness: 0.88, flatShading: true });
    this.grassInstanced = new THREE.InstancedMesh(grassGeo, grassMat, preset.grassCount);
    const gRng = createRng(5150);
    let gi = 0;
    const tint = new THREE.Color();
    for (let attempt = 0; attempt < preset.grassCount * 4 && gi < preset.grassCount; attempt++) {
      const a = gRng() * Math.PI * 2;
      const r = Math.sqrt(gRng()) * 78;
      const gx = Math.cos(a) * r;
      const gz = Math.sin(a) * r;
      const gh = groundHeightAt(gx, gz);
      const lakeDist = Math.hypot(gx - LAKE_CENTER.x, gz - LAKE_CENTER.z);
      if (gh < 2.6 || gh > 12.2 || lakeDist < LAKE_RADIUS + 1.5) continue;
      _quat.setFromEuler(new THREE.Euler(0, gRng() * Math.PI * 2, (gRng() - 0.5) * 0.25));
      const sc = 0.65 + gRng() * 0.9;
      _scale.set(sc, sc * (0.8 + gRng() * 0.7), sc);
      _mat4.compose(_v3.set(gx, gh - 0.05, gz), _quat, _scale);
      this.grassInstanced.setMatrixAt(gi, _mat4);
      tint.setHSL(0.24 + (gRng() - 0.5) * 0.05, 0.46, 0.36 + gRng() * 0.14);
      this.grassInstanced.setColorAt(gi, tint);
      gi++;
    }
    this.grassInstanced.count = gi;
    this.grassInstanced.instanceMatrix.needsUpdate = true;
    if (this.grassInstanced.instanceColor) this.grassInstanced.instanceColor.needsUpdate = true;
    this.grassInstanced.computeBoundingSphere();
    this.scene.add(this.grassInstanced);

    // Populate island resource nodes
    this.scene.add(this.resourcesGroup);
    this.populateResources(preset.treeCount, preset.rockCount);

    // Placed base buildings container
    this.scene.add(this.buildingsGroup);
    this.rebuildBuildingMeshes();

    // Player character rig
    this.playerRig = buildPlayerRig(this.mats);
    this.playerY = groundHeightAt(this.playerX, this.playerZ);
    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.playerRig.setBackpackVisible(Boolean(this.equipped.backpack));
    this.playerRig.setTool(this.equipped.hand);
    this.scene.add(this.playerRig.root);

    // Fishing bobber
    this.fishingBobber = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 0),
      new THREE.MeshBasicMaterial({ color: '#e8483c' })
    );
    this.fishingBobber.visible = false;
    this.scene.add(this.fishingBobber);

    // Wildlife AI system
    this.wildlife = new WildlifeSystem(preset.wildlifeLimit, (dmg, src) => this.applyDamage(dmg, src));
    this.scene.add(this.wildlife.group);

    // Rain particle streaks
    const rainCount = preset.rainCount;
    this.rainPositions = new Float32Array(rainCount * 6);
    const rRng = createRng(888);
    for (let i = 0; i < rainCount; i++) {
      const rx = (rRng() - 0.5) * 60;
      const ry = rRng() * 28;
      const rz = (rRng() - 0.5) * 60;
      this.rainPositions[i * 6] = rx;
      this.rainPositions[i * 6 + 1] = ry;
      this.rainPositions[i * 6 + 2] = rz;
      this.rainPositions[i * 6 + 3] = rx;
      this.rainPositions[i * 6 + 4] = ry - 1.1;
      this.rainPositions[i * 6 + 5] = rz;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainLines = new THREE.LineSegments(
      rainGeo,
      new THREE.LineBasicMaterial({ color: '#d0e8f5', transparent: true, opacity: 0.45 })
    );
    this.rainLines.visible = false;
    this.rainLines.frustumCulled = false;
    this.scene.add(this.rainLines);

    // Pooled burst particles (wood chips, stone sparks, water splashes, leaves)
    const pGeo = new THREE.DodecahedronGeometry(0.12, 0);
    for (let i = 0; i < 42; i++) {
      const pMat = new THREE.MeshBasicMaterial({ color: '#fff' });
      const m = new THREE.Mesh(pGeo, pMat);
      m.visible = false;
      this.scene.add(m);
      this.particles.push({ mesh: m, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.5 });
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
  }

  private populateResources(treeCount: number, rockCount: number): void {
    this.resourcesGroup.clear();
    this.resourceMeshes.clear();
    this.resources = generateIslandResources(treeCount, rockCount);
    const castShadow = !this.isSoftwareGl && GRAPHICS_PRESETS[this.settings.graphicsPreset].shadowsEnabled;

    for (const res of this.resources) {
      const depletedAt = this.depletedResources[res.id];
      if (depletedAt !== undefined && this.elapsedSeconds - depletedAt < res.respawnSeconds) {
        res.depletedAt = depletedAt;
        res.hp = 0;
        continue;
      }
      const mesh = buildResourceMesh(res, this.mats, castShadow);
      mesh.position.set(res.x, res.y, res.z);
      this.resourcesGroup.add(mesh);
      this.resourceMeshes.set(res.id, mesh);
    }
  }

  private rebuildBuildingMeshes(): void {
    this.buildingsGroup.clear();
    this.buildingMeshes.clear();
    this.campfireLights.clear();
    const castShadow = !this.isSoftwareGl && GRAPHICS_PRESETS[this.settings.graphicsPreset].shadowsEnabled;

    for (const b of this.buildings) {
      this.addBuildingMesh(b, castShadow);
    }
  }

  private addBuildingMesh(b: PlacedBuilding, castShadow = true): void {
    const m = buildStructureMesh(b.kind, this.mats, castShadow);
    m.position.set(b.x, b.y, b.z);
    m.rotation.y = b.rotY;
    this.buildingsGroup.add(m);
    this.buildingMeshes.set(b.id, m);

    if (b.kind === 'campfire' && this.campfireLights.size < 4) {
      const pl = new THREE.PointLight('#ff9638', 3.4, 16, 1.5);
      pl.position.set(b.x, b.y + 1.15, b.z);
      this.buildingsGroup.add(pl);
      this.campfireLights.set(b.id, pl);
    }
  }

  private spawnBurst(x: number, y: number, z: number, colorHex: string, count = 8): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor % this.particles.length];
      this.particleCursor++;
      p.mesh.position.set(x, y, z);
      (p.mesh.material as THREE.MeshBasicMaterial).color.set(colorHex);
      p.mesh.visible = true;
      p.mesh.scale.setScalar(0.8 + Math.random() * 0.7);
      const a = Math.random() * Math.PI * 2;
      const sp = 1.6 + Math.random() * 3.8;
      p.vx = Math.cos(a) * sp;
      p.vy = 2.6 + Math.random() * 3.5;
      p.vz = Math.sin(a) * sp;
      p.maxLife = 0.4 + Math.random() * 0.35;
      p.life = p.maxLife;
    }
  }

  private handleResize(): void {
    if (this.disposed || !this.renderer) return;
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.isMobileLayout = window.innerWidth <= 900 || 'ontouchstart' in window;
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (this.phase === 'title') {
      if (code === 'Enter' || code === 'Space') {
        e.preventDefault();
        this.startNewGame();
      }
      return;
    }

    if (code === 'Escape') {
      if (this.buildMode) {
        this.cancelBuildMode();
        return;
      }
      if (this.phase === 'playing' && !this.modalOpen) {
        this.setPaused(true);
      } else if (this.phase === 'paused') {
        this.setPaused(false);
      }
      return;
    }

    if (code === 'KeyP' && !this.modalOpen) {
      if (this.phase === 'playing') this.setPaused(true);
      else if (this.phase === 'paused') this.setPaused(false);
      return;
    }

    if (this.phase !== 'playing') return;

    this.keys.add(code);
    this.sound.unlock();

    if (code === 'Space' && !this.modalOpen) {
      e.preventDefault();
      if (this.isGrounded || this.coyoteTimer > 0) {
        this.playerVy = PLAYER_CONFIG.jumpVelocity;
        this.isGrounded = false;
        this.coyoteTimer = 0;
        this.sound.playFootstep('sand');
      } else if (this.isSwimming) {
        this.playerVy = 4.2;
      }
    } else if (code === 'KeyE' && !this.modalOpen) {
      this.performInteract();
    } else if (code === 'KeyR' && this.buildMode) {
      this.rotateBuildGhost();
    } else if (code === 'KeyZ' && !this.modalOpen) {
      this.isCrouching = !this.isCrouching;
    } else if (code.startsWith('Digit') && !this.modalOpen) {
      const idx = parseInt(code.replace('Digit', ''), 10) - 1;
      if (idx >= 0 && idx < 8) {
        this.selectHotbarSlot(idx);
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onBlur = () => {
    this.keys.clear();
    this.dragActive = false;
    this.touchMove = { x: 0, y: 0 };
    this.touchSprint = false;
  };

  private onPointerDown = (e: PointerEvent) => {
    if (this.phase !== 'playing' || this.modalOpen) return;
    if (e.target !== this.renderer.domElement) return;
    this.sound.unlock();
    if (this.buildMode && e.button === 0) {
      this.confirmBuildPlacement();
      return;
    }
    this.dragActive = true;
    this.dragLastX = e.clientX;
    this.dragLastY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.dragActive || this.phase !== 'playing' || this.modalOpen) return;
    const dx = e.clientX - this.dragLastX;
    const dy = e.clientY - this.dragLastY;
    this.dragLastX = e.clientX;
    this.dragLastY = e.clientY;
    this.rotateCamera(dx, dy);
  };

  private onPointerUp = () => {
    this.dragActive = false;
  };

  private onWheel = (e: WheelEvent) => {
    if (this.phase !== 'playing' || this.modalOpen) return;
    this.camDist = clamp(this.camDist + Math.sign(e.deltaY) * 0.85, 3.8, 15.0);
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    this.renderer.domElement.addEventListener('wheel', this.onWheel, { passive: true });
  }

  public rotateCamera(dx: number, dy: number): void {
    const sens = 0.0055 * this.settings.mouseSensitivity;
    this.camYaw -= dx * sens;
    const dir = this.settings.invertY ? -1 : 1;
    this.camPitch = clamp(this.camPitch + dy * sens * dir, -0.05, 1.05);
  }

  public setTouchMove(x: number, y: number): void {
    this.touchMove.x = clamp(x, -1, 1);
    this.touchMove.y = clamp(y, -1, 1);
  }

  public setTouchSprint(s: boolean): void {
    this.touchSprint = s;
  }

  public triggerJump(): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    if (this.isGrounded || this.coyoteTimer > 0) {
      this.playerVy = PLAYER_CONFIG.jumpVelocity;
      this.isGrounded = false;
      this.coyoteTimer = 0;
    }
  }

  public setModalOpen(open: boolean): void {
    this.modalOpen = open;
    if (open) {
      this.keys.clear();
      this.dragActive = false;
    }
  }

  // Toast helper
  private addToast(text: string, tone: ToastMessage['tone'] = 'info'): void {
    const id = this.nextToastId++;
    this.toasts = [...this.toasts.slice(-3), { id, text, tone }];
    window.setTimeout(() => {
      this.toasts = this.toasts.filter((t) => t.id !== id);
      this.emitHud();
    }, 3400);
  }

  // Public state actions called by React shell
  public startNewGame(fromGesture = true): void {
    if (fromGesture) this.sound.unlock();
    const save = createNewSaveData('Auto Save');
    const ach = loadPersistentAchievements();
    this.applySaveState(save);
    this.unlockedAchievements = Array.from(new Set([...this.unlockedAchievements, ...ach, 'first_steps']));
    savePersistentAchievements(this.unlockedAchievements);
    this.rebuildBuildingMeshes();
    this.populateResources(
      GRAPHICS_PRESETS[this.settings.graphicsPreset].treeCount,
      GRAPHICS_PRESETS[this.settings.graphicsPreset].rockCount
    );
    this.deathReason = null;
    this.phase = 'playing';
    this.keys.clear();
    document.body.dataset.state = 'playing';
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    this.addToast('Stranded on Suncrest Beach. Gather sticks, stones, and fiber.', 'quest');
    this.emitHud();
  }

  public loadGame(data: SaveData): void {
    this.sound.unlock();
    this.applySaveState(data);
    this.rebuildBuildingMeshes();
    this.populateResources(
      GRAPHICS_PRESETS[this.settings.graphicsPreset].treeCount,
      GRAPHICS_PRESETS[this.settings.graphicsPreset].rockCount
    );
    this.deathReason = null;
    this.phase = 'playing';
    this.keys.clear();
    document.body.dataset.state = 'playing';
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    this.addToast(`Loaded "${data.slotName}" · Day ${data.dayCount}`, 'info');
    this.emitHud();
  }

  private applySaveState(save: SaveData): void {
    this.dayCount = save.dayCount;
    this.timeOfDay = save.timeOfDay;
    this.elapsedSeconds = save.elapsedSeconds;
    this.weather = save.weather;
    this.weatherTimer = save.weatherTimer;
    this.playerX = save.player.x;
    this.playerY = save.player.y;
    this.playerZ = save.player.z;
    this.playerYaw = save.player.yaw;
    this.camYaw = this.playerYaw + Math.PI;
    this.stats = { ...save.player.stats };
    this.equipped = { ...save.player.equipped };
    this.inventory = save.player.inventory.map((s) => (s ? { ...s } : null));
    this.activeHotbarIndex = save.player.activeHotbarIndex;
    this.isCrouching = save.player.isCrouching;
    this.buildings = save.buildings.map((b) => ({ ...b }));
    this.depletedResources = { ...save.depletedResources };
    this.discoveredRegions = [...save.discoveredRegions];
    this.exploredGrid = [...save.exploredGrid];
    this.completedQuests = [...save.completedQuests];
    this.activeQuestId = save.activeQuestId;
    this.unlockedAchievements = [...save.unlockedAchievements];
    this.counters = {
      ...createInitialCounters(),
      ...save.counters,
      itemsCollected: { ...save.counters.itemsCollected },
      itemsCrafted: { ...save.counters.itemsCrafted },
      buildingsBuilt: { ...save.counters.buildingsBuilt },
    };
    this.markers = save.markers.map((m) => ({ ...m }));
    this.settings = { ...DEFAULT_SETTINGS, ...save.settings };
    this.sound.updateSettings(this.settings);
    if (this.playerRig) {
      this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
      this.playerRig.setBackpackVisible(Boolean(this.equipped.backpack));
      this.playerRig.setTool(this.equipped.hand);
    }
  }

  public buildSavePayload(slotName = 'Auto Save'): SaveData {
    return {
      version: 2,
      savedAt: Date.now(),
      slotName,
      dayCount: this.dayCount,
      timeOfDay: this.timeOfDay,
      elapsedSeconds: this.elapsedSeconds,
      weather: this.weather,
      weatherTimer: this.weatherTimer,
      player: {
        x: this.playerX,
        y: this.playerY,
        z: this.playerZ,
        yaw: this.playerYaw,
        stats: { ...this.stats },
        equipped: { ...this.equipped },
        inventory: this.inventory.map((s) => (s ? { ...s } : null)),
        activeHotbarIndex: this.activeHotbarIndex,
        isCrouching: this.isCrouching,
      },
      buildings: this.buildings.map((b) => ({ ...b })),
      depletedResources: { ...this.depletedResources },
      discoveredRegions: [...this.discoveredRegions],
      exploredGrid: [...this.exploredGrid],
      completedQuests: [...this.completedQuests],
      activeQuestId: this.activeQuestId,
      unlockedAchievements: [...this.unlockedAchievements],
      counters: {
        ...this.counters,
        itemsCollected: { ...this.counters.itemsCollected },
        itemsCrafted: { ...this.counters.itemsCrafted },
        buildingsBuilt: { ...this.counters.buildingsBuilt },
      },
      markers: this.markers.map((m) => ({ ...m })),
      settings: { ...this.settings },
    };
  }

  public async saveToSlot(slotKey: string, slotName: string): Promise<void> {
    await saveGameToSlot(slotKey, this.buildSavePayload(slotName));
    this.addToast(`Saved "${slotName}"`, 'gain');
    this.emitHud();
  }

  public setPaused(p: boolean): void {
    if (this.phase !== 'playing' && this.phase !== 'paused') return;
    this.phase = p ? 'paused' : 'playing';
    document.body.dataset.state = this.phase;
    this.keys.clear();
    if (p) {
      this.sound.setMuted(true);
    } else {
      this.sound.setMuted(false);
    }
    this.emitHud();
  }

  public returnToTitle(): void {
    this.cancelBuildMode();
    this.modalOpen = false;
    this.phase = 'title';
    document.body.dataset.state = 'title';
    this.sound.setMuted(false);
    this.emitHud();
  }

  public toggleMute(): void {
    this.sound.unlock();
    this.sound.setMuted(!this.sound.isMuted());
    this.emitHud();
  }

  public updateSettings(patch: Partial<GameSettings>): void {
    this.settings = { ...this.settings, ...patch };
    this.sound.updateSettings(this.settings);
    if (patch.graphicsPreset) {
      const p = GRAPHICS_PRESETS[patch.graphicsPreset];
      this.renderer.setPixelRatio(
        this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, p.pixelRatioCap)
      );
      this.renderer.shadowMap.enabled = !this.isSoftwareGl && p.shadowsEnabled;
      this.sunLight.castShadow = !this.isSoftwareGl && p.shadowsEnabled;
    }
    this.emitHud();
  }

  // Inventory actions
  public selectHotbarSlot(index: number): void {
    this.activeHotbarIndex = clamp(index, 0, 7);
    const slot = this.inventory[this.activeHotbarIndex];
    if (slot) {
      const def = ITEMS[slot.itemId];
      if (def?.equipSlot === 'hand') {
        this.equipped.hand = slot.itemId;
        this.playerRig.setTool(slot.itemId);
      }
    }
    this.emitHud();
  }

  public useOrEquipSlot(index: number): void {
    const slot = this.inventory[index];
    if (!slot) return;
    const def = ITEMS[slot.itemId];
    if (!def) return;

    if (def.equipSlot) {
      this.equipped[def.equipSlot] = def.id;
      if (def.equipSlot === 'hand') this.playerRig.setTool(def.id);
      if (def.equipSlot === 'backpack') {
        this.playerRig.setBackpackVisible(true);
        const cap = getInventoryCapacity(this.equipped);
        while (this.inventory.length < cap) this.inventory.push(null);
      }
      this.sound.playGather('pickup');
      this.addToast(`Equipped ${def.name}`, 'info');
      this.emitHud();
      return;
    }

    const res = applyConsumable(this.stats, def.id);
    if (!res.ok) {
      this.addToast(res.message, 'info');
      this.emitHud();
      return;
    }
    this.stats = res.stats;
    if (def.category === 'water') {
      this.counters.waterDrunk++;
      this.sound.playEatDrink(true);
    } else {
      this.sound.playEatDrink(false);
    }
    const rem = removeItemFromInventory(this.inventory, def.id, 1);
    this.inventory = rem.inventory;
    this.addToast(res.message, def.unsafeWater ? 'warn' : 'gain');
    this.checkProgression();
    this.emitHud();
  }

  public dropSlot(index: number): void {
    const slot = this.inventory[index];
    if (!slot) return;
    const name = ITEMS[slot.itemId]?.name ?? slot.itemId;
    this.inventory[index] = null;
    this.addToast(`Dropped ${slot.quantity}× ${name}`, 'info');
    this.emitHud();
  }

  public swapSlots(from: number, to: number): void {
    this.inventory = moveInventorySlot(this.inventory, from, to);
    this.emitHud();
  }

  public craftRecipe(recipeId: string): void {
    const recipe = getRecipeById(recipeId);
    if (!recipe) return;
    const cap = getInventoryCapacity(this.equipped);
    const result = executeCraft(recipe, this.inventory, cap, {
      hasWorkbench: this.hasWorkbenchNearby,
      hasCampfire: Boolean(this.nearCampfireId),
    });
    if (!result.ok) {
      this.addToast(result.reason ?? 'Cannot craft', 'warn');
      this.emitHud();
      return;
    }
    this.inventory = result.inventory;
    const outDef = ITEMS[recipe.outputItemId];
    this.counters.itemsCrafted[recipe.outputItemId] =
      (this.counters.itemsCrafted[recipe.outputItemId] ?? 0) + recipe.outputQty;
    if (recipe.category === 'cooking') {
      this.counters.foodCooked += recipe.outputQty;
    }
    if (outDef?.equipSlot === 'hand' && !this.equipped.hand) {
      this.equipped.hand = outDef.id;
      this.playerRig.setTool(outDef.id);
    }
    if (outDef?.equipSlot === 'backpack') {
      this.equipped.backpack = outDef.id;
      this.playerRig.setBackpackVisible(true);
      const nextCap = getInventoryCapacity(this.equipped);
      while (this.inventory.length < nextCap) this.inventory.push(null);
    }
    this.sound.playCraft();
    this.addToast(`Crafted ${recipe.outputQty}× ${outDef?.name ?? recipe.outputItemId}`, 'gain');
    this.checkProgression();
    this.emitHud();
  }

  // Building System
  public enterBuildMode(kind: BuildingKind): void {
    const def = BUILDING_DEFS[kind];
    if (!canAffordIngredients(this.inventory, def.cost)) {
      this.addToast(`Need more materials for ${def.name}`, 'warn');
      this.emitHud();
      return;
    }
    this.cancelBuildMode();
    this.buildMode = kind;
    this.buildGhostKind = kind;
    this.buildGhostRotY = this.playerYaw;
    this.buildGhost = buildStructureMesh(kind, this.mats, false);
    this.buildGhost.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.material = new THREE.MeshBasicMaterial({
          color: '#34d399',
          transparent: true,
          opacity: 0.55,
          wireframe: false,
        });
      }
    });
    this.scene.add(this.buildGhost);
    this.addToast(`Placing ${def.name} · Click to build · R rotate · Esc cancel`, 'info');
    this.emitHud();
  }

  public rotateBuildGhost(): void {
    this.buildGhostRotY += Math.PI / 4;
  }

  public cancelBuildMode(): void {
    this.buildMode = null;
    this.buildGhostKind = null;
    if (this.buildGhost) {
      this.scene.remove(this.buildGhost);
      this.buildGhost = null;
    }
    this.emitHud();
  }

  public confirmBuildPlacement(): void {
    if (!this.buildMode || !this.buildGhost) return;
    if (!this.buildGhostValid) {
      this.addToast('Cannot place here — find flatter dry ground', 'warn');
      return;
    }
    const def = BUILDING_DEFS[this.buildMode];
    if (!canAffordIngredients(this.inventory, def.cost)) {
      this.addToast('Not enough materials', 'warn');
      this.cancelBuildMode();
      return;
    }

    let nextInv = this.inventory;
    for (const c of def.cost) {
      nextInv = removeItemFromInventory(nextInv, c.itemId, c.quantity).inventory;
    }
    this.inventory = nextInv;

    const placed: PlacedBuilding = {
      id: `bld_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      kind: this.buildMode,
      x: this.buildGhostPos.x,
      y: this.buildGhostPos.y,
      z: this.buildGhostPos.z,
      rotY: this.buildGhostRotY,
      builtAt: this.elapsedSeconds,
      fuel: this.buildMode === 'campfire' ? 100 : undefined,
      waterLevel: this.buildMode === 'water_collector' ? 40 : undefined,
      storedItems: this.buildMode === 'chest' ? [] : undefined,
    };
    this.buildings.push(placed);
    this.addBuildingMesh(placed, !this.isSoftwareGl && GRAPHICS_PRESETS[this.settings.graphicsPreset].shadowsEnabled);
    this.counters.buildingsBuilt[this.buildMode] = (this.counters.buildingsBuilt[this.buildMode] ?? 0) + 1;
    this.spawnBurst(placed.x, placed.y + 0.8, placed.z, '#d9b27a', 12);
    this.sound.playBuild();
    this.addToast(`Built ${def.name}`, 'gain');
    this.cancelBuildMode();
    this.checkProgression();
    this.emitHud();
  }

  public removeBuilding(id: string): void {
    const idx = this.buildings.findIndex((b) => b.id === id);
    if (idx === -1) return;
    const b = this.buildings[idx];
    const def = BUILDING_DEFS[b.kind];
    this.buildings.splice(idx, 1);
    const mesh = this.buildingMeshes.get(id);
    if (mesh) {
      this.buildingsGroup.remove(mesh);
      this.buildingMeshes.delete(id);
    }
    const pl = this.campfireLights.get(id);
    if (pl) {
      this.buildingsGroup.remove(pl);
      this.campfireLights.delete(id);
    }
    // Refund ~50% materials
    const cap = getInventoryCapacity(this.equipped);
    for (const c of def.cost) {
      const refund = Math.max(1, Math.floor(c.quantity * 0.5));
      this.inventory = addItemToInventory(this.inventory, c.itemId, refund, cap).inventory;
    }
    this.addToast(`Dismantled ${def.name}`, 'info');
    this.emitHud();
  }

  public depositToChest(chestId: string, invIdx: number): void {
    const b = this.buildings.find((x) => x.id === chestId && x.kind === 'chest');
    const slot = this.inventory[invIdx];
    if (!b || !slot) return;
    if (!b.storedItems) b.storedItems = [];
    if (b.storedItems.length >= 16) {
      this.addToast('Storage chest is full', 'warn');
      return;
    }
    b.storedItems.push({ ...slot });
    this.inventory[invIdx] = null;
    this.sound.playGather('pickup');
    this.emitHud();
  }

  public withdrawFromChest(chestId: string, chestIdx: number): void {
    const b = this.buildings.find((x) => x.id === chestId && x.kind === 'chest');
    if (!b || !b.storedItems || !b.storedItems[chestIdx]) return;
    const item = b.storedItems[chestIdx];
    const cap = getInventoryCapacity(this.equipped);
    const add = addItemToInventory(this.inventory, item.itemId, item.quantity, cap);
    if (add.added <= 0) {
      this.addToast('Inventory full', 'warn');
      return;
    }
    this.inventory = add.inventory;
    b.storedItems.splice(chestIdx, 1);
    this.sound.playGather('pickup');
    this.emitHud();
  }

  public addMarker(label: string): void {
    this.markers.push({
      id: `mk_${Date.now()}`,
      label: label.trim() || 'Waypoint',
      x: this.playerX,
      z: this.playerZ,
    });
    this.addToast(`Pinned marker "${label || 'Waypoint'}"`, 'info');
    this.emitHud();
  }

  public removeMarker(id: string): void {
    this.markers = this.markers.filter((m) => m.id !== id);
    this.emitHud();
  }

  private gainItem(itemId: string, qty: number): boolean {
    const cap = getInventoryCapacity(this.equipped);
    const res = addItemToInventory(this.inventory, itemId, qty, cap);
    if (res.added <= 0) {
      this.addToast('Inventory full — drop or store items', 'warn');
      return false;
    }
    this.inventory = res.inventory;
    this.counters.itemsCollected[itemId] = (this.counters.itemsCollected[itemId] ?? 0) + res.added;
    const def = ITEMS[itemId];
    this.addToast(`+${res.added} ${def?.name ?? itemId}`, 'gain');
    this.checkProgression();
    return true;
  }

  public performInteract(): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();

    // Handle active fishing cast/reel
    if (this.fishing.active) {
      if (this.fishing.phase === 'bite') {
        const catchPool = this.equipped.hand === 'deep_rod' ? ['raw_fish', 'raw_fish', 'raw_fish'] : ['raw_fish'];
        const caught = catchPool[0];
        this.gainItem(caught, 1);
        this.counters.fishCaught++;
        this.sound.playQuestFanfare();
        this.spawnBurst(this.fishingBobber.position.x, this.fishingBobber.position.y + 0.3, this.fishingBobber.position.z, '#9eeaf2', 14);
        this.addToast('Reeled in a fresh island fish!', 'gain');
        this.stopFishing();
        this.checkProgression();
      } else {
        this.stopFishing();
        this.addToast('Reeled line in early.', 'info');
      }
      this.emitHud();
      return;
    }

    if (this.buildMode) {
      this.confirmBuildPlacement();
      return;
    }

    if (!this.interaction) {
      // Allow casting fishing rod anywhere near water
      if (
        (this.equipped.hand === 'fishing_rod' || this.equipped.hand === 'deep_rod') &&
        (groundHeightAt(this.playerX, this.playerZ) < 2.2 ||
          Math.hypot(this.playerX - LAKE_CENTER.x, this.playerZ - LAKE_CENTER.z) < LAKE_RADIUS + 4.5)
      ) {
        this.startFishing();
      }
      return;
    }

    const prompt = this.interaction;
    this.swingTimer = 0.34;

    if (prompt.kind === 'gather' || prompt.kind === 'loot') {
      const res = this.resources.find((r) => r.id === prompt.targetId && r.hp > 0);
      if (!res) return;
      const toolDef = this.equipped.hand ? ITEMS[this.equipped.hand] : undefined;
      let dmg = 1;
      if (
        (res.kind === 'palm_tree' || res.kind === 'banana_tree' || res.kind === 'jungle_tree' || res.kind === 'driftwood') &&
        toolDef?.toolKind === 'axe'
      ) {
        dmg = toolDef.toolPower ?? 2;
      } else if (
        (res.kind === 'rock_node' || res.kind === 'iron_ore' || res.kind === 'coal') &&
        toolDef?.toolKind === 'pickaxe'
      ) {
        dmg = toolDef.toolPower ?? 2;
      }

      res.hp -= dmg;
      this.trauma = Math.min(0.45, this.trauma + 0.14);

      if (res.kind === 'palm_tree' || res.kind === 'banana_tree' || res.kind === 'jungle_tree') {
        this.sound.playGather('chop');
        this.spawnBurst(res.x, res.y + 1.2, res.z, '#a87d4b', 8);
      } else if (res.kind === 'rock_node' || res.kind === 'iron_ore' || res.kind === 'coal') {
        this.sound.playGather('mine');
        this.spawnBurst(res.x, res.y + 0.7, res.z, '#aeb8bd', 8);
      } else {
        this.sound.playGather('pickup');
        this.spawnBurst(res.x, res.y + 0.4, res.z, '#e8d7a5', 6);
      }

      if (res.hp <= 0) {
        this.harvestResource(res);
      } else {
        this.addToast(`Harvesting ${prompt.label.replace(/^Collect |^Chop |^Mine |^Search /, '')} (${res.hp}/${res.maxHp})`, 'info');
      }
      this.emitHud();
    } else if (prompt.kind === 'drink') {
      this.stats.thirst = clamp(this.stats.thirst + 42, 0, 100);
      this.counters.waterDrunk++;
      this.sound.playEatDrink(true);
      this.addToast('Drank cool freshwater from Lagoon Springs', 'gain');
      this.checkProgression();
      this.emitHud();
    } else if (prompt.kind === 'collect_water') {
      const b = this.buildings.find((x) => x.id === prompt.targetId);
      if (b && (b.waterLevel ?? 0) >= 25) {
        b.waterLevel = (b.waterLevel ?? 0) - 25;
        this.gainItem('clean_water', 1);
        this.sound.playEatDrink(true);
      } else {
        this.addToast('Collector is still filling with rain/dew.', 'info');
      }
      this.emitHud();
    } else if (prompt.kind === 'sleep') {
      this.stats.energy = 100;
      this.stats.health = clamp(this.stats.health + 22, 0, 100);
      this.timeOfDay = 0.3; // Morning sunrise!
      this.dayCount += 1;
      this.counters.nightsSurvived += 1;
      this.sound.playQuestFanfare();
      this.addToast(`Slept safely through the night · Day ${this.dayCount}`, 'quest');
      this.checkProgression();
      this.emitHud();
    } else if (prompt.kind === 'fish') {
      this.startFishing();
    } else if (prompt.kind === 'hunt') {
      const toolDef = this.equipped.hand ? ITEMS[this.equipped.hand] : undefined;
      const dmg = toolDef?.toolKind === 'spear' ? 28 : toolDef?.toolKind === 'axe' ? 18 : toolDef?.toolKind === 'knife' ? 15 : 10;
      const hit = this.wildlife.hitAnimal(prompt.targetId, dmg);
      this.sound.playGather('chop');
      this.trauma = Math.min(0.45, this.trauma + 0.16);
      if (hit?.defeated) {
        this.counters.animalsTracked++;
        if (hit.species === 'boar' || hit.species === 'deer') {
          this.gainItem('raw_meat', 2);
          this.gainItem('hide', 1);
        } else if (hit.species === 'chicken') {
          this.gainItem('egg', 1);
          this.gainItem('feather', 2);
        } else {
          this.gainItem('raw_meat', 1);
        }
        this.checkProgression();
      } else if (hit) {
        this.addToast(`Startled ${hit.species.replace('_', ' ')}`, 'info');
      }
      this.emitHud();
    }
  }

  private harvestResource(res: ResourceState): void {
    res.depletedAt = this.elapsedSeconds;
    this.depletedResources[res.id] = this.elapsedSeconds;
    const mesh = this.resourceMeshes.get(res.id);
    if (mesh) mesh.visible = false;

    switch (res.kind) {
      case 'stick':
        this.gainItem('stick', 2);
        break;
      case 'stone':
        this.gainItem('stone', 2);
        break;
      case 'flint':
        this.gainItem('flint', 2);
        this.gainItem('stone', 1);
        break;
      case 'fiber':
        this.gainItem('fiber', 3);
        break;
      case 'coconut_ground':
        this.gainItem('coconut', 2);
        break;
      case 'berries':
        this.gainItem('berries', 3);
        break;
      case 'mushroom':
        this.gainItem('mushroom', 2);
        break;
      case 'seashell':
        this.gainItem('seashell', 1);
        break;
      case 'driftwood':
        this.gainItem('wood', 2);
        this.gainItem('stick', 2);
        break;
      case 'clay':
        this.gainItem('clay', 2);
        break;
      case 'iron_ore':
        this.gainItem('iron_ore', 2);
        this.gainItem('stone', 1);
        break;
      case 'coal':
        this.gainItem('coal', 2);
        this.gainItem('stone', 1);
        break;
      case 'palm_tree':
        this.gainItem('wood', 3);
        this.gainItem('leaf', 3);
        this.gainItem('coconut', 2);
        break;
      case 'banana_tree':
        this.gainItem('wood', 2);
        this.gainItem('leaf', 3);
        this.gainItem('fiber', 2);
        break;
      case 'jungle_tree':
        this.gainItem('wood', 4);
        this.gainItem('stick', 2);
        this.gainItem('leaf', 2);
        break;
      case 'rock_node':
        this.gainItem('stone', 4);
        this.gainItem('flint', 1);
        break;
      case 'crate':
      case 'barrel':
        this.gainItem('rope', 2);
        this.gainItem('clean_water', 1);
        this.gainItem('bandage', 1);
        this.gainItem('wood', 2);
        break;
    }
  }

  private startFishing(): void {
    const dirX = Math.sin(this.playerYaw);
    const dirZ = Math.cos(this.playerYaw);
    const bx = this.playerX + dirX * 5.2;
    const bz = this.playerZ + dirZ * 5.2;
    const by = waterHeightAt(bx, bz);
    this.fishingBobber.position.set(bx, by + 0.05, bz);
    this.fishingBobber.visible = true;
    this.fishing = {
      active: true,
      phase: 'waiting',
      timer: this.equipped.hand === 'deep_rod' ? 2.4 + Math.random() * 1.8 : 3.6 + Math.random() * 2.5,
      biteWindow: 0,
      reelProgress: 0,
    };
    this.sound.playGather('pickup');
    this.addToast('Line cast! Wait for a bite, then press E.', 'info');
    this.emitHud();
  }

  private stopFishing(): void {
    this.fishingBobber.visible = false;
    this.fishing = { active: false, phase: 'idle', timer: 0, biteWindow: 0, reelProgress: 0 };
  }

  private applyDamage(amount: number, source: string): void {
    if (this.phase !== 'playing') return;
    const armor = this.equipped.clothing ? ITEMS[this.equipped.clothing]?.armorBonus ?? 0 : 0;
    const finalDmg = Math.max(1, amount * (1 - armor));
    this.stats.health = clamp(this.stats.health - finalDmg, 0, 100);
    this.trauma = Math.min(0.65, this.trauma + 0.35);
    this.sound.playHurt();
    this.addToast(`Hurt by ${source} (-${Math.round(finalDmg)} HP)`, 'warn');
    if (this.stats.health <= 0) {
      this.triggerGameOver(source);
    }
    this.emitHud();
  }

  private triggerGameOver(reason: string): void {
    this.deathReason = reason;
    this.phase = 'gameover';
    document.body.dataset.state = 'gameover';
    this.cancelBuildMode();
    this.keys.clear();
    this.emitHud();
  }

  private checkProgression(): void {
    // Check quests
    for (const q of QUESTS) {
      if (this.completedQuests.includes(q.id)) continue;
      if (isQuestComplete(q, this.counters, this.discoveredRegions)) {
        this.completedQuests.push(q.id);
        this.sound.playQuestFanfare();
        this.addToast(`Quest Complete: ${q.title}`, 'quest');
        const cap = getInventoryCapacity(this.equipped);
        for (const r of q.rewards) {
          this.inventory = addItemToInventory(this.inventory, r.itemId, r.quantity, cap).inventory;
        }
        const nextQ = QUESTS.find((qq) => !this.completedQuests.includes(qq.id));
        if (nextQ) this.activeQuestId = nextQ.id;
      }
    }

    // Check achievements
    const updatedAch = evaluateAchievements(this.unlockedAchievements, {
      started: true,
      counters: this.counters,
      discoveredRegions: this.discoveredRegions,
      completedQuests: this.completedQuests,
    });
    if (updatedAch.length > this.unlockedAchievements.length) {
      const newly = updatedAch.filter((id) => !this.unlockedAchievements.includes(id));
      this.unlockedAchievements = updatedAch;
      savePersistentAchievements(updatedAch);
      for (const id of newly) {
        const def = ACHIEVEMENTS.find((a) => a.id === id);
        if (def) {
          this.sound.playQuestFanfare();
          this.addToast(`Achievement: ${def.title}`, 'achievement');
        }
      }
    }
  }

  private updateLightingAndSky(dt: number): void {
    // Advance day/night & weather during play (gentle orbit ambiance during title)
    if (this.phase === 'playing') {
      this.timeOfDay = (this.timeOfDay + dt / DAY_DURATION_SECONDS) % 1;
      const isNowNight = getTimeOfDayPhase(this.timeOfDay) === 'night';
      if (this.prevDayPhaseNight && !isNowNight) {
        this.dayCount++;
        this.counters.nightsSurvived++;
        this.addToast(`Dawn breaks · Day ${this.dayCount}`, 'quest');
        this.checkProgression();
      }
      this.prevDayPhaseNight = isNowNight;

      // Dynamic weather cycle
      this.weatherTimer -= dt;
      if (this.weatherTimer <= 0) {
        const roll = Math.random();
        if (roll < 0.42) this.weather = 'sunny';
        else if (roll < 0.62) this.weather = 'cloudy';
        else if (roll < 0.77) this.weather = 'rain';
        else if (roll < 0.87) this.weather = 'fog';
        else if (roll < 0.95) this.weather = 'heavy_rain';
        else this.weather = 'storm';
        this.weatherTimer = 65 + Math.random() * 55;
        this.addToast(`Weather shifting: ${this.weather.replace('_', ' ')}`, 'info');
      }
    }

    const angle = (this.timeOfDay - 0.25) * Math.PI * 2;
    const sunElev = Math.sin(angle);
    const sunX = Math.cos(angle) * 140;
    const sunY = sunElev * 135;
    const sunZ = 48;
    _sunDir.set(sunX, sunY, sunZ).normalize();

    const daylight = clamp((sunElev + 0.14) / 0.55, 0, 1);
    const sunsetWarm = Math.exp(-Math.pow((sunElev - 0.08) / 0.18, 2));
    const stormFactor =
      this.weather === 'storm' ? 1.0 : this.weather === 'heavy_rain' ? 0.72 : this.weather === 'rain' ? 0.45 : this.weather === 'cloudy' ? 0.35 : 0;

    // Sky & fog color temperature choreography
    _skyCol.set('#0e1d36').lerp(new THREE.Color('#6dbce6'), daylight);
    _skyCol.lerp(new THREE.Color('#e88b58'), sunsetWarm * 0.62 * (1 - stormFactor * 0.6));
    _skyCol.lerp(new THREE.Color('#394b59'), stormFactor * 0.68);
    if (this.weather === 'fog') _skyCol.lerp(new THREE.Color('#b6cad1'), 0.45);

    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.5);
      _skyCol.lerp(new THREE.Color('#dce8f7'), this.lightningFlash * 0.55);
    }

    _fogCol.copy(_skyCol).lerp(new THREE.Color('#b2dceb'), daylight * 0.22 * (1 - stormFactor));
    if (this.isUnderwater) {
      _fogCol.set('#0d596b');
      this.scene.background = _fogCol;
      (this.scene.fog as THREE.FogExp2).density = 0.068;
    } else {
      this.scene.background = _skyCol;
      const presetFog = GRAPHICS_PRESETS[this.settings.graphicsPreset].fogDensityScale;
      const weatherFog =
        this.weather === 'fog' ? 0.012 : this.weather === 'storm' ? 0.0082 : this.weather === 'heavy_rain' ? 0.0068 : 0.0042;
      (this.scene.fog as THREE.FogExp2).density = weatherFog * presetFog;
    }
    (this.scene.fog as THREE.FogExp2).color.copy(_fogCol);

    // Sun & Moon positions
    this.sunLight.position.set(this.playerX + sunX * 0.6, Math.max(12, sunY * 0.65), this.playerZ + sunZ * 0.6);
    this.sunLight.target.position.set(this.playerX, this.playerY, this.playerZ);
    this.sunLight.intensity = (0.28 + daylight * 2.15) * (1 - stormFactor * 0.48) + this.lightningFlash * 2.2;
    this.sunLight.color.set('#d4e4ff').lerp(new THREE.Color('#fff2d4'), daylight).lerp(new THREE.Color('#ffad66'), sunsetWarm * 0.65);

    _hemiSky.set('#223452').lerp(new THREE.Color('#a6dcff'), daylight);
    _hemiGround.set('#1a221c').lerp(new THREE.Color('#667346'), daylight);
    this.hemiLight.color.copy(_hemiSky);
    this.hemiLight.groundColor.copy(_hemiGround);
    this.hemiLight.intensity = (0.36 + daylight * 0.62) * (1 - stormFactor * 0.25);

    this.sunDisc.position.set(_sunDir.x * 260, _sunDir.y * 260, _sunDir.z * 260);
    this.sunDisc.lookAt(this.camera.position);
    this.sunDisc.visible = sunElev > -0.05 && stormFactor < 0.7;

    this.moonDisc.position.set(-_sunDir.x * 250, -_sunDir.y * 250, -_sunDir.z * 250);
    this.moonDisc.lookAt(this.camera.position);
    this.moonDisc.visible = sunElev < 0.1;

    (this.stars.material as THREE.PointsMaterial).opacity = clamp((0.2 - daylight) * 1.4, 0, 0.92);

    // Drifting clouds
    for (const cg of this.cloudsGroup.children) {
      cg.position.x += (cg.userData.speed as number) * (1 + stormFactor * 1.8) * dt;
      if (cg.position.x > 160) cg.position.x = -160;
    }

    // Rain particle update
    const raining = this.weather === 'rain' || this.weather === 'heavy_rain' || this.weather === 'storm';
    this.rainLines.visible = raining && this.phase === 'playing';
    if (this.rainLines.visible) {
      const fallSpeed = this.weather === 'storm' ? 32 : 24;
      for (let i = 0; i < this.rainPositions.length; i += 6) {
        let y = this.rainPositions[i + 1] - fallSpeed * dt;
        if (y < this.playerY - 2) {
          y = this.playerY + 24;
          this.rainPositions[i] = this.playerX + (Math.random() - 0.5) * 48;
          this.rainPositions[i + 2] = this.playerZ + (Math.random() - 0.5) * 48;
        }
        this.rainPositions[i + 1] = y;
        this.rainPositions[i + 3] = this.rainPositions[i] + (this.weather === 'storm' ? 0.3 : 0.06);
        this.rainPositions[i + 4] = y - 1.15;
        this.rainPositions[i + 5] = this.rainPositions[i + 2];
      }
      this.rainLines.geometry.attributes.position.needsUpdate = true;

      if (this.weather === 'storm') {
        this.thunderTimer -= dt;
        if (this.thunderTimer <= 0) {
          this.thunderTimer = 10 + Math.random() * 14;
          this.lightningFlash = 1.0;
          this.sound.playThunder();
        }
      }
    }

    // Campfire flicker & water collectors filling
    for (const b of this.buildings) {
      if (b.kind === 'campfire') {
        const mesh = this.buildingMeshes.get(b.id);
        const flame = mesh?.getObjectByName('flame');
        if (flame) {
          flame.scale.set(
            0.9 + Math.sin(this.elapsedSeconds * 11 + b.x) * 0.14,
            0.88 + Math.cos(this.elapsedSeconds * 14 + b.z) * 0.2,
            0.9 + Math.sin(this.elapsedSeconds * 9) * 0.12
          );
        }
        const pl = this.campfireLights.get(b.id);
        if (pl) {
          pl.intensity = 3.0 + Math.sin(this.elapsedSeconds * 13 + b.x) * 0.65;
        }
      } else if (b.kind === 'water_collector') {
        const fillRate = raining ? 6.5 : 0.9;
        b.waterLevel = clamp((b.waterLevel ?? 0) + fillRate * dt, 0, 100);
      }
    }

    this.terrainWater.update(
      this.elapsedSeconds,
      _sunDir,
      _skyCol,
      _fogCol,
      (this.scene.fog as THREE.FogExp2).density,
      stormFactor
    );
    this.sound.updateAmbient(this.elapsedSeconds, this.weather);
  }

  private updatePlayer(dt: number): void {
    // Camera-relative movement input
    let ix = this.touchMove.x;
    let iz = this.touchMove.y;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iz += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iz -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;

    const inputLen = Math.hypot(ix, iz);
    if (inputLen > 1) {
      ix /= inputLen;
      iz /= inputLen;
    }

    const forwardX = -Math.sin(this.camYaw);
    const forwardZ = -Math.cos(this.camYaw);
    const rightX = Math.cos(this.camYaw);
    const rightZ = -Math.sin(this.camYaw);

    const moveX = forwardX * iz + rightX * ix;
    const moveZ = forwardZ * iz + rightZ * ix;
    const isMoving = Math.hypot(moveX, moveZ) > 0.08;
    const wantsSprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprint;
    const isSprinting = isMoving && wantsSprint && this.stats.stamina > 3 && !this.isSwimming && !this.isCrouching;

    let speed = PLAYER_CONFIG.walkSpeed;
    if (this.isSwimming) speed = PLAYER_CONFIG.swimSpeed;
    else if (isSprinting) speed = PLAYER_CONFIG.sprintSpeed;
    else if (this.isCrouching) speed = PLAYER_CONFIG.crouchSpeed;

    if (isMoving && !this.fishing.active) {
      const len = Math.hypot(moveX, moveZ) || 1;
      const nx = this.playerX + (moveX / len) * speed * dt;
      const nz = this.playerZ + (moveZ / len) * speed * dt;

      // Keep inside ocean horizon perimeter
      const dist = Math.hypot(nx, nz);
      if (dist < WORLD_RADIUS + 4) {
        // Check slope climbability & solid placed buildings
        const { ny } = groundNormalAt(nx, nz);
        let blocked = false;
        for (const b of this.buildings) {
          const def = BUILDING_DEFS[b.kind];
          if (def.blocksMovement && Math.hypot(nx - b.x, nz - b.z) < def.radius + PLAYER_CONFIG.radius * 0.65) {
            blocked = true;
            break;
          }
        }
        if (!blocked && ny >= PLAYER_CONFIG.maxClimbSlope * 0.65) {
          this.playerX = nx;
          this.playerZ = nz;
          this.walkDist += speed * dt;
          this.counters.distanceTraveled += speed * dt;
        }
      }

      const targetYaw = Math.atan2(moveX, moveZ);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * Math.min(1, dt * 11);

      this.footstepAccum += speed * dt;
      if (this.footstepAccum >= (isSprinting ? 2.8 : 2.3)) {
        this.footstepAccum = 0;
        const h = groundHeightAt(this.playerX, this.playerZ);
        this.sound.playFootstep(this.isSwimming ? 'water' : h < 2.6 ? 'sand' : 'grass');
      }
    }

    // Vertical physics + Swimming
    const gH = groundHeightAt(this.playerX, this.playerZ);
    const wH = waterHeightAt(this.playerX, this.playerZ);
    const waterDepth = wH - gH;
    this.isSwimming = waterDepth > 1.0 && this.playerY < wH - 0.15;

    if (this.isSwimming) {
      const floatTarget = wH - 0.85;
      this.playerY += (floatTarget - this.playerY) * Math.min(1, dt * 5.0);
      this.playerVy = 0;
      this.isGrounded = false;
    } else {
      this.playerVy -= PLAYER_CONFIG.gravity * dt;
      this.playerY += this.playerVy * dt;
      if (this.playerY <= gH) {
        this.playerY = gH;
        this.playerVy = 0;
        this.isGrounded = true;
        this.coyoteTimer = 0.1;
      } else {
        this.isGrounded = false;
        this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      }
    }

    // Animate player rig limbs
    const gait = this.walkDist * 2.1;
    const amp = isMoving ? (isSprinting ? 0.88 : 0.56) : 0;
    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.playerRig.leftLeg.rotation.x = Math.sin(gait) * amp;
    this.playerRig.rightLeg.rotation.x = -Math.sin(gait) * amp;
    this.playerRig.leftArm.rotation.x = -Math.sin(gait) * amp * 0.85;

    if (this.swingTimer > 0) {
      this.swingTimer = Math.max(0, this.swingTimer - dt);
      const p = 1 - this.swingTimer / 0.34;
      this.playerRig.rightArm.rotation.x = -1.35 * Math.sin(p * Math.PI);
    } else {
      this.playerRig.rightArm.rotation.x = Math.sin(gait) * amp * 0.75;
    }

    this.playerRig.body.position.y = this.isCrouching ? -0.25 : isMoving ? Math.abs(Math.sin(gait)) * 0.06 : Math.sin(this.elapsedSeconds * 2.2) * 0.025;
    this.playerRig.contactShadow.visible = !this.isSwimming;
    this.playerRig.contactShadow.position.y = 0.04;

    // Proximity checks for buildings, warmth, shelter, workbench, chest, campfire
    this.isNearFire = false;
    this.isSheltered = false;
    this.hasWorkbenchNearby = false;
    this.nearCampfireId = null;
    this.nearChestId = null;
    this.nearWaterCollectorId = null;

    for (const b of this.buildings) {
      const d = Math.hypot(this.playerX - b.x, this.playerZ - b.z);
      const def = BUILDING_DEFS[b.kind];
      if (def.providesWarmth && d < 6.5) {
        this.isNearFire = true;
        this.nearCampfireId = b.id;
      }
      if (def.providesShelter && d < 4.5) this.isSheltered = true;
      if (def.allowsWorkbench && d < 5.5) this.hasWorkbenchNearby = true;
      if (def.allowsStorage && d < 4.2) this.nearChestId = b.id;
      if (def.collectsWater && d < 4.0) this.nearWaterCollectorId = b.id;
    }

    // Shelter inside Echo Cavern
    if (Math.hypot(this.playerX + 36, this.playerZ + 42) < 8.5) this.isSheltered = true;

    // Survival stats update
    const clothingWarmth = this.equipped.clothing ? ITEMS[this.equipped.clothing]?.warmthBonus ?? 0 : 0;
    const survived = stepSurvivalStats(this.stats, {
      dt,
      isSprinting,
      isMoving,
      isSwimming: this.isSwimming,
      isNearFire: this.isNearFire,
      isSheltered: this.isSheltered,
      hasTorch: this.equipped.hand === 'torch',
      weather: this.weather,
      timeOfDay: this.timeOfDay,
      clothingWarmth,
    });
    this.stats = survived.stats;
    if (survived.deathReason) {
      this.triggerGameOver(survived.deathReason);
      return;
    }

    // Explore map fog-of-war & discover landmarks
    markExploredAround(this.exploredGrid, this.playerX, this.playerZ, 18);
    for (const lm of LANDMARKS) {
      if (!this.discoveredRegions.includes(lm.id)) {
        if (Math.hypot(this.playerX - lm.x, this.playerZ - lm.z) < lm.discoverRadius) {
          this.discoveredRegions.push(lm.id);
          this.sound.playQuestFanfare();
          this.addToast(`Discovered: ${lm.name}`, 'quest');
          this.checkProgression();
        }
      }
    }

    // Update fishing state
    if (this.fishing.active) {
      if (this.fishing.phase === 'waiting') {
        this.fishing.timer -= dt;
        this.fishingBobber.position.y = waterHeightAt(this.fishingBobber.position.x, this.fishingBobber.position.z) + Math.sin(this.elapsedSeconds * 3.5) * 0.05;
        if (this.fishing.timer <= 0) {
          this.fishing.phase = 'bite';
          this.fishing.biteWindow = 3.2;
          this.sound.playTone(620, 880, 0.25, 'sine', 0.22);
          this.addToast('Bite! Press E now to reel in!', 'quest');
          this.emitHud();
        }
      } else if (this.fishing.phase === 'bite') {
        this.fishing.biteWindow -= dt;
        this.fishingBobber.position.y = waterHeightAt(this.fishingBobber.position.x, this.fishingBobber.position.z) - 0.16 + Math.sin(this.elapsedSeconds * 28) * 0.08;
        if (this.fishing.biteWindow <= 0) {
          this.addToast('The fish got away!', 'warn');
          this.stopFishing();
          this.emitHud();
        }
      }
    }

    // Update build ghost position & validation
    if (this.buildMode && this.buildGhost) {
      const fx = -Math.sin(this.camYaw);
      const fz = -Math.cos(this.camYaw);
      const gx = this.playerX + fx * 4.5;
      const gz = this.playerZ + fz * 4.5;
      const gy = groundHeightAt(gx, gz);
      const { ny } = groundNormalAt(gx, gz);
      const dry = gy > SEA_LEVEL + 0.35 && !isInFreshwaterLake(gx, gz);
      const flat = ny > 0.78;
      this.buildGhostValid = dry && flat;
      this.buildGhostPos.set(gx, gy, gz);
      this.buildGhost.position.set(gx, gy, gz);
      this.buildGhost.rotation.y = this.buildGhostRotY;
      this.buildGhost.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          (obj.material as THREE.MeshBasicMaterial).color.set(this.buildGhostValid ? '#34d399' : '#f87171');
        }
      });
    }

    // Compute nearest interaction prompt
    this.computeNearestInteraction();
  }

  private computeNearestInteraction(): void {
    if (this.fishing.active) {
      this.interaction = {
        label: this.fishing.phase === 'bite' ? 'Reel In Fish!' : 'Cancel Fishing',
        actionKey: 'E',
        kind: 'fish',
        targetId: 'fishing',
      };
      return;
    }

    let best: InteractionPrompt | null = null;
    let bestDist = PLAYER_CONFIG.interactRange;

    // Resource nodes
    for (const r of this.resources) {
      if (r.hp <= 0) continue;
      const d = Math.hypot(r.x - this.playerX, r.z - this.playerZ);
      if (d < bestDist) {
        bestDist = d;
        const labels: Record<ResourceState['kind'], string> = {
          stick: 'Collect Sticks',
          stone: 'Collect Stone',
          flint: 'Collect Flint',
          fiber: 'Gather Fiber',
          coconut_ground: 'Pick Coconut',
          berries: 'Pick Berries',
          mushroom: 'Gather Mushroom',
          seashell: 'Collect Seashell',
          driftwood: 'Salvage Driftwood',
          clay: 'Dig Clay',
          iron_ore: 'Mine Iron Ore',
          coal: 'Mine Coal',
          palm_tree: 'Chop Coconut Palm',
          banana_tree: 'Chop Banana Tree',
          jungle_tree: 'Chop Jungle Tree',
          rock_node: 'Mine Boulder',
          crate: 'Search Crate',
          barrel: 'Search Barrel',
        };
        best = {
          label: labels[r.kind],
          sublabel: r.maxHp > 1 ? `HP ${r.hp}/${r.maxHp}` : undefined,
          actionKey: 'E',
          kind: r.kind === 'crate' || r.kind === 'barrel' ? 'loot' : 'gather',
          targetId: r.id,
        };
      }
    }

    // Buildings interaction
    for (const b of this.buildings) {
      const d = Math.hypot(b.x - this.playerX, b.z - this.playerZ);
      if (d < Math.min(bestDist, 3.8)) {
        if (b.kind === 'bed' || b.kind === 'shelter') {
          bestDist = d;
          best = { label: 'Rest / Sleep Until Morning', actionKey: 'E', kind: 'sleep', targetId: b.id };
        } else if (b.kind === 'water_collector') {
          bestDist = d;
          best = { label: `Collect Clean Water (${Math.round(b.waterLevel ?? 0)}%)`, actionKey: 'E', kind: 'collect_water', targetId: b.id };
        }
      }
    }

    // Drink at Lagoon Springs edge
    const lakeDist = Math.hypot(this.playerX - LAKE_CENTER.x, this.playerZ - LAKE_CENTER.z);
    if (!best && Math.abs(lakeDist - LAKE_RADIUS) < 3.6) {
      best = { label: 'Drink Freshwater', actionKey: 'E', kind: 'drink', targetId: 'lake' };
    }

    // Wildlife tracking / interaction
    const animal = this.wildlife.findNearestInteractable(this.playerX, this.playerZ, 3.6);
    if (!best && animal) {
      best = {
        label: `Track ${animal.species.replace('_', ' ')}`,
        actionKey: 'E',
        kind: 'hunt',
        targetId: animal.id,
      };
    }

    // Fishing prompt near water with rod equipped
    if (
      !best &&
      (this.equipped.hand === 'fishing_rod' || this.equipped.hand === 'deep_rod') &&
      (groundHeightAt(this.playerX, this.playerZ) < 1.9 || Math.abs(lakeDist - LAKE_RADIUS) < 4.5)
    ) {
      best = { label: 'Cast Fishing Line', actionKey: 'E', kind: 'fish', targetId: 'fishing' };
    }

    this.interaction = best;
  }

  private updateCamera(dt: number): void {
    if (this.phase === 'title') {
      // Live scenic flyover framing Suncrest Beach, full Wreck of the Halcyon, palms, and Obsidian Ridge
      const t = this.elapsedSeconds * 0.12;
      const cx = Math.sin(t) * 28 - 4;
      const cz = Math.cos(t) * 18 + 82;
      const cy = Math.max(groundHeightAt(cx, cz) + 12, 23 + Math.sin(t * 0.7) * 2.5);
      _v3.set(cx, cy, cz);
      _v3b.set(12, 4.0, 42);
      this.camPosCurrent.lerp(_v3, Math.min(1, dt * 1.4));
      this.camLookCurrent.lerp(_v3b, Math.min(1, dt * 1.4));
      this.camera.position.copy(this.camPosCurrent);
      this.camera.lookAt(this.camLookCurrent);
      this.isUnderwater = false;
      return;
    }

    const offsetX = Math.sin(this.camYaw) * Math.cos(this.camPitch) * this.camDist;
    const offsetY = Math.sin(this.camPitch) * this.camDist + 1.9;
    const offsetZ = Math.cos(this.camYaw) * Math.cos(this.camPitch) * this.camDist;

    let desiredX = this.playerX + offsetX;
    let desiredY = this.playerY + offsetY;
    let desiredZ = this.playerZ + offsetZ;

    // Terrain collision pull-up so camera never clips underneath hills
    const minGround = groundHeightAt(desiredX, desiredZ) + 1.15;
    if (desiredY < minGround) desiredY = minGround;

    const damp = 1 - Math.exp(-9.5 * dt);
    this.camPosCurrent.x += (desiredX - this.camPosCurrent.x) * damp;
    this.camPosCurrent.y += (desiredY - this.camPosCurrent.y) * damp;
    this.camPosCurrent.z += (desiredZ - this.camPosCurrent.z) * damp;

    this.camLookCurrent.x += (this.playerX - this.camLookCurrent.x) * damp;
    this.camLookCurrent.y += (this.playerY + 1.65 - this.camLookCurrent.y) * damp;
    this.camLookCurrent.z += (this.playerZ - this.camLookCurrent.z) * damp;

    // Decaying trauma shake
    let shakeX = 0;
    let shakeY = 0;
    if (this.trauma > 0) {
      const sh = this.trauma * this.trauma * 0.45;
      shakeX = (Math.random() * 2 - 1) * sh;
      shakeY = (Math.random() * 2 - 1) * sh;
      this.trauma = Math.max(0, this.trauma - dt * 1.9);
    }

    this.camera.position.set(this.camPosCurrent.x + shakeX, this.camPosCurrent.y + shakeY, this.camPosCurrent.z);
    this.camera.lookAt(this.camLookCurrent);

    this.isUnderwater = this.camera.position.y < waterHeightAt(this.camera.position.x, this.camera.position.z) - 0.1;
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      p.vy -= 14 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const ratio = p.life / p.maxLife;
      p.mesh.scale.setScalar(ratio);
    }
  }

  private updateRespawns(): void {
    for (const r of this.resources) {
      if (r.depletedAt !== null && this.elapsedSeconds - r.depletedAt >= r.respawnSeconds) {
        r.depletedAt = null;
        r.hp = r.maxHp;
        delete this.depletedResources[r.id];
        const m = this.resourceMeshes.get(r.id);
        if (m) m.visible = true;
      }
    }
  }

  private emitHud(): void {
    const region = getRegionAt(this.playerX, this.playerZ);
    const slots = listSaveSlotsSync();
    this.onHudUpdate({
      phase: this.phase,
      stats: { ...this.stats },
      dayCount: this.dayCount,
      timeOfDay: this.timeOfDay,
      timePhase: getTimeOfDayPhase(this.timeOfDay),
      weather: this.weather,
      region,
      regionName: REGION_NAMES[region],
      playerX: this.playerX,
      playerY: this.playerY,
      playerZ: this.playerZ,
      playerYaw: this.playerYaw,
      cameraYaw: this.camYaw,
      isSwimming: this.isSwimming,
      isUnderwater: this.isUnderwater,
      isNearFire: this.isNearFire,
      isSheltered: this.isSheltered,
      inventory: this.inventory.map((s) => (s ? { ...s } : null)),
      inventorySize: getInventoryCapacity(this.equipped),
      equipped: { ...this.equipped },
      activeHotbarIndex: this.activeHotbarIndex,
      interaction: this.interaction ? { ...this.interaction } : null,
      fishing: { ...this.fishing },
      buildMode: this.buildMode,
      buildValid: this.buildGhostValid,
      buildings: this.buildings.map((b) => ({ ...b })),
      discoveredRegions: [...this.discoveredRegions],
      exploredGrid: this.exploredGrid,
      completedQuests: [...this.completedQuests],
      activeQuestId: this.activeQuestId,
      unlockedAchievements: [...this.unlockedAchievements],
      counters: this.counters,
      markers: this.markers,
      settings: { ...this.settings },
      hasWorkbenchNearby: this.hasWorkbenchNearby,
      nearCampfireId: this.nearCampfireId,
      nearChestId: this.nearChestId,
      nearWaterCollectorId: this.nearWaterCollectorId,
      toasts: this.toasts,
      elapsedSeconds: this.elapsedSeconds,
      deathReason: this.deathReason,
      hasSavedGame: slots.length > 0,
      saveSlots: slots,
      isMobileLayout: this.isMobileLayout,
      wildlifeCount: this.wildlife.actors.filter((a) => a.alive).length,
    });
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const done = !sync || gl.getSyncParameter(sync, gl.SYNC_STATUS) !== gl.UNSIGNALED;
        if (done) {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(() => this.tick(), 80);
        } else {
          this.frameId = window.setTimeout(poll, 5);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = clamp(rawDt, 0.001, 0.05);

    if (!this.contextLost && this.phase !== 'paused') {
      this.elapsedSeconds += dt;
      this.updateLightingAndSky(dt);
      if (this.phase === 'playing') {
        this.updatePlayer(dt);
        this.updateRespawns();
        this.autoSaveAccum += dt;
        if (this.autoSaveAccum >= 45) {
          this.autoSaveAccum = 0;
          saveGameToSlot('autosave', this.buildSavePayload('Auto Save')).catch(() => {});
        }
      }
      this.wildlife.update(
        dt,
        this.elapsedSeconds,
        this.playerX,
        this.playerZ,
        getTimeOfDayPhase(this.timeOfDay) === 'night'
      );
      this.updateParticles(dt);
      this.updateCamera(dt);

      // Gentle wind sway on palm/jungle tree crowns
      for (const m of this.resourceMeshes.values()) {
        if (!m.visible) continue;
        const crown = m.getObjectByName('crown');
        if (crown) {
          const boost = this.weather === 'storm' ? 0.08 : this.weather === 'rain' ? 0.045 : 0.022;
          crown.rotation.z = Math.sin(this.elapsedSeconds * 1.6 + m.position.x * 0.25) * boost;
        }
      }

      this.renderer.render(this.scene, this.camera);

      this.hudAccum += dt;
      if (this.hudAccum >= 0.14) {
        this.hudAccum = 0;
        this.emitHud();
      }
    }

    this.scheduleNextFrame();
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver?.disconnect();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.sound.dispose();
    this.terrainWater?.dispose();
    this.wildlife?.dispose();
    this.mats?.dispose();
    this.textures?.dispose();
    this.renderer?.dispose();
  }
}

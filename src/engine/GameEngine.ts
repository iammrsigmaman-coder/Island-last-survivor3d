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
  buildCoastalDeck,
  buildFernCluster,
  buildResourceMesh,
  buildShipwreck,
  buildStructureMesh,
  createModelMaterials,
  ModelMaterials,
} from './models';
import { enablePCSSShadows } from './pcssShadows';
import { RiggedPlayerController } from './playerRig';
import { createPostProcessing, PostProcessingPipeline } from './postProcessing';
import { createProceduralTextures, ProceduralTextureSet } from './proceduralTextures';
import {
  listSaveSlotsSync,
  loadPersistentAchievements,
  saveGameToSlot,
  savePersistentAchievements,
} from './saveSystem';
import { createTerrainAndWater, TerrainAndWater } from './terrainAndWater';
import { createVolumetricLights, VolumetricLightSystem } from './volumetricLights';
import { WildlifeSystem } from './wildlife';
import { generateIslandResources } from './worldPopulation';

const _v3 = new THREE.Vector3();
const _v3b = new THREE.Vector3();
const _sunDir = new THREE.Vector3();
const _skyCol = new THREE.Color();
const _fogCol = new THREE.Color();
const _hemiSky = new THREE.Color();
const _hemiGround = new THREE.Color();
const _zenithCol = new THREE.Color();
const _sunTintCol = new THREE.Color();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();

// Pre-allocated environment palette constants (zero GC churn inside animation loop)
const C_ZENITH_NIGHT = new THREE.Color('#0c1c38');
const C_ZENITH_DAY = new THREE.Color('#3484cf');
const C_ZENITH_DUSK = new THREE.Color('#645e8c');
const C_ZENITH_STORM = new THREE.Color('#33414f');
const C_SKY_NIGHT = new THREE.Color('#182a48');
const C_SKY_DAY = new THREE.Color('#a4d8f2');
const C_SKY_DUSK = new THREE.Color('#f2a266');
const C_SKY_STORM = new THREE.Color('#4f5f6c');
const C_SKY_FOG = new THREE.Color('#c2d2d8');
const C_FLASH_SKY = new THREE.Color('#dce8f7');
const C_FLASH_ZEN = new THREE.Color('#b8cbe6');
const C_FOG_HAZE = new THREE.Color('#c4e1ee');
const C_FOG_MORN_MIST = new THREE.Color('#c8d9ce');
const C_FOG_MORN_GOLD = new THREE.Color('#f2d09c');
const C_SUN_NOON = new THREE.Color('#fff2d2');
const C_SUN_WARM = new THREE.Color('#ff9d52');
const C_SUN_LIGHT_DAY = new THREE.Color('#fff1d0');
const C_SUN_LIGHT_WARM = new THREE.Color('#ffa860');
const C_HEMI_SKY_DAY = new THREE.Color('#9ed4fa');
const C_HEMI_GND_DAY = new THREE.Color('#647044');
const C_CLOUD_DAY = new THREE.Color('#f8fafc');
const C_CLOUD_WARM = new THREE.Color('#ffd4ad');
const C_CLOUD_STORM = new THREE.Color('#5a646e');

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
  private playerRig!: RiggedPlayerController;
  private wildlife!: WildlifeSystem;
  private sound: SoundEngine;
  private postFx: PostProcessingPipeline | null = null;
  private volumetric!: VolumetricLightSystem;
  private lanternLights: THREE.PointLight[] = [];

  // Lights & sky
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private skyDome!: THREE.Mesh;
  private skyMaterial!: THREE.ShaderMaterial;
  private sunDisc!: THREE.Mesh;
  private moonDisc!: THREE.Mesh;
  private stars!: THREE.Points;
  private cloudsGroup = new THREE.Group();
  private cloudMat!: THREE.SpriteMaterial;
  private rainLines!: THREE.LineSegments;
  private rainPositions!: Float32Array;
  private grassInstanced!: THREE.InstancedMesh;
  private smokeSprites: THREE.Sprite[] = [];
  private smokeMat!: THREE.SpriteMaterial;
  private particles: BurstParticle[] = [];
  private particleCursor = 0;

  // World groups
  private resourcesGroup = new THREE.Group();
  private resourceMeshes = new Map<string, THREE.Group>();
  private swayingCrowns: Array<{ crown: THREE.Object3D; root: THREE.Group; phase: number }> = [];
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
  private timeOfDay = 0.288; // Golden morning sunrise filtering through mossy forest mist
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
  private playerSpeed = 0;
  private isMoving = false;
  private isSprinting = false;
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
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && preset.shadowsEnabled;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // Install PCSS contact-hardening soft shadows before any PBR materials compile
    if (!this.isSoftwareGl && preset.shadowsEnabled) {
      enablePCSSShadows();
    }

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
    this.scene.environmentIntensity = 0.36;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(58, w / h, 0.25, 560);
    this.camera.position.copy(this.camPosCurrent);

    // Procedural textures & materials (created before clouds/grass/sky so textures are ready)
    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.mats = createModelMaterials(this.textures);

    // Warm/cool tropical lighting rig
    this.hemiLight = new THREE.HemisphereLight('#9fd4fa', '#58663f', 0.88);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff0d2', 2.4);
    this.sunLight.position.set(60, 85, 45);
    this.sunLight.castShadow = !this.isSoftwareGl && preset.shadowsEnabled;
    this.sunLight.shadow.mapSize.set(
      Math.max(1024, preset.shadowMapSize),
      Math.max(1024, preset.shadowMapSize)
    );
    // Tight shadow frustum gives razor-sharp PCSS shadows from deck railings & fractal branches
    const d = 38;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 210;
    this.sunLight.shadow.bias = -0.00035;
    this.sunLight.shadow.normalBias = 0.025;
    this.sunLight.shadow.radius = 2.4;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight('#7ac0e6', 0.48);
    this.rimLight.position.set(-55, 38, -60);
    this.scene.add(this.rimLight);

    // Atmospheric Rayleigh/Mie Sky Dome with procedural wispy drifting clouds
    this.skyMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.4).normalize() },
        uZenithColor: { value: new THREE.Color('#2874b8') },
        uHorizonColor: { value: new THREE.Color('#b8dced') },
        uSunTint: { value: new THREE.Color('#fff2d2') },
        uStorm: { value: 0 },
        uDaylight: { value: 1 },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform vec3 uZenithColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunTint;
        uniform float uStorm;
        uniform float uDaylight;
        varying vec3 vDir;

        float hash2(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x),
            mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }
        float fbm(vec2 p) {
          float s = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            s += vnoise(p) * a;
            p *= 2.03;
            a *= 0.5;
          }
          return s;
        }

        void main() {
          vec3 d = normalize(vDir);
          float elev = max(d.y, 0.0);
          float horizonMix = pow(1.0 - elev, 2.35);
          vec3 col = mix(uZenithColor, uHorizonColor, horizonMix);

          // Subtle warm atmospheric haze band near sun azimuth (golden hour scattering)
          float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
          float mieHalo = pow(sunDot, 12.0) * 0.42 * (1.0 - uStorm * 0.72) * (0.25 + uDaylight * 0.75);
          float sunCore = smoothstep(0.9972, 0.9992, sunDot) * 1.35 * (1.0 - uStorm * 0.85) * smoothstep(-0.04, 0.08, uSunDir.y);
          col += uSunTint * (mieHalo + sunCore);

          // Soft procedural high-altitude cumulus/cirrus clouds
          if (d.y > 0.025) {
            vec2 cloudUv = d.xz / (d.y + 0.22) * 1.65 + vec2(uTime * 0.0085, uTime * 0.003);
            float n = fbm(cloudUv);
            float detail = fbm(cloudUv * 2.4 - vec2(uTime * 0.004, 0.0));
            float coverage = mix(0.50, 0.34, uStorm);
            float cloudMask = smoothstep(coverage, coverage + 0.26, n * 0.78 + detail * 0.22);
            float horizFade = smoothstep(0.025, 0.22, d.y);
            float lit = smoothstep(0.32, 0.78, n + sunDot * 0.26);
            vec3 cloudShadow = mix(vec3(0.18, 0.23, 0.30), mix(vec3(0.76, 0.83, 0.90), vec3(0.46, 0.50, 0.56), uStorm), uDaylight);
            vec3 cloudLit = mix(vec3(0.34, 0.40, 0.50), mix(vec3(1.0, 0.98, 0.95), uSunTint, 0.28), uDaylight);
            vec3 cloudCol = mix(cloudShadow, cloudLit, lit);
            col = mix(col, cloudCol, cloudMask * horizFade * (0.72 + uStorm * 0.22));
          }

          // Subtle soft ground bounce below horizon
          if (d.y < 0.0) {
            col = mix(uHorizonColor, uHorizonColor * 0.72, clamp(-d.y * 4.0, 0.0, 1.0));
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(430, 32, 20), this.skyMaterial);
    this.skyDome.renderOrder = -1;
    this.scene.add(this.skyDome);

    // Subtle hidden/glow sun & moon sprites (moon disc stays crisp at night)
    this.sunDisc = new THREE.Mesh(
      new THREE.CircleGeometry(10, 20),
      new THREE.MeshBasicMaterial({ color: '#fff6d8', fog: false, transparent: true, opacity: 0.0 })
    );
    this.scene.add(this.sunDisc);

    this.moonDisc = new THREE.Mesh(
      new THREE.CircleGeometry(8.5, 24),
      new THREE.MeshBasicMaterial({ color: '#e4ecf7', fog: false })
    );
    this.scene.add(this.moonDisc);

    const starCount = 560;
    const starPos = new Float32Array(starCount * 3);
    const sRng = createRng(777);
    for (let i = 0; i < starCount; i++) {
      const th = sRng() * Math.PI * 2;
      const ph = Math.acos(sRng() * 0.85 + 0.08);
      const r = 340;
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

    // Soft layered cumulus cloud billboard sprites for parallax depth (no boxy dodecahedrons!)
    this.cloudMat = new THREE.SpriteMaterial({
      map: this.textures.cloudPuff,
      color: '#f8fafc',
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      fog: false,
    });
    const cRng = createRng(321);
    for (let i = 0; i < 18; i++) {
      const sp = new THREE.Sprite(this.cloudMat);
      const wScale = 44 + cRng() * 48;
      sp.scale.set(wScale, wScale * (0.34 + cRng() * 0.14), 1);
      sp.position.set((cRng() - 0.5) * 340, 68 + cRng() * 34, (cRng() - 0.5) * 340);
      sp.userData.speed = 0.8 + cRng() * 1.1;
      this.cloudsGroup.add(sp);
    }
    this.scene.add(this.cloudsGroup);

    // Subtle rising campfire smoke puffs
    this.smokeMat = new THREE.SpriteMaterial({
      map: this.textures.softPuff,
      color: '#d4d6d8',
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Sprite(this.smokeMat);
      sp.visible = false;
      sp.userData.phase = i * 0.65;
      this.scene.add(sp);
      this.smokeSprites.push(sp);
    }

    // Terrain + flow-map Ocean + planar Reflector Lake + Waterfall particle system
    this.terrainWater = createTerrainAndWater(
      this.textures,
      preset.terrainSegments,
      preset.waterSegments,
      this.isSoftwareGl
    );
    this.terrainWater.terrainMesh.matrixAutoUpdate = false;
    this.terrainWater.terrainMesh.updateMatrix();
    this.terrainWater.oceanMesh.matrixAutoUpdate = false;
    this.terrainWater.oceanMesh.updateMatrix();
    this.scene.add(this.terrainWater.terrainMesh);
    this.scene.add(this.terrainWater.oceanMesh);
    this.scene.add(this.terrainWater.lakeMesh);
    this.scene.add(this.terrainWater.waterfallGroup);

    // Volumetric sunlight shafts & low-lying atmospheric haze
    this.volumetric = createVolumetricLights();
    this.scene.add(this.volumetric.group);

    // Major World Landmarks
    const wreck = buildShipwreck(this.mats);
    wreck.position.set(24, -0.35, 76);
    wreck.rotation.y = -0.68;
    wreck.updateMatrix();
    wreck.matrixAutoUpdate = false;
    this.scene.add(wreck);

    const camp = buildAbandonedCamp(this.mats);
    camp.position.set(4, groundHeightAt(4, 36), 36);
    camp.updateMatrix();
    camp.matrixAutoUpdate = false;
    this.scene.add(camp);

    const cave = buildCaveArch(this.mats);
    cave.position.set(-36, groundHeightAt(-36, -42) - 1.45, -42);
    cave.rotation.y = 0.65;
    cave.updateMatrix();
    cave.matrixAutoUpdate = false;
    this.scene.add(cave);

    // Hero Timber Coastal Deck with slatted railing (PCSS soft shadows) & glowing hanging lanterns
    const castDeckShadow = !this.isSoftwareGl && preset.shadowsEnabled;
    const beachDeck = buildCoastalDeck(this.mats, 7.2, 5.0, castDeckShadow);
    const deckBaseY = groundHeightAt(20.5, 49.5);
    beachDeck.position.set(20.5, deckBaseY - 0.32, 49.5);
    beachDeck.rotation.y = -0.32;
    this.scene.add(beachDeck);
    // Attach warm flickering PointLights to hero deck lanterns (capped at 4 total unshadowed lights)
    beachDeck.updateMatrixWorld(true);
    beachDeck.matrixAutoUpdate = false;
    const offsets = (beachDeck.userData.lanternOffsets as THREE.Vector3[] | undefined) ?? [];
    for (const off of offsets) {
      const wp = off.clone().applyMatrix4(beachDeck.matrixWorld);
      const pl = new THREE.PointLight('#ff9b38', 4.6, 16, 1.45);
      pl.position.copy(wp);
      this.scene.add(pl);
      this.lanternLights.push(pl);
    }

    // Lookout Timber Deck overlooking Lagoon Springs mirror pool & waterfall
    const lakeDeck = buildCoastalDeck(this.mats, 6.4, 4.4, castDeckShadow);
    const lDeckY = groundHeightAt(-21.5, -9.0);
    lakeDeck.position.set(-21.5, Math.max(LAKE_WATER_LEVEL + 0.1, lDeckY - 0.1), -9.0);
    lakeDeck.rotation.y = Math.PI + 0.36;
    this.scene.add(lakeDeck);
    lakeDeck.updateMatrixWorld(true);
    const lOffsets = (lakeDeck.userData.lanternOffsets as THREE.Vector3[] | undefined) ?? [];
    if (lOffsets.length > 0) {
      const wp = lOffsets[0].clone().applyMatrix4(lakeDeck.matrixWorld);
      const pl = new THREE.PointLight('#ff9b38', 4.2, 16, 1.45);
      pl.position.copy(wp);
      this.scene.add(pl);
      this.lanternLights.push(pl);
    }

    // Lush alpha-masked tropical fern clusters framing beach, camp, decks & mirror pool
    const fernRng = createRng(6244);
    const fernSpots: Array<[number, number]> = [
      [15.8, 46.8], [24.2, 47.0], [17.4, 52.2], [7.8, 44.5], [10.2, 42.2],
      [1.2, 39.2], [7.4, 34.4], [14.5, 40.5], [22.5, 43.0], [4.5, 48.0],
      [-2.5, 36.5], [-6.8, 32.0], [5.2, 29.0], [11.8, 28.5], [-1.5, 24.5],
      [8.5, 22.0], [-10.0, 26.0], [16.5, 33.5], [-5.5, 19.0], [3.5, 16.5],
      [-18.0, -7.2], [-25.5, -12.0], [-10.0, -14.5], [-8.5, -26.5],
      [-26.5, -20.0], [-30.0, -34.0], [-38.5, -36.5],
    ];
    for (let i = 0; i < 32; i++) {
      const a = fernRng() * Math.PI * 2;
      const r = 14 + fernRng() * 48;
      fernSpots.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    const fernsGroup = new THREE.Group();
    fernsGroup.name = 'fern_undergrowth';
    for (let i = 0; i < fernSpots.length; i++) {
      const [fx, fz] = fernSpots[i];
      const fy = groundHeightAt(fx, fz);
      if (fy < 2.2 || fy > 13.5 || Math.hypot(fx - LAKE_CENTER.x, fz - LAKE_CENTER.z) < LAKE_RADIUS + 0.8) continue;
      const fc = buildFernCluster(this.mats, i * 1.9 + 0.7);
      fc.position.set(fx, fy - 0.04, fz);
      fc.scale.setScalar(0.85 + fernRng() * 0.55);
      fc.updateMatrix();
      fc.matrixAutoUpdate = false;
      fernsGroup.add(fc);
    }
    this.scene.add(fernsGroup);

    // Instanced crossed alpha-tested tropical grass blade tufts across meadow/forest terrain
    const grassGeo = new THREE.BufferGeometry();
    const gw = 0.62;
    const gh = 0.92;
    // Two crossed quads forming a lush 3D tuft in a single draw call
    const gPositions = new Float32Array([
      -gw, 0, 0,  gw, 0, 0,  gw, gh, 0,  -gw, gh, 0,
      0, 0, -gw,  0, 0, gw,  0, gh, gw,  0, gh, -gw,
    ]);
    const gNormals = new Float32Array([
      0, 1, 0.25,  0, 1, 0.25,  0, 1, 0.25,  0, 1, 0.25,
      0.25, 1, 0,  0.25, 1, 0,  0.25, 1, 0,  0.25, 1, 0,
    ]);
    const gUvs = new Float32Array([
      0, 0,  1, 0,  1, 1,  0, 1,
      0, 0,  1, 0,  1, 1,  0, 1,
    ]);
    grassGeo.setAttribute('position', new THREE.BufferAttribute(gPositions, 3));
    grassGeo.setAttribute('normal', new THREE.BufferAttribute(gNormals, 3));
    grassGeo.setAttribute('uv', new THREE.BufferAttribute(gUvs, 2));
    grassGeo.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    const grassMat = new THREE.MeshStandardMaterial({
      color: '#e8f2d4',
      map: this.textures.grassBladeMap,
      alphaTest: 0.38,
      side: THREE.DoubleSide,
      roughness: 0.9,
      metalness: 0.0,
      envMapIntensity: 0.25,
    });
    this.grassInstanced = new THREE.InstancedMesh(grassGeo, grassMat, preset.grassCount);
    const gRng = createRng(5150);
    let gi = 0;
    const tint = new THREE.Color();
    for (let attempt = 0; attempt < preset.grassCount * 5 && gi < preset.grassCount; attempt++) {
      const a = gRng() * Math.PI * 2;
      const r = Math.sqrt(gRng()) * 82;
      const gx = Math.cos(a) * r;
      const gz = Math.sin(a) * r;
      const groundH = groundHeightAt(gx, gz);
      const lakeDist = Math.hypot(gx - LAKE_CENTER.x, gz - LAKE_CENTER.z);
      if (groundH < 2.35 || groundH > 12.6 || lakeDist < LAKE_RADIUS + 1.4) continue;
      _quat.setFromEuler(new THREE.Euler(0, gRng() * Math.PI * 2, (gRng() - 0.5) * 0.14));
      const sc = 0.72 + gRng() * 0.85;
      _scale.set(sc, sc * (0.78 + gRng() * 0.62), sc);
      _mat4.compose(_v3.set(gx, groundH - 0.08, gz), _quat, _scale);
      this.grassInstanced.setMatrixAt(gi, _mat4);
      tint.setHSL(0.24 + (gRng() - 0.5) * 0.06, 0.34 + gRng() * 0.16, 0.62 + gRng() * 0.22);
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

    // Rigged GLB Player character (Quaternius Adventurer + 22 retargeted UAL clips)
    const castShadow = !this.isSoftwareGl && preset.shadowsEnabled;
    this.playerRig = new RiggedPlayerController(this.mats, castShadow);
    this.playerY = groundHeightAt(this.playerX, this.playerZ);
    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.playerRig.setBackpackVisible(Boolean(this.equipped.backpack));
    this.playerRig.setTool(this.equipped.hand);
    // Soft radial contact shadow grounds the character on sand/grass even without directional shadow maps
    const pShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.75), this.mats.contactShadow);
    pShadow.rotation.x = -Math.PI / 2;
    pShadow.position.y = 0.03;
    pShadow.renderOrder = 1;
    this.playerRig.root.add(pShadow);
    this.scene.add(this.playerRig.root);

    // Fishing bobber
    this.fishingBobber = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 0),
      new THREE.MeshBasicMaterial({ color: '#e8483c' })
    );
    this.fishingBobber.visible = false;
    this.scene.add(this.fishingBobber);

    // Cohesive GLB Wildlife AI system
    this.wildlife = new WildlifeSystem(preset.wildlifeLimit, castShadow, (dmg, src) => this.applyDamage(dmg, src));
    this.scene.add(this.wildlife.group);

    // Signal readiness once both player & wildlife GLBs finish streaming locally
    Promise.all([this.playerRig.readyPromise, this.wildlife.readyPromise])
      .then(() => {
        if (!this.disposed) {
          document.body.dataset.assetsReady = '1';
          this.emitHud();
        }
      })
      .catch(() => {});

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
      this.postFx = createPostProcessing(this.renderer, this.scene, this.camera, w, h);
      this.renderer.compile(this.scene, this.camera);
    }

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
  }

  private populateResources(treeCount: number, rockCount: number): void {
    this.resourcesGroup.clear();
    this.resourceMeshes.clear();
    this.swayingCrowns = [];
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
      mesh.updateMatrix();
      mesh.matrixAutoUpdate = false;
      const crown = mesh.getObjectByName('crown');
      if (crown) {
        this.swayingCrowns.push({ crown, root: mesh, phase: res.x * 0.25 });
      }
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
    this.postFx?.setSize(w, h, this.renderer.getPixelRatio());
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
    this.playerRig?.resetAlive();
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
    this.playerRig?.resetAlive();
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

  public playUiSound(kind: 'hover' | 'click' | 'select' | 'open' | 'close'): void {
    if (this.settings.uiSoundEnabled === false) return;
    if (kind === 'hover') this.sound.playUiHover();
    else if (kind === 'click') this.sound.playUiClick();
    else if (kind === 'select') this.sound.playUiSelect();
    else if (kind === 'open') this.sound.playUiOpen();
    else if (kind === 'close') this.sound.playUiClose();
  }

  public updateSettings(patch: Partial<GameSettings>): void {
    this.settings = { ...this.settings, ...patch };
    this.sound.updateSettings(this.settings);
    if (patch.graphicsPreset || patch.resolutionScale !== undefined) {
      const p = GRAPHICS_PRESETS[this.settings.graphicsPreset];
      const baseCap = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, p.pixelRatioCap);
      const scale = this.settings.resolutionScale ?? 1;
      this.renderer.setPixelRatio(Math.max(0.5, Math.min(2, baseCap * scale)));
    }
    if (patch.graphicsPreset || patch.shadowQuality !== undefined) {
      const p = GRAPHICS_PRESETS[this.settings.graphicsPreset];
      const sq = this.settings.shadowQuality ?? (p.shadowsEnabled ? (p.shadowMapSize >= 2048 ? 'high' : 'soft') : 'off');
      const enabled = !this.isSoftwareGl && sq !== 'off';
      this.renderer.shadowMap.enabled = enabled;
      this.sunLight.castShadow = enabled;
      if (enabled) {
        const size = sq === 'high' ? 2048 : 1024;
        if (this.sunLight.shadow.mapSize.x !== size) {
          this.sunLight.shadow.mapSize.set(size, size);
          this.sunLight.shadow.map?.dispose();
          this.sunLight.shadow.map = null;
        }
      }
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
    this.playerRig.triggerAction('craft');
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
    if (prompt.kind === 'gather' || prompt.kind === 'loot') {
      const targetRes = this.resources.find((r) => r.id === prompt.targetId && r.hp > 0);
      const isChopMine =
        targetRes &&
        (targetRes.kind === 'palm_tree' ||
          targetRes.kind === 'banana_tree' ||
          targetRes.kind === 'jungle_tree' ||
          targetRes.kind === 'rock_node' ||
          targetRes.kind === 'iron_ore' ||
          targetRes.kind === 'coal');
      this.playerRig.triggerAction(isChopMine ? 'attack' : 'pickup');
    } else if (prompt.kind === 'hunt') {
      this.playerRig.triggerAction('attack');
    } else {
      this.playerRig.triggerAction('interact');
    }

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
        if (hit.species === 'bull' || hit.species === 'deer' || hit.species === 'stag' || hit.species === 'boar') {
          this.gainItem('raw_meat', 2);
          this.gainItem('hide', 1);
        } else if (hit.species === 'wolf' || hit.species === 'fox') {
          this.gainItem('raw_meat', 1);
          this.gainItem('hide', 1);
        } else if (hit.species === 'chicken') {
          this.gainItem('egg', 1);
          this.gainItem('feather', 2);
        } else {
          this.gainItem('raw_meat', 1);
        }
        this.checkProgression();
      } else if (hit) {
        this.addToast(`Startled ${hit.displayName}`, 'info');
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
    this.playerRig.triggerAction('hurt');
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
    this.playerRig.triggerAction('death');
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
    // Slight northern slant so morning sunbeams cut diagonally through mossy forest mist toward camera
    const sunZ = -28;
    _sunDir.set(sunX, sunY, sunZ).normalize();

    const daylight = clamp((sunElev + 0.14) / 0.55, 0, 1);
    const sunsetWarm = Math.exp(-Math.pow((sunElev - 0.08) / 0.18, 2));
    // Peaks during golden early morning (0.24..0.38) for dramatic mossy forest mist & god rays
    const morningBoost = Math.exp(-Math.pow((this.timeOfDay - 0.295) / 0.068, 2));
    const stormFactor =
      this.weather === 'storm' ? 1.0 : this.weather === 'heavy_rain' ? 0.72 : this.weather === 'rain' ? 0.45 : this.weather === 'cloudy' ? 0.35 : 0;

    // Sky & fog color temperature choreography synced with atmospheric sky dome (zero allocations)
    _zenithCol.copy(C_ZENITH_NIGHT).lerp(C_ZENITH_DAY, daylight);
    _zenithCol.lerp(C_ZENITH_DUSK, sunsetWarm * 0.46 * (1 - stormFactor * 0.5));
    _zenithCol.lerp(C_ZENITH_STORM, stormFactor * 0.72);

    _skyCol.copy(C_SKY_NIGHT).lerp(C_SKY_DAY, daylight);
    _skyCol.lerp(C_SKY_DUSK, sunsetWarm * 0.65 * (1 - stormFactor * 0.6));
    _skyCol.lerp(C_SKY_STORM, stormFactor * 0.68);
    if (this.weather === 'fog') _skyCol.lerp(C_SKY_FOG, 0.48);

    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.5);
      _skyCol.lerp(C_FLASH_SKY, this.lightningFlash * 0.55);
      _zenithCol.lerp(C_FLASH_ZEN, this.lightningFlash * 0.45);
    }

    _fogCol
      .copy(_skyCol)
      .lerp(C_FOG_HAZE, daylight * 0.28 * (1 - stormFactor))
      .lerp(C_FOG_MORN_MIST, morningBoost * 0.48 * (1 - stormFactor))
      .lerp(C_FOG_MORN_GOLD, morningBoost * 0.22 * (1 - stormFactor));
    if (this.isUnderwater) {
      _fogCol.setHex(0x0d596b);
      this.skyDome.visible = false;
      this.scene.background = _fogCol;
      (this.scene.fog as THREE.FogExp2).density = 0.068;
    } else {
      this.skyDome.visible = true;
      this.skyDome.position.copy(this.camera.position);
      this.scene.background = _fogCol;
      const presetFog = GRAPHICS_PRESETS[this.settings.graphicsPreset].fogDensityScale;
      const weatherFog =
        this.weather === 'fog'
          ? 0.012
          : this.weather === 'storm'
          ? 0.0082
          : this.weather === 'heavy_rain'
          ? 0.0068
          : 0.0042 + morningBoost * 0.0046;
      (this.scene.fog as THREE.FogExp2).density = weatherFog * presetFog;
    }
    (this.scene.fog as THREE.FogExp2).color.copy(_fogCol);

    // Update sky dome uniforms
    _sunTintCol.copy(C_SUN_NOON).lerp(C_SUN_WARM, sunsetWarm * 0.72);
    this.skyMaterial.uniforms.uTime.value = this.elapsedSeconds;
    this.skyMaterial.uniforms.uSunDir.value.copy(_sunDir);
    this.skyMaterial.uniforms.uZenithColor.value.copy(_zenithCol);
    this.skyMaterial.uniforms.uHorizonColor.value.copy(_fogCol);
    this.skyMaterial.uniforms.uSunTint.value.copy(_sunTintCol);
    this.skyMaterial.uniforms.uStorm.value = stormFactor;
    this.skyMaterial.uniforms.uDaylight.value = daylight;

    // Sun & Moon positions
    this.sunLight.position.set(this.playerX + sunX * 0.6, Math.max(14, sunY * 0.65), this.playerZ + sunZ * 0.6);
    this.sunLight.target.position.set(this.playerX, this.playerY, this.playerZ);
    this.sunLight.intensity = (0.3 + daylight * 2.3) * (1 - stormFactor * 0.48) + this.lightningFlash * 2.2;
    this.sunLight.color.setHex(0xd4e4ff).lerp(C_SUN_LIGHT_DAY, daylight).lerp(C_SUN_LIGHT_WARM, sunsetWarm * 0.65);

    _hemiSky.setHex(0x223452).lerp(C_HEMI_SKY_DAY, daylight);
    _hemiGround.setHex(0x1a221c).lerp(C_HEMI_GND_DAY, daylight);
    this.hemiLight.color.copy(_hemiSky);
    this.hemiLight.groundColor.copy(_hemiGround);
    this.hemiLight.intensity = (0.34 + daylight * 0.56) * (1 - stormFactor * 0.25);

    this.sunDisc.position.set(_sunDir.x * 320, _sunDir.y * 320, _sunDir.z * 320);
    this.sunDisc.lookAt(this.camera.position);
    this.sunDisc.visible = false; // Handled smoothly inside atmospheric sky dome shader

    this.moonDisc.position.set(-_sunDir.x * 320, -_sunDir.y * 320, -_sunDir.z * 320);
    this.moonDisc.lookAt(this.camera.position);
    this.moonDisc.visible = sunElev < 0.08;

    (this.stars.material as THREE.PointsMaterial).opacity = clamp((0.2 - daylight) * 1.4, 0, 0.92);

    // Drifting soft cumulus cloud sprites tinted smoothly with time-of-day & storm
    this.cloudMat.color
      .setHex(0x2b384d)
      .lerp(C_CLOUD_DAY, daylight)
      .lerp(C_CLOUD_WARM, sunsetWarm * 0.45 * (1 - stormFactor))
      .lerp(C_CLOUD_STORM, stormFactor * 0.65);
    this.cloudMat.opacity = clamp((0.46 + stormFactor * 0.22) * (0.32 + daylight * 0.68), 0.16, 0.72);
    for (const cg of this.cloudsGroup.children) {
      cg.position.x += (cg.userData.speed as number) * (1 + stormFactor * 1.6) * dt;
      if (cg.position.x > 180) cg.position.x = -180;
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

    // Campfire flicker, smoke wisps & water collectors filling
    let activeFire: PlacedBuilding | null = null;
    for (const b of this.buildings) {
      if (b.kind === 'campfire') {
        activeFire = b;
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
    for (const sp of this.smokeSprites) {
      if (!activeFire) {
        sp.visible = false;
        continue;
      }
      sp.visible = true;
      const p = ((this.elapsedSeconds * 0.55 + (sp.userData.phase as number)) % 3.6) / 3.6;
      sp.position.set(
        activeFire.x + Math.sin(this.elapsedSeconds * 0.8 + (sp.userData.phase as number)) * (0.2 + p * 0.8) + p * 0.9,
        activeFire.y + 0.75 + p * 3.8,
        activeFire.z + Math.cos(this.elapsedSeconds * 0.65 + (sp.userData.phase as number)) * (0.15 + p * 0.5)
      );
      const s = 0.65 + p * 2.1;
      sp.scale.set(s, s, 1);
    }

    // Warm lantern flicker & HDR bloom boost at twilight/night
    for (let i = 0; i < this.lanternLights.length; i++) {
      const ll = this.lanternLights[i];
      const base = 3.2 + (1 - daylight) * 4.2;
      ll.intensity = base + Math.sin(this.elapsedSeconds * 7.5 + i * 2.1) * 0.55;
    }
    this.mats.lanternGlass.emissiveIntensity = 2.6 + (1 - daylight) * 2.2 + Math.sin(this.elapsedSeconds * 6.2) * 0.25;
    this.mats.lanternGlow.opacity = 0.56 + (1 - daylight) * 0.34;
    if (this.postFx) {
      this.postFx.setBloomStrength(0.46 + (1 - daylight) * 0.26);
    }

    this.terrainWater.update(
      this.elapsedSeconds,
      dt,
      daylight,
      _sunDir,
      _skyCol,
      _fogCol,
      (this.scene.fog as THREE.FogExp2).density,
      stormFactor
    );
    this.volumetric.update(this.elapsedSeconds, _sunDir, daylight, sunsetWarm, stormFactor, morningBoost);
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

    this.playerSpeed = speed;
    this.isMoving = isMoving;
    this.isSprinting = isSprinting;

    // Drive rigged GLB player animation state machine
    this.playerRig.update({
      dt,
      x: this.playerX,
      y: this.playerY,
      z: this.playerZ,
      yaw: this.playerYaw,
      speed,
      isMoving,
      isSprinting,
      isCrouching: this.isCrouching,
      isSwimming: this.isSwimming,
      isGrounded: this.isGrounded,
      isDead: this.phase === 'gameover',
    });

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
        label: `Track ${animal.displayName}`,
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
      // Atmospheric morning vista gazing across mossy forest trees pierced by golden sunbeams & drifting mist
      const t = this.elapsedSeconds * 0.11;
      const cx = Math.sin(t) * 18 + 6;
      const cz = Math.cos(t) * 8 + 58;
      const cy = Math.max(groundHeightAt(cx, cz) + 7.2, 11.5 + Math.sin(t * 0.65) * 1.4);
      _v3.set(cx, cy, cz);
      _v3b.set(4.5, 6.2, 24);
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
      } else {
        // Keep Adventurer idle breathing / death clamp alive during title & gameover screens
        this.playerRig.update({
          dt,
          x: this.playerX,
          y: this.playerY,
          z: this.playerZ,
          yaw: this.playerYaw,
          speed: 0,
          isMoving: false,
          isSprinting: false,
          isCrouching: false,
          isSwimming: this.isSwimming,
          isGrounded: true,
          isDead: this.phase === 'gameover',
        });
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

      // Gentle wind sway on cached palm/jungle tree crowns (zero recursive scene lookups!)
      const swayBoost = this.weather === 'storm' ? 0.08 : this.weather === 'rain' ? 0.045 : 0.022;
      const tSway = this.elapsedSeconds * 1.6;
      for (let i = 0; i < this.swayingCrowns.length; i++) {
        const entry = this.swayingCrowns[i];
        if (!entry.root.visible) continue;
        entry.crown.rotation.z = Math.sin(tSway + entry.phase) * swayBoost;
      }

      if (this.postFx) {
        this.postFx.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }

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
    this.skyDome?.geometry.dispose();
    this.skyMaterial?.dispose();
    this.cloudMat?.dispose();
    this.smokeMat?.dispose();
    this.grassInstanced?.geometry.dispose();
    (this.grassInstanced?.material as THREE.Material | undefined)?.dispose();
    this.postFx?.dispose();
    this.volumetric?.dispose();
    this.sound.dispose();
    this.terrainWater?.dispose();
    this.playerRig?.dispose();
    this.wildlife?.dispose();
    this.mats?.dispose();
    this.textures?.dispose();
    this.renderer?.dispose();
  }
}

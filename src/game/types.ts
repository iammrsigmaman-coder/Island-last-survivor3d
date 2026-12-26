export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type WeatherType =
  | 'sunny'
  | 'cloudy'
  | 'rain'
  | 'heavy_rain'
  | 'fog'
  | 'storm';

export type TimeOfDayPhase =
  | 'sunrise'
  | 'morning'
  | 'afternoon'
  | 'sunset'
  | 'night';

export type RegionId =
  | 'beach'
  | 'forest'
  | 'mountain'
  | 'freshwater'
  | 'cliffs'
  | 'shipwreck'
  | 'camp'
  | 'cave';

export type ItemCategory =
  | 'food'
  | 'water'
  | 'materials'
  | 'tools'
  | 'weapons'
  | 'medical'
  | 'building'
  | 'special';

export type EquipSlot =
  | 'hand'
  | 'backpack'
  | 'clothing';

export type GraphicsPreset = 'low' | 'medium' | 'high' | 'ultra';

export interface ItemDef {
  id: string;
  name: string;
  category: ItemCategory;
  description: string;
  maxStack: number;
  icon: string;
  color: string;
  equipSlot?: EquipSlot;
  toolKind?: 'axe' | 'pickaxe' | 'knife' | 'spear' | 'rod' | 'torch';
  toolPower?: number;
  hungerRestore?: number;
  thirstRestore?: number;
  healthRestore?: number;
  energyRestore?: number;
  warmthBonus?: number;
  unsafeWater?: boolean;
  cookResult?: string;
  cookTime?: number;
  armorBonus?: number;
  extraSlots?: number;
}

export interface InventorySlot {
  itemId: string;
  quantity: number;
}

export interface RecipeIngredient {
  itemId: string;
  quantity: number;
}

export interface CraftingRecipe {
  id: string;
  outputItemId: string;
  outputQty: number;
  category: 'tools' | 'survival' | 'equipment' | 'advanced' | 'cooking' | 'medical';
  ingredients: RecipeIngredient[];
  craftTime: number; // seconds
  requiresWorkbench?: boolean;
  requiresCampfire?: boolean;
  description: string;
}

export type BuildingKind =
  | 'shelter'
  | 'floor'
  | 'wall'
  | 'door'
  | 'roof'
  | 'chest'
  | 'campfire'
  | 'bed'
  | 'workbench'
  | 'water_collector'
  | 'fence'
  | 'watchtower';

export interface BuildingDef {
  kind: BuildingKind;
  name: string;
  description: string;
  cost: RecipeIngredient[];
  radius: number;
  height: number;
  blocksMovement: boolean;
  providesShelter?: boolean;
  providesWarmth?: boolean;
  allowsSleep?: boolean;
  allowsCooking?: boolean;
  allowsStorage?: boolean;
  allowsWorkbench?: boolean;
  collectsWater?: boolean;
}

export interface PlacedBuilding {
  id: string;
  kind: BuildingKind;
  x: number;
  y: number;
  z: number;
  rotY: number;
  builtAt: number;
  storedItems?: InventorySlot[];
  cookingItemId?: string | null;
  cookingProgress?: number; // 0..1
  waterLevel?: number; // 0..100 for water collector
  fuel?: number; // 0..100 for campfire
}

export interface PlayerStats {
  health: number; // 0..100
  hunger: number; // 0..100
  thirst: number; // 0..100
  stamina: number; // 0..100
  energy: number; // 0..100
  temperature: number; // 30..42 C (ideal 36.5..37.5)
}

export interface EquippedItems {
  hand: string | null;
  backpack: string | null;
  clothing: string | null;
}

export interface QuestObjective {
  id: string;
  kind:
    | 'collect_item'
    | 'craft_item'
    | 'build_kind'
    | 'discover_region'
    | 'catch_fish'
    | 'survive_nights'
    | 'cook_food'
    | 'drink_water';
  targetId?: string;
  required: number;
  label: string;
}

export interface QuestDef {
  id: string;
  stage: 1 | 2 | 3 | 4 | 5;
  title: string;
  summary: string;
  objectives: QuestObjective[];
  rewards: RecipeIngredient[];
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  icon: string;
}

export interface LandmarkDef {
  id: RegionId;
  name: string;
  x: number;
  z: number;
  discoverRadius: number;
  description: string;
  icon: string;
}

export interface ResourceState {
  id: string;
  kind:
    | 'stick'
    | 'stone'
    | 'flint'
    | 'fiber'
    | 'coconut_ground'
    | 'berries'
    | 'mushroom'
    | 'seashell'
    | 'driftwood'
    | 'clay'
    | 'iron_ore'
    | 'coal'
    | 'palm_tree'
    | 'banana_tree'
    | 'jungle_tree'
    | 'rock_node'
    | 'crate'
    | 'barrel';
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
  hp: number;
  maxHp: number;
  depletedAt: number | null; // game elapsed seconds
  respawnSeconds: number;
}

export type AnimalSpecies =
  | 'stag'
  | 'deer'
  | 'bull'
  | 'fox'
  | 'wolf'
  | 'frog'
  | 'snake'
  | 'stork'
  | 'flamingo'
  | 'parrot'
  | 'boar'
  | 'rabbit'
  | 'chicken'
  | 'lizard'
  | 'tropical_bird'
  | 'crab'
  | 'hermit_crab'
  | 'seagull'
  | 'tropical_fish'
  | 'reef_fish'
  | 'ocean_fish';

export interface WildlifeSnapshot {
  id: string;
  species: AnimalSpecies;
  x: number;
  z: number;
  hp: number;
}

export interface GameSettings {
  graphicsPreset: GraphicsPreset;
  shadowQuality?: 'off' | 'soft' | 'high';
  resolutionScale?: number; // 0.6..1.25
  masterVolume: number; // 0..1
  sfxVolume: number; // 0..1
  ambientVolume: number; // 0..1
  mouseSensitivity: number; // 0.3..2.0
  invertY: boolean;
  showCompass: boolean;
  showControlsHint: boolean;
  uiSoundEnabled?: boolean;
  reducedMotion?: boolean;
}

export interface PlayerCounters {
  itemsCollected: Record<string, number>;
  itemsCrafted: Record<string, number>;
  buildingsBuilt: Record<string, number>;
  fishCaught: number;
  foodCooked: number;
  waterDrunk: number;
  nightsSurvived: number;
  animalsTracked: number;
  distanceTraveled: number;
}

export interface SaveData {
  version: number;
  savedAt: number;
  slotName: string;
  dayCount: number;
  timeOfDay: number; // 0..1 (0.25=6am sunrise, 0.5=noon, 0.75=6pm sunset)
  elapsedSeconds: number;
  weather: WeatherType;
  weatherTimer: number;
  player: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    stats: PlayerStats;
    equipped: EquippedItems;
    inventory: (InventorySlot | null)[];
    activeHotbarIndex: number;
    isCrouching: boolean;
  };
  buildings: PlacedBuilding[];
  depletedResources: Record<string, number>;
  discoveredRegions: RegionId[];
  exploredGrid: number[]; // flattened 32x32 fog-of-war bits
  completedQuests: string[];
  activeQuestId: string;
  unlockedAchievements: string[];
  counters: PlayerCounters;
  markers: Array<{ id: string; label: string; x: number; z: number }>;
  settings: GameSettings;
}

export interface InteractionPrompt {
  label: string;
  sublabel?: string;
  actionKey: string;
  progress?: number;
  kind: 'gather' | 'fish' | 'drink' | 'cook' | 'sleep' | 'chest' | 'workbench' | 'collect_water' | 'loot' | 'hunt';
  targetId: string;
}

export interface FishingState {
  active: boolean;
  phase: 'idle' | 'casting' | 'waiting' | 'bite' | 'reeling';
  timer: number;
  biteWindow: number;
  reelProgress: number; // 0..1
  caughtSpecies?: string;
}

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'info' | 'gain' | 'quest' | 'warn' | 'achievement';
}

export interface HudSnapshot {
  phase: GamePhase;
  stats: PlayerStats;
  dayCount: number;
  timeOfDay: number;
  timePhase: TimeOfDayPhase;
  weather: WeatherType;
  region: RegionId;
  regionName: string;
  playerX: number;
  playerY: number;
  playerZ: number;
  playerYaw: number;
  cameraYaw: number;
  isSwimming: boolean;
  isUnderwater: boolean;
  isNearFire: boolean;
  isSheltered: boolean;
  inventory: (InventorySlot | null)[];
  inventorySize: number;
  equipped: EquippedItems;
  activeHotbarIndex: number;
  interaction: InteractionPrompt | null;
  fishing: FishingState;
  buildMode: BuildingKind | null;
  buildValid: boolean;
  buildings: PlacedBuilding[];
  discoveredRegions: RegionId[];
  exploredGrid: number[];
  completedQuests: string[];
  activeQuestId: string;
  unlockedAchievements: string[];
  counters: PlayerCounters;
  markers: Array<{ id: string; label: string; x: number; z: number }>;
  settings: GameSettings;
  hasWorkbenchNearby: boolean;
  nearCampfireId: string | null;
  nearChestId: string | null;
  nearWaterCollectorId: string | null;
  toasts: ToastMessage[];
  elapsedSeconds: number;
  deathReason: string | null;
  hasSavedGame: boolean;
  saveSlots: Array<{ key: string; slotName: string; dayCount: number; savedAt: number; region: RegionId }>;
  isMobileLayout: boolean;
  wildlifeCount: number;
}

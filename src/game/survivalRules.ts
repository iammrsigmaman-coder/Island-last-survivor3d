import {
  BACKPACK_BONUS_SLOTS,
  BASE_INVENTORY_SLOTS,
  DEFAULT_SETTINGS,
  SAVE_VERSION,
  SPAWN_POINT,
} from './config';
import { CRAFTING_RECIPES } from './craftingData';
import { ITEMS } from './itemsData';
import { ACHIEVEMENTS, QUESTS } from './questData';
import { createEmptyExploredGrid, groundHeightAt } from './terrainMath';
import {
  CraftingRecipe,
  EquippedItems,
  InventorySlot,
  PlayerCounters,
  PlayerStats,
  QuestDef,
  QuestObjective,
  RegionId,
  SaveData,
  TimeOfDayPhase,
  WeatherType,
} from './types';

export function getTimeOfDayPhase(timeOfDay: number): TimeOfDayPhase {
  const t = ((timeOfDay % 1) + 1) % 1;
  if (t >= 0.2 && t < 0.3) return 'sunrise';
  if (t >= 0.3 && t < 0.5) return 'morning';
  if (t >= 0.5 && t < 0.72) return 'afternoon';
  if (t >= 0.72 && t < 0.82) return 'sunset';
  return 'night';
}

export function formatGameClock(timeOfDay: number): string {
  const t = ((timeOfDay % 1) + 1) % 1;
  const totalMinutes = Math.floor(t * 24 * 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function getInventoryCapacity(equipped: EquippedItems): number {
  return equipped.backpack ? BASE_INVENTORY_SLOTS + BACKPACK_BONUS_SLOTS : BASE_INVENTORY_SLOTS;
}

export function countItem(inventory: (InventorySlot | null)[], itemId: string): number {
  let total = 0;
  for (const slot of inventory) {
    if (slot && slot.itemId === itemId) total += slot.quantity;
  }
  return total;
}

export function addItemToInventory(
  inventory: (InventorySlot | null)[],
  itemId: string,
  amount: number,
  capacity: number
): { inventory: (InventorySlot | null)[]; added: number; overflow: number } {
  const def = ITEMS[itemId];
  if (!def || amount <= 0) {
    return { inventory, added: 0, overflow: Math.max(0, amount) };
  }

  const next = inventory.slice(0, capacity).map((s) => (s ? { ...s } : null));
  while (next.length < capacity) next.push(null);

  let remaining = Math.floor(amount);
  const maxStack = Math.max(1, def.maxStack);

  // Fill existing stacks first
  for (let i = 0; i < next.length && remaining > 0; i++) {
    const slot = next[i];
    if (slot && slot.itemId === itemId && slot.quantity < maxStack) {
      const canAdd = Math.min(maxStack - slot.quantity, remaining);
      slot.quantity += canAdd;
      remaining -= canAdd;
    }
  }

  // Fill empty slots next
  for (let i = 0; i < next.length && remaining > 0; i++) {
    if (!next[i]) {
      const toPut = Math.min(maxStack, remaining);
      next[i] = { itemId, quantity: toPut };
      remaining -= toPut;
    }
  }

  return {
    inventory: next,
    added: Math.floor(amount) - remaining,
    overflow: remaining,
  };
}

export function removeItemFromInventory(
  inventory: (InventorySlot | null)[],
  itemId: string,
  amount: number
): { inventory: (InventorySlot | null)[]; removed: number } {
  if (amount <= 0) return { inventory, removed: 0 };
  const next = inventory.map((s) => (s ? { ...s } : null));
  let remaining = Math.floor(amount);

  for (let i = next.length - 1; i >= 0 && remaining > 0; i--) {
    const slot = next[i];
    if (slot && slot.itemId === itemId) {
      const take = Math.min(slot.quantity, remaining);
      slot.quantity -= take;
      remaining -= take;
      if (slot.quantity <= 0) next[i] = null;
    }
  }

  return {
    inventory: next,
    removed: Math.floor(amount) - remaining,
  };
}

export function canAffordIngredients(
  inventory: (InventorySlot | null)[],
  ingredients: { itemId: string; quantity: number }[]
): boolean {
  return ingredients.every((ing) => countItem(inventory, ing.itemId) >= ing.quantity);
}

export function canCraftRecipe(
  recipe: CraftingRecipe,
  inventory: (InventorySlot | null)[],
  ctx: { hasWorkbench: boolean; hasCampfire: boolean }
): { ok: boolean; reason?: string } {
  if (recipe.requiresWorkbench && !ctx.hasWorkbench) {
    return { ok: false, reason: 'Requires Workbench nearby' };
  }
  if (recipe.requiresCampfire && !ctx.hasCampfire) {
    return { ok: false, reason: 'Requires Campfire nearby' };
  }
  if (!canAffordIngredients(inventory, recipe.ingredients)) {
    return { ok: false, reason: 'Not enough materials' };
  }
  return { ok: true };
}

export function executeCraft(
  recipe: CraftingRecipe,
  inventory: (InventorySlot | null)[],
  capacity: number,
  ctx: { hasWorkbench: boolean; hasCampfire: boolean }
): { ok: boolean; inventory: (InventorySlot | null)[]; reason?: string } {
  const check = canCraftRecipe(recipe, inventory, ctx);
  if (!check.ok) return { ok: false, inventory, reason: check.reason };

  let next = inventory.map((s) => (s ? { ...s } : null));
  for (const ing of recipe.ingredients) {
    const rem = removeItemFromInventory(next, ing.itemId, ing.quantity);
    if (rem.removed < ing.quantity) {
      return { ok: false, inventory, reason: 'Insufficient materials' };
    }
    next = rem.inventory;
  }

  const add = addItemToInventory(next, recipe.outputItemId, recipe.outputQty, capacity);
  if (add.added < recipe.outputQty) {
    return { ok: false, inventory, reason: 'Inventory full' };
  }

  return { ok: true, inventory: add.inventory };
}

export function moveInventorySlot(
  inventory: (InventorySlot | null)[],
  fromIdx: number,
  toIdx: number
): (InventorySlot | null)[] {
  if (
    fromIdx === toIdx ||
    fromIdx < 0 ||
    toIdx < 0 ||
    fromIdx >= inventory.length ||
    toIdx >= inventory.length
  ) {
    return inventory;
  }
  const next = inventory.map((s) => (s ? { ...s } : null));
  const a = next[fromIdx];
  const b = next[toIdx];
  if (!a) return next;

  if (b && b.itemId === a.itemId) {
    const def = ITEMS[a.itemId];
    const maxStack = def ? def.maxStack : 1;
    const transfer = Math.min(a.quantity, maxStack - b.quantity);
    if (transfer > 0) {
      b.quantity += transfer;
      a.quantity -= transfer;
      if (a.quantity <= 0) next[fromIdx] = null;
      return next;
    }
  }

  next[fromIdx] = b;
  next[toIdx] = a;
  return next;
}

export interface SurvivalTickContext {
  dt: number;
  isSprinting: boolean;
  isMoving: boolean;
  isSwimming: boolean;
  isNearFire: boolean;
  isSheltered: boolean;
  hasTorch: boolean;
  weather: WeatherType;
  timeOfDay: number;
  clothingWarmth: number;
}

export function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function stepSurvivalStats(
  stats: PlayerStats,
  ctx: SurvivalTickContext
): { stats: PlayerStats; deathReason: string | null } {
  const dt = Math.max(0, Math.min(ctx.dt, 0.2));
  const next: PlayerStats = { ...stats };
  const phase = getTimeOfDayPhase(ctx.timeOfDay);

  // Hunger & thirst steady survival drain (balanced so player has rich exploration window)
  const exertion = ctx.isSprinting ? 1.55 : ctx.isSwimming ? 1.4 : ctx.isMoving ? 1.12 : 0.72;
  next.hunger = clamp(next.hunger - 0.19 * exertion * dt, 0, 100);
  next.thirst = clamp(next.thirst - 0.26 * exertion * dt, 0, 100);

  // Energy drain & rest recovery
  if (ctx.isSprinting) {
    next.energy = clamp(next.energy - 0.45 * dt, 0, 100);
  } else if (ctx.isSheltered || ctx.isNearFire) {
    next.energy = clamp(next.energy + (ctx.isMoving ? 0.08 : 0.65) * dt, 0, 100);
  } else {
    next.energy = clamp(next.energy - (ctx.isMoving ? 0.12 : 0.05) * dt, 0, 100);
  }

  // Stamina drain on sprint / swim
  if (ctx.isSprinting && ctx.isMoving) {
    next.stamina = clamp(next.stamina - 16.5 * dt, 0, 100);
  } else if (ctx.isSwimming && ctx.isMoving) {
    next.stamina = clamp(next.stamina - 5.5 * dt, 0, 100);
  } else {
    const recovery = 11.5 * (0.45 + 0.55 * (next.energy / 100));
    next.stamina = clamp(next.stamina + recovery * dt, 0, 100);
  }

  // Dynamic body temperature target based on time, weather, swimming, fire, shelter & clothes
  let ambientTemp = 36.8;
  if (phase === 'night') ambientTemp -= 2.9;
  else if (phase === 'sunrise') ambientTemp -= 1.2;
  else if (phase === 'afternoon') ambientTemp += 0.9;

  if (ctx.weather === 'rain') ambientTemp -= 1.4;
  else if (ctx.weather === 'heavy_rain') ambientTemp -= 2.2;
  else if (ctx.weather === 'storm') ambientTemp -= 3.1;
  else if (ctx.weather === 'fog') ambientTemp -= 0.9;

  if (ctx.isSwimming) ambientTemp -= 2.2;
  if (ctx.isSheltered) ambientTemp += 1.9;
  if (ctx.isNearFire) ambientTemp += 3.6;
  if (ctx.hasTorch) ambientTemp += 1.1;
  ambientTemp += ctx.clothingWarmth * 0.65;

  const targetTemp = clamp(ambientTemp, 32.0, 39.2);
  next.temperature = next.temperature + (targetTemp - next.temperature) * Math.min(1, dt * 0.18);

  // Health impact from starvation, dehydration, hypothermia, exhaustion
  let healthDelta = 0;
  let deathReason: string | null = null;

  if (next.hunger <= 0) {
    healthDelta -= 1.8;
    deathReason = 'Starvation';
  }
  if (next.thirst <= 0) {
    healthDelta -= 2.5;
    deathReason = 'Dehydration';
  }
  if (next.temperature < 34.1) {
    healthDelta -= 1.6;
    if (!deathReason) deathReason = 'Hypothermia';
  }
  if (next.isLowStaminaSwim === undefined && ctx.isSwimming && next.stamina <= 0) {
    healthDelta -= 3.2;
    if (!deathReason) deathReason = 'Exhaustion at sea';
  }

  // Natural gentle health recovery when well fed, hydrated, warm
  if (healthDelta === 0 && next.hunger > 65 && next.thirst > 65 && next.temperature >= 35.8) {
    healthDelta = ctx.isNearFire || ctx.isSheltered ? 1.15 : 0.45;
  }

  next.health = clamp(next.health + healthDelta * dt, 0, 100);

  return {
    stats: next,
    deathReason: next.health <= 0 ? deathReason ?? 'Succumbed to the island' : null,
  };
}

// Type guard helper used above cleanly
declare module './types' {
  interface PlayerStats {
    isLowStaminaSwim?: never;
  }
}

export function applyConsumable(
  stats: PlayerStats,
  itemId: string
): { stats: PlayerStats; message: string; ok: boolean } {
  const def = ITEMS[itemId];
  if (!def) return { stats, message: 'Unknown item', ok: false };
  const hasEffect =
    def.hungerRestore || def.thirstRestore || def.healthRestore || def.energyRestore;
  if (!hasEffect) return { stats, message: `${def.name} cannot be consumed.`, ok: false };

  const next: PlayerStats = { ...stats };
  if (def.hungerRestore) next.hunger = clamp(next.hunger + def.hungerRestore, 0, 100);
  if (def.thirstRestore) next.thirst = clamp(next.thirst + def.thirstRestore, 0, 100);
  if (def.healthRestore) next.health = clamp(next.health + def.healthRestore, 0, 100);
  if (def.energyRestore) next.energy = clamp(next.energy + def.energyRestore, 0, 100);

  let message = `Used ${def.name}`;
  if (def.unsafeWater) message = `Drank ${def.name} — feels risky!`;
  return { stats: next, message, ok: true };
}

export function getObjectiveProgress(
  obj: QuestObjective,
  counters: PlayerCounters,
  discoveredRegions: RegionId[]
): number {
  switch (obj.kind) {
    case 'collect_item':
      return Math.min(obj.required, counters.itemsCollected[obj.targetId ?? ''] ?? 0);
    case 'craft_item':
      return Math.min(obj.required, counters.itemsCrafted[obj.targetId ?? ''] ?? 0);
    case 'build_kind':
      return Math.min(obj.required, counters.buildingsBuilt[obj.targetId ?? ''] ?? 0);
    case 'discover_region':
      return discoveredRegions.includes(obj.targetId as RegionId) ? 1 : 0;
    case 'catch_fish':
      return Math.min(obj.required, counters.fishCaught);
    case 'cook_food':
      return Math.min(obj.required, counters.foodCooked);
    case 'drink_water':
      return Math.min(obj.required, counters.waterDrunk);
    case 'survive_nights':
      return Math.min(obj.required, counters.nightsSurvived);
    default:
      return 0;
  }
}

export function isQuestComplete(
  quest: QuestDef,
  counters: PlayerCounters,
  discoveredRegions: RegionId[]
): boolean {
  return quest.objectives.every(
    (obj) => getObjectiveProgress(obj, counters, discoveredRegions) >= obj.required
  );
}

export function evaluateAchievements(
  current: string[],
  ctx: {
    started: boolean;
    counters: PlayerCounters;
    discoveredRegions: RegionId[];
    completedQuests: string[];
  }
): string[] {
  const unlocked = new Set(current);
  const add = (id: string) => {
    if (ACHIEVEMENTS.some((a) => a.id === id)) unlocked.add(id);
  };

  if (ctx.started) add('first_steps');
  if ((ctx.counters.buildingsBuilt['campfire'] ?? 0) >= 1) add('first_fire');
  if ((ctx.counters.buildingsBuilt['shelter'] ?? 0) >= 1) add('shelter_builder');
  if (ctx.discoveredRegions.length >= 2) add('explorer');
  if (ctx.counters.fishCaught >= 1) add('fisherman');
  if (ctx.counters.animalsTracked >= 1) add('hunter');
  if (ctx.counters.nightsSurvived >= 1) add('night_survivor');
  if (
    (ctx.counters.itemsCrafted['improved_axe'] ?? 0) >= 1 ||
    (ctx.counters.itemsCrafted['improved_pickaxe'] ?? 0) >= 1 ||
    (ctx.counters.itemsCrafted['deep_rod'] ?? 0) >= 1
  ) {
    add('master_crafter');
  }
  if (ctx.discoveredRegions.length >= 8) add('island_explorer');
  if (ctx.completedQuests.length >= QUESTS.length) add('master_survivor');

  return Array.from(unlocked);
}

export function createInitialCounters(): PlayerCounters {
  return {
    itemsCollected: {},
    itemsCrafted: {},
    buildingsBuilt: {},
    fishCaught: 0,
    foodCooked: 0,
    waterDrunk: 0,
    nightsSurvived: 0,
    animalsTracked: 0,
    distanceTraveled: 0,
  };
}

export function createNewSaveData(slotName = 'Auto Save'): SaveData {
  const inventory: (InventorySlot | null)[] = new Array(BASE_INVENTORY_SLOTS).fill(null);
  inventory[0] = { itemId: 'coconut', quantity: 2 };
  inventory[1] = { itemId: 'water_container', quantity: 1 };
  inventory[2] = { itemId: 'bandage', quantity: 1 };

  const spawnY = groundHeightAt(SPAWN_POINT.x, SPAWN_POINT.z);
  return {
    version: SAVE_VERSION,
    savedAt: Date.now(),
    slotName,
    dayCount: 1,
    timeOfDay: 0.285, // Golden morning sunrise filtering through mossy forest mist
    elapsedSeconds: 0,
    weather: 'sunny',
    weatherTimer: 95,
    player: {
      x: SPAWN_POINT.x,
      y: spawnY,
      z: SPAWN_POINT.z,
      yaw: SPAWN_POINT.yaw,
      stats: {
        health: 100,
        hunger: 92,
        thirst: 88,
        stamina: 100,
        energy: 96,
        temperature: 36.9,
      },
      equipped: {
        hand: null,
        backpack: null,
        clothing: null,
      },
      inventory,
      activeHotbarIndex: 0,
      isCrouching: false,
    },
    buildings: [],
    depletedResources: {},
    discoveredRegions: ['beach'],
    exploredGrid: createEmptyExploredGrid(),
    completedQuests: [],
    activeQuestId: QUESTS[0].id,
    unlockedAchievements: ['first_steps'],
    counters: createInitialCounters(),
    markers: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function validateSaveData(raw: unknown): SaveData | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<SaveData>;
  if (!obj.player || typeof obj.player !== 'object') return null;
  if (!obj.player.stats || typeof obj.player.stats.health !== 'number') return null;
  if (!Array.isArray(obj.player.inventory)) return null;

  const base = createNewSaveData(typeof obj.slotName === 'string' ? obj.slotName : 'Recovered Save');
  return {
    ...base,
    ...obj,
    version: SAVE_VERSION,
    savedAt: typeof obj.savedAt === 'number' ? obj.savedAt : Date.now(),
    dayCount: typeof obj.dayCount === 'number' && obj.dayCount >= 1 ? Math.floor(obj.dayCount) : 1,
    timeOfDay: typeof obj.timeOfDay === 'number' ? ((obj.timeOfDay % 1) + 1) % 1 : 0.34,
    elapsedSeconds: typeof obj.elapsedSeconds === 'number' ? Math.max(0, obj.elapsedSeconds) : 0,
    weather: obj.weather ?? 'sunny',
    weatherTimer: typeof obj.weatherTimer === 'number' ? Math.max(5, obj.weatherTimer) : 90,
    player: {
      ...base.player,
      ...obj.player,
      stats: {
        health: clamp(obj.player.stats.health, 1, 100),
        hunger: clamp(obj.player.stats.hunger ?? 80, 0, 100),
        thirst: clamp(obj.player.stats.thirst ?? 80, 0, 100),
        stamina: clamp(obj.player.stats.stamina ?? 100, 0, 100),
        energy: clamp(obj.player.stats.energy ?? 85, 0, 100),
        temperature: clamp(obj.player.stats.temperature ?? 36.8, 31, 41),
      },
      equipped: {
        hand: obj.player.equipped?.hand ?? null,
        backpack: obj.player.equipped?.backpack ?? null,
        clothing: obj.player.equipped?.clothing ?? null,
      },
      inventory: obj.player.inventory.map((slot) => {
        if (!slot || typeof slot.itemId !== 'string' || !ITEMS[slot.itemId]) return null;
        const maxStack = ITEMS[slot.itemId].maxStack;
        const qty = Math.floor(Number(slot.quantity) || 0);
        if (qty <= 0) return null;
        return { itemId: slot.itemId, quantity: Math.min(maxStack, qty) };
      }),
    },
    buildings: Array.isArray(obj.buildings) ? obj.buildings : [],
    depletedResources: obj.depletedResources && typeof obj.depletedResources === 'object' ? obj.depletedResources : {},
    discoveredRegions: Array.isArray(obj.discoveredRegions) && obj.discoveredRegions.length > 0 ? obj.discoveredRegions : ['beach'],
    exploredGrid: Array.isArray(obj.exploredGrid) && obj.exploredGrid.length === base.exploredGrid.length
      ? obj.exploredGrid
      : base.exploredGrid,
    completedQuests: Array.isArray(obj.completedQuests) ? obj.completedQuests : [],
    unlockedAchievements: Array.isArray(obj.unlockedAchievements) ? obj.unlockedAchievements : ['first_steps'],
    counters: {
      ...createInitialCounters(),
      ...(obj.counters ?? {}),
    },
    markers: Array.isArray(obj.markers) ? obj.markers : [],
    settings: {
      ...DEFAULT_SETTINGS,
      ...(obj.settings ?? {}),
    },
  };
}

export function getRecipeById(id: string): CraftingRecipe | undefined {
  return CRAFTING_RECIPES.find((r) => r.id === id);
}

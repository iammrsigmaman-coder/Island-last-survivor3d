import assert from 'node:assert/strict';
import test from 'node:test';
import { LAKE_CENTER, LAKE_WATER_LEVEL, SPAWN_POINT } from './config';
import { getRecipeById } from './survivalRules';
import {
  addItemToInventory,
  applyConsumable,
  countItem,
  createInitialCounters,
  createNewSaveData,
  evaluateAchievements,
  executeCraft,
  formatGameClock,
  getInventoryCapacity,
  getTimeOfDayPhase,
  isQuestComplete,
  moveInventorySlot,
  removeItemFromInventory,
  stepSurvivalStats,
  validateSaveData,
} from './survivalRules';
import { QUESTS } from './questData';
import { getRegionAt, groundHeightAt, isInFreshwaterLake, markExploredAround, createEmptyExploredGrid } from './terrainMath';

test('terrain heightfield gives dry beach at spawn, high mountain peak, and lake basin', () => {
  const spawnH = groundHeightAt(SPAWN_POINT.x, SPAWN_POINT.z);
  assert.ok(spawnH > 0.5 && spawnH < 5.0, `Expected gentle beach height at spawn, got ${spawnH}`);

  const peakH = groundHeightAt(6, -42);
  assert.ok(peakH > 22, `Expected tall volcanic ridge peak, got ${peakH}`);

  const lakeBed = groundHeightAt(LAKE_CENTER.x, LAKE_CENTER.z);
  assert.ok(lakeBed < LAKE_WATER_LEVEL, `Expected lake bed below water level, got ${lakeBed}`);
  assert.equal(isInFreshwaterLake(LAKE_CENTER.x, LAKE_CENTER.z), true);

  const deepOcean = groundHeightAt(125, 0);
  assert.ok(deepOcean < -5, `Expected deep ocean floor outside island, got ${deepOcean}`);
});

test('region detection classifies landmarks and biomes properly', () => {
  assert.equal(getRegionAt(SPAWN_POINT.x, SPAWN_POINT.z), 'beach');
  assert.equal(getRegionAt(24, 76), 'shipwreck');
  assert.equal(getRegionAt(4, 36), 'camp');
  assert.equal(getRegionAt(LAKE_CENTER.x, LAKE_CENTER.z), 'freshwater');
  assert.equal(getRegionAt(-36, -42), 'cave');
});

test('inventory add/remove/move respects stack limits and avoids duplication', () => {
  const empty = new Array(6).fill(null);
  const add1 = addItemToInventory(empty, 'wood', 65, 6);
  assert.equal(add1.added, 65);
  assert.equal(countItem(add1.inventory, 'wood'), 65);
  assert.equal(add1.inventory[0]?.quantity, 40);
  assert.equal(add1.inventory[1]?.quantity, 25);

  const moved = moveInventorySlot(add1.inventory, 1, 0);
  assert.equal(moved[0]?.quantity, 25);
  assert.equal(moved[1]?.quantity, 40);
  assert.equal(countItem(moved, 'wood'), 65);

  const rem = removeItemFromInventory(add1.inventory, 'wood', 30);
  assert.equal(rem.removed, 30);
  assert.equal(countItem(rem.inventory, 'wood'), 35);

  assert.equal(getInventoryCapacity({ hand: null, backpack: null, clothing: null }), 24);
  assert.equal(getInventoryCapacity({ hand: null, backpack: 'backpack', clothing: null }), 32);
});

test('crafting consumes exact ingredients and enforces station requirements', () => {
  let inv = new Array(12).fill(null);
  inv = addItemToInventory(inv, 'stick', 5, 12).inventory;
  inv = addItemToInventory(inv, 'stone', 3, 12).inventory;
  inv = addItemToInventory(inv, 'fiber', 4, 12).inventory;

  const axe = getRecipeById('stone_axe')!;
  const crafted = executeCraft(axe, inv, 12, { hasWorkbench: false, hasCampfire: false });
  assert.equal(crafted.ok, true);
  assert.equal(countItem(crafted.inventory, 'stone_axe'), 1);
  assert.equal(countItem(crafted.inventory, 'stick'), 2);
  assert.equal(countItem(crafted.inventory, 'stone'), 1);

  const ironAxe = getRecipeById('improved_axe')!;
  const blocked = executeCraft(ironAxe, crafted.inventory, 12, { hasWorkbench: false, hasCampfire: false });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, 'Requires Workbench nearby');
});

test('survival tick drains hunger/thirst/stamina and triggers death at zero health', () => {
  const start = { health: 100, hunger: 80, thirst: 80, stamina: 100, energy: 90, temperature: 36.8 };
  const sprinted = stepSurvivalStats(start, {
    dt: 0.2,
    isSprinting: true,
    isMoving: true,
    isSwimming: false,
    isNearFire: false,
    isSheltered: false,
    hasTorch: false,
    weather: 'sunny',
    timeOfDay: 0.5,
    clothingWarmth: 0,
  });
  assert.ok(sprinted.stats.hunger < start.hunger);
  assert.ok(sprinted.stats.thirst < start.thirst);
  assert.ok(sprinted.stats.stamina < start.stamina);
  assert.equal(sprinted.deathReason, null);

  const dying = stepSurvivalStats(
    { health: 0.1, hunger: 0, thirst: 0, stamina: 0, energy: 10, temperature: 33.5 },
    {
      dt: 0.2,
      isSprinting: false,
      isMoving: false,
      isSwimming: false,
      isNearFire: false,
      isSheltered: false,
      hasTorch: false,
      weather: 'storm',
      timeOfDay: 0.95,
      clothingWarmth: 0,
    }
  );
  assert.equal(dying.stats.health, 0);
  assert.ok(dying.deathReason !== null);
});

test('consumables, time phase, quests, achievements, exploration grid, and save validation work', () => {
  const afterCoconut = applyConsumable(
    { health: 90, hunger: 50, thirst: 40, stamina: 100, energy: 90, temperature: 36.8 },
    'coconut'
  );
  assert.equal(afterCoconut.ok, true);
  assert.equal(afterCoconut.stats.hunger, 64);
  assert.equal(afterCoconut.stats.thirst, 58);

  assert.equal(getTimeOfDayPhase(0.24), 'sunrise');
  assert.equal(getTimeOfDayPhase(0.4), 'morning');
  assert.equal(getTimeOfDayPhase(0.6), 'afternoon');
  assert.equal(getTimeOfDayPhase(0.76), 'sunset');
  assert.equal(getTimeOfDayPhase(0.05), 'night');
  assert.equal(formatGameClock(0.5), '12:00');

  const counters = createInitialCounters();
  counters.itemsCollected['stick'] = 5;
  counters.itemsCollected['stone'] = 5;
  counters.itemsCollected['fiber'] = 4;
  assert.equal(isQuestComplete(QUESTS[0], counters, ['beach']), true);

  counters.buildingsBuilt['campfire'] = 1;
  const ach = evaluateAchievements([], {
    started: true,
    counters,
    discoveredRegions: ['beach', 'forest'],
    completedQuests: [],
  });
  assert.ok(ach.includes('first_steps'));
  assert.ok(ach.includes('first_fire'));
  assert.ok(ach.includes('explorer'));

  const grid = createEmptyExploredGrid();
  assert.equal(markExploredAround(grid, 0, 0, 12), true);
  assert.ok(grid.some((v) => v === 1));

  const save = createNewSaveData('Test');
  const validated = validateSaveData(JSON.parse(JSON.stringify(save)));
  assert.ok(validated !== null);
  assert.equal(validated?.slotName, 'Test');
  assert.equal(validateSaveData('bad'), null);
});

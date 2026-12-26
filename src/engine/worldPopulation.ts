import { LAKE_CENTER, LAKE_RADIUS, SPAWN_POINT } from '../game/config';
import { createRng, groundHeightAt } from '../game/terrainMath';
import { ResourceState } from '../game/types';

export function generateIslandResources(treeTargetCount: number, rockTargetCount: number): ResourceState[] {
  const rng = createRng(41337);
  const resources: ResourceState[] = [];
  let seq = 0;

  const push = (
    kind: ResourceState['kind'],
    x: number,
    z: number,
    scale: number,
    hp: number,
    respawnSeconds: number
  ) => {
    const y = groundHeightAt(x, z);
    resources.push({
      id: `res_${kind}_${seq++}`,
      kind,
      x,
      y,
      z,
      scale,
      rotY: rng() * Math.PI * 2,
      hp,
      maxHp: hp,
      depletedAt: null,
      respawnSeconds,
    });
  };

  const farFromSpawn = (x: number, z: number, min = 4.5) =>
    Math.hypot(x - SPAWN_POINT.x, z - SPAWN_POINT.z) > min;
  const outsideLake = (x: number, z: number, pad = 2.0) =>
    Math.hypot(x - LAKE_CENTER.x, z - LAKE_CENTER.z) > LAKE_RADIUS + pad;

  // Guaranteed welcoming starter pickups right near the beach clearing (clear sightline!)
  push('stick', 10.2, 57.5, 1.05, 1, 90);
  push('stick', 14.5, 56.2, 0.95, 1, 90);
  push('stick', 7.8, 54.0, 1.0, 1, 90);
  push('stone', 15.8, 58.6, 1.0, 1, 110);
  push('stone', 8.4, 59.0, 1.05, 1, 110);
  push('stone', 13.0, 52.8, 1.0, 1, 110);
  push('fiber', 9.2, 50.6, 1.05, 1, 80);
  push('fiber', 16.4, 53.5, 1.1, 1, 80);
  push('coconut_ground', 18.2, 59.2, 1.0, 1, 120);
  push('seashell', 6.5, 64.5, 1.1, 1, 150);
  push('driftwood', 2.8, 63.0, 0.95, 2, 180);

  // Crates & barrels near Wreck of the Halcyon & Abandoned Campsite
  push('crate', 17.5, 63.5, 1.0, 1, 300);
  push('barrel', 19.6, 62.2, 1.0, 1, 300);
  push('crate', 6.4, 34.8, 1.0, 1, 300);
  push('barrel', 2.2, 37.5, 1.0, 1, 300);

  // Trees distributed naturally across beach palms & inland jungle/banana trees
  let treesPlaced = 0;
  for (let attempt = 0; attempt < 900 && treesPlaced < treeTargetCount; attempt++) {
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * 82;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (!farFromSpawn(x, z, 7.5) || !outsideLake(x, z, 3.0)) continue;
    // Keep camp clearing, coastal deck, waterfall lookout & shipwreck open
    if (Math.hypot(x - 4, z - 36) < 7.5) continue;
    if (Math.hypot(x - 20.5, z - 49.5) < 9.4) continue;
    if (Math.hypot(x + 21.5, z + 9.0) < 6.8) continue;
    if (Math.hypot(x - 24, z - 76) < 12) continue;
    if (Math.hypot(x + 36, z + 42) < 9) continue;

    const h = groundHeightAt(x, z);
    if (h < 1.15 || h > 13.5) continue;

    // Slight spacing check against other trees
    let crowded = false;
    for (let k = resources.length - 1; k >= Math.max(0, resources.length - 40); k--) {
      const other = resources[k];
      if (Math.hypot(other.x - x, other.z - z) < 3.4) {
        crowded = true;
        break;
      }
    }
    if (crowded) continue;

    if (h < 3.2) {
      push('palm_tree', x, z, 0.85 + rng() * 0.42, 4, 210);
    } else if (rng() < 0.24) {
      push('banana_tree', x, z, 0.88 + rng() * 0.36, 3, 180);
    } else {
      push('jungle_tree', x, z, 0.82 + rng() * 0.48, 5, 220);
    }
    treesPlaced++;
  }

  // Rocks, Iron Ore, Coal, and Clay
  let rocksPlaced = 0;
  for (let attempt = 0; attempt < 550 && rocksPlaced < rockTargetCount; attempt++) {
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * 84;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (!farFromSpawn(x, z, 6.5) || !outsideLake(x, z, 0.8)) continue;
    if (Math.hypot(x - 20.5, z - 49.5) < 6.0) continue;
    if (Math.hypot(x + 21.5, z + 9.0) < 5.5) continue;
    const h = groundHeightAt(x, z);
    if (h < 0.8) continue;

    const distCave = Math.hypot(x + 36, z + 42);
    const distLake = Math.hypot(x - LAKE_CENTER.x, z - LAKE_CENTER.z);

    if (distLake < LAKE_RADIUS + 5.5 && rng() < 0.65) {
      push('clay', x, z, 0.9 + rng() * 0.35, 2, 160);
    } else if ((h > 10.5 || distCave < 18) && rng() < 0.42) {
      push('iron_ore', x, z, 0.88 + rng() * 0.35, 5, 260);
    } else if ((h > 9.5 || distCave < 18) && rng() < 0.36) {
      push('coal', x, z, 0.88 + rng() * 0.35, 4, 240);
    } else {
      push('rock_node', x, z, 0.78 + rng() * 0.65, 4, 200);
    }
    rocksPlaced++;
  }

  // Scattered collectible ground resources across the entire island
  for (let i = 0; i < 95; i++) {
    const a = rng() * Math.PI * 2;
    const r = 8 + Math.sqrt(rng()) * 74;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (!farFromSpawn(x, z, 5) || !outsideLake(x, z, 1.5)) continue;
    const h = groundHeightAt(x, z);
    if (h < 0.65 || h > 16) continue;

    const roll = rng();
    if (h < 2.5) {
      if (roll < 0.25) push('stick', x, z, 0.9 + rng() * 0.25, 1, 90);
      else if (roll < 0.48) push('stone', x, z, 0.9 + rng() * 0.25, 1, 100);
      else if (roll < 0.66) push('coconut_ground', x, z, 0.95 + rng() * 0.2, 1, 120);
      else if (roll < 0.82) push('seashell', x, z, 0.95 + rng() * 0.3, 1, 140);
      else push('driftwood', x, z, 0.85 + rng() * 0.3, 2, 160);
    } else {
      if (roll < 0.2) push('stick', x, z, 0.9 + rng() * 0.25, 1, 90);
      else if (roll < 0.38) push('fiber', x, z, 0.9 + rng() * 0.3, 1, 80);
      else if (roll < 0.56) push('berries', x, z, 0.9 + rng() * 0.3, 1, 120);
      else if (roll < 0.72) push('mushroom', x, z, 0.9 + rng() * 0.3, 1, 110);
      else if (roll < 0.88) push('flint', x, z, 0.9 + rng() * 0.25, 1, 130);
      else push('stone', x, z, 0.9 + rng() * 0.25, 1, 110);
    }
  }

  return resources;
}

import {
  EXPLORED_GRID_SIZE,
  LAKE_CENTER,
  LAKE_RADIUS,
  LAKE_WATER_LEVEL,
  SEA_LEVEL,
  WORLD_RADIUS,
} from './config';
import { LandmarkDef, RegionId } from './types';

// Deterministic PRNG (mulberry32)
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(ix: number, iz: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function valueNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm2D(x: number, z: number, octaves = 4): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amp * (valueNoise2D(x * freq, z * freq) * 2 - 1);
    norm += amp;
    freq *= 2.02;
    amp *= 0.48;
  }
  return value / norm;
}

// Landmark coordinates — carefully spaced around the island with scenic sightlines
export const LANDMARKS: LandmarkDef[] = [
  {
    id: 'beach',
    name: 'Suncrest Beach',
    x: 12,
    z: 62,
    discoverRadius: 24,
    description: 'Warm golden sands lined with drifting debris and coconut palms.',
    icon: 'beach',
  },
  {
    id: 'shipwreck',
    name: 'Wreck of the Halcyon',
    x: 24,
    z: 76,
    discoverRadius: 13,
    description: 'A split cargo hull resting in the shallow turquoise lagoon.',
    icon: 'ship',
  },
  {
    id: 'camp',
    name: 'Abandoned Campsite',
    x: 4,
    z: 36,
    discoverRadius: 16,
    description: 'Tattered canvas and cold ash left by an earlier survivor.',
    icon: 'camp',
  },
  {
    id: 'forest',
    name: 'Emerald Canopy',
    x: 16,
    z: 8,
    discoverRadius: 24,
    description: 'Dense tropical woodland rich in hardwood, berries, and wildlife.',
    icon: 'tree',
  },
  {
    id: 'freshwater',
    name: 'Lagoon Springs',
    x: LAKE_CENTER.x,
    z: LAKE_CENTER.z,
    discoverRadius: 21,
    description: 'Clear freshwater lake fed by a mossy mountain waterfall.',
    icon: 'water',
  },
  {
    id: 'mountain',
    name: 'Obsidian Ridge',
    x: 6,
    z: -36,
    discoverRadius: 22,
    description: 'High rocky slopes concealing iron veins, flint, and coal.',
    icon: 'mountain',
  },
  {
    id: 'cave',
    name: 'Echo Cavern',
    x: -36,
    z: -42,
    discoverRadius: 16,
    description: 'A shaded stone hollow packed with rare ore and shelter from storms.',
    icon: 'cave',
  },
  {
    id: 'cliffs',
    name: 'Eastern Sea Cliffs',
    x: 60,
    z: -6,
    discoverRadius: 20,
    description: 'Wind-carved coastal bluffs overlooking the deep sapphire horizon.',
    icon: 'cliff',
  },
];

export const REGION_NAMES: Record<RegionId, string> = {
  beach: 'Suncrest Beach',
  forest: 'Emerald Canopy',
  mountain: 'Obsidian Ridge',
  freshwater: 'Lagoon Springs',
  cliffs: 'Eastern Sea Cliffs',
  shipwreck: 'Wreck of the Halcyon',
  camp: 'Abandoned Campsite',
  cave: 'Echo Cavern',
};

/**
 * Pure deterministic terrain heightfield.
 * Guarantees:
 * - Natural tropical island silhouette with scalloped bays and eastern cliffs
 * - Gentle golden south beach around spawn (12, 62) with clear sightline inland
 * - Elevated freshwater basin around LAKE_CENTER (-16, -22) below LAKE_WATER_LEVEL
 * - Dramatic rocky volcanic ridge in the north (6, -42)
 * - Smooth underwater slope out into the surrounding reef and deep ocean
 */
export function groundHeightAt(x: number, z: number): number {
  const dist = Math.hypot(x, z);
  const angle = Math.atan2(z, x);

  // Scalloped natural coastline shape
  const coastWarp =
    11 * Math.sin(angle * 3 + 0.6) +
    7 * Math.cos(angle * 5 - 1.1) +
    5 * fbm2D(x * 0.018 + 3.1, z * 0.018 - 1.7, 3);

  const effectiveRadius = 86 + coastWarp;
  const rNorm = dist / effectiveRadius;

  // Base island dome tapering below sea level smoothly
  const islandMask = 1 - smoothstep(0.62, 1.08, rNorm);
  const beachShelf = smoothstep(0.58, 0.96, rNorm) * (1 - smoothstep(0.96, 1.24, rNorm));

  // Primary organic rolling terrain
  const baseNoise = fbm2D(x * 0.022 + 12.4, z * 0.022 - 7.8, 4);
  const detailNoise = fbm2D(x * 0.075 - 4.2, z * 0.075 + 9.3, 3);

  let h = -7.5 + islandMask * 14.5;
  h += islandMask * (baseNoise * 5.2 + detailNoise * 1.1);

  // Soft golden beach shelf near shoreline
  h = lerp(h, 1.15 + detailNoise * 0.35, beachShelf * 0.58);

  // Flatten spawn beach clearing so player starts on clean sunny sand looking inland
  const spawnDist = Math.hypot(x - 12, z - 62);
  const spawnFlat = 1 - smoothstep(6, 22, spawnDist);
  h = lerp(h, 1.65 + (62 - z) * 0.04, spawnFlat * 0.72);

  // Abandoned campsite gentle terrace
  const campDist = Math.hypot(x - 4, z - 36);
  const campFlat = 1 - smoothstep(5, 16, campDist);
  h = lerp(h, 4.4, campFlat * 0.78);

  // Dramatic rocky volcanic mountain peak in north-central region
  const peak1Dist = Math.hypot(x - 6, z + 42);
  const peak1 = Math.pow(1 - smoothstep(0, 38, peak1Dist), 1.65) * 28;
  const ridgeDetail = Math.abs(fbm2D(x * 0.055 + 1.2, z * 0.055 + 2.4, 3)) * 5.0;
  h += peak1 + Math.max(0, peak1 - 6) * 0.12 * ridgeDetail;

  // Secondary western ridge behind cave
  const peak2Dist = Math.hypot(x + 38, z + 38);
  const peak2 = Math.pow(1 - smoothstep(0, 28, peak2Dist), 1.6) * 18;
  h += peak2;

  // Eastern coastal cliffs plateau dropping sharply toward the ocean
  const cliffFactor =
    smoothstep(34, 58, x) *
    (1 - smoothstep(70, 92, x)) *
    (1 - smoothstep(26, 46, Math.abs(z + 4)));
  h += cliffFactor * 9.5;

  // Gentle sandbar near shipwreck in south-east lagoon
  const wreckDist = Math.hypot(x - 24, z - 76);
  const wreckBar = 1 - smoothstep(4, 18, wreckDist);
  h = lerp(h, -0.55, wreckBar * 0.85);

  // Freshwater lake carved basin at LAKE_CENTER
  const lakeDist = Math.hypot(x - LAKE_CENTER.x, z - LAKE_CENTER.z);
  const lakeRim = 1 - smoothstep(LAKE_RADIUS - 1, LAKE_RADIUS + 10, lakeDist);
  const lakeInner = 1 - smoothstep(LAKE_RADIUS * 0.52, LAKE_RADIUS + 1.5, lakeDist);
  h = lerp(h, LAKE_WATER_LEVEL + 0.85, lakeRim * 0.65);
  h = lerp(h, LAKE_WATER_LEVEL - 2.6, lakeInner * 0.96);

  // Gentle river channel flowing from lake southward-west toward the bay
  const riverPathX = LAKE_CENTER.x - Math.sin(smoothstep(-10, 56, z) * Math.PI * 0.8) * 14 - 4;
  if (z > LAKE_CENTER.z + 8 && z < 66) {
    const riverDist = Math.abs(x - riverPathX);
    const riverMask =
      (1 - smoothstep(2.0, 6.2, riverDist)) *
      smoothstep(LAKE_CENTER.z + 8, LAKE_CENTER.z + 16, z) *
      (1 - smoothstep(56, 66, z));
    h -= riverMask * 1.9;
  }

  // Deep ocean floor far from island
  const farOcean = smoothstep(WORLD_RADIUS - 12, WORLD_RADIUS + 34, dist);
  h = lerp(h, -12.0, farOcean);

  return h;
}

export function groundNormalAt(x: number, z: number): { nx: number; ny: number; nz: number } {
  const eps = 0.5;
  const hL = groundHeightAt(x - eps, z);
  const hR = groundHeightAt(x + eps, z);
  const hD = groundHeightAt(x, z - eps);
  const hU = groundHeightAt(x, z + eps);
  const nx = hL - hR;
  const ny = 2 * eps;
  const nz = hD - hU;
  const len = Math.hypot(nx, ny, nz) || 1;
  return { nx: nx / len, ny: ny / len, nz: nz / len };
}

export function isInFreshwaterLake(x: number, z: number): boolean {
  return Math.hypot(x - LAKE_CENTER.x, z - LAKE_CENTER.z) <= LAKE_RADIUS;
}

export function waterHeightAt(x: number, z: number): number {
  if (isInFreshwaterLake(x, z)) {
    return LAKE_WATER_LEVEL;
  }
  return SEA_LEVEL;
}

export function getRegionAt(x: number, z: number): RegionId {
  // Check specific landmark overrides first
  const wreckDist = Math.hypot(x - 24, z - 76);
  if (wreckDist < 16) return 'shipwreck';

  const campDist = Math.hypot(x - 4, z - 36);
  if (campDist < 12) return 'camp';

  const caveDist = Math.hypot(x + 36, z + 42);
  if (caveDist < 12) return 'cave';

  const lakeDist = Math.hypot(x - LAKE_CENTER.x, z - LAKE_CENTER.z);
  if (lakeDist < LAKE_RADIUS + 6) return 'freshwater';

  const h = groundHeightAt(x, z);
  const { ny } = groundNormalAt(x, z);

  if (x > 34 && h > 4.5 && (ny < 0.88 || x > 48)) return 'cliffs';
  if (h > 13.5 || (z < -26 && h > 9.5)) return 'mountain';
  if (h < 2.65) return 'beach';
  return 'forest';
}

export function worldToExploredIndex(x: number, z: number): number {
  const half = WORLD_RADIUS;
  const u = Math.max(0, Math.min(0.9999, (x + half) / (half * 2)));
  const v = Math.max(0, Math.min(0.9999, (z + half) / (half * 2)));
  const gx = Math.floor(u * EXPLORED_GRID_SIZE);
  const gz = Math.floor(v * EXPLORED_GRID_SIZE);
  return gz * EXPLORED_GRID_SIZE + gx;
}

export function markExploredAround(
  grid: number[],
  x: number,
  z: number,
  radiusWorld = 18
): boolean {
  let changed = false;
  const half = WORLD_RADIUS;
  const cellSize = (half * 2) / EXPLORED_GRID_SIZE;
  const rCells = Math.ceil(radiusWorld / cellSize);
  const cx = Math.floor(((x + half) / (half * 2)) * EXPLORED_GRID_SIZE);
  const cz = Math.floor(((z + half) / (half * 2)) * EXPLORED_GRID_SIZE);

  for (let dz = -rCells; dz <= rCells; dz++) {
    for (let dx = -rCells; dx <= rCells; dx++) {
      const gx = cx + dx;
      const gz = cz + dz;
      if (gx < 0 || gx >= EXPLORED_GRID_SIZE || gz < 0 || gz >= EXPLORED_GRID_SIZE) continue;
      if (Math.hypot(dx, dz) * cellSize <= radiusWorld) {
        const idx = gz * EXPLORED_GRID_SIZE + gx;
        if (!grid[idx]) {
          grid[idx] = 1;
          changed = true;
        }
      }
    }
  }
  return changed;
}

export function createEmptyExploredGrid(): number[] {
  return new Array(EXPLORED_GRID_SIZE * EXPLORED_GRID_SIZE).fill(0);
}

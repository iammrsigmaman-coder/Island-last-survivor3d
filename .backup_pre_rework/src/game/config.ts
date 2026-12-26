import { GameSettings, GraphicsPreset } from './types';

export const WORLD_RADIUS = 112; // Playable island + shallow reef radius
export const TERRAIN_SIZE = 260; // Extended ocean bed mesh width
export const OCEAN_SIZE = 720;
export const SEA_LEVEL = 0;
export const LAKE_CENTER = { x: -16, z: -22 };
export const LAKE_RADIUS = 14.5;
export const LAKE_WATER_LEVEL = 5.4;

// Spawn facing the island interior (shipwreck ahead-right, palms, mountain peak)
export const SPAWN_POINT = { x: 12, z: 62, yaw: Math.PI };

export const DAY_DURATION_SECONDS = 300; // 5 minutes per full day/night cycle
export const BASE_INVENTORY_SLOTS = 24;
export const BACKPACK_BONUS_SLOTS = 8;
export const EXPLORED_GRID_SIZE = 32;

export const PLAYER_CONFIG = {
  walkSpeed: 6.2,
  sprintSpeed: 10.2,
  crouchSpeed: 3.1,
  swimSpeed: 4.5,
  jumpVelocity: 8.6,
  gravity: 22.0,
  radius: 0.55,
  height: 1.78,
  interactRange: 3.9,
  maxClimbSlope: 0.78, // y normal dot up
};

export interface PresetConfig {
  shadowMapSize: number;
  shadowsEnabled: boolean;
  treeCount: number;
  grassCount: number;
  rockCount: number;
  wildlifeLimit: number;
  rainCount: number;
  fogDensityScale: number;
  terrainSegments: number;
  pixelRatioCap: number;
  waterSegments: number;
}

export const GRAPHICS_PRESETS: Record<GraphicsPreset, PresetConfig> = {
  low: {
    shadowMapSize: 512,
    shadowsEnabled: false,
    treeCount: 70,
    grassCount: 160,
    rockCount: 42,
    wildlifeLimit: 18,
    rainCount: 220,
    fogDensityScale: 1.15,
    terrainSegments: 72,
    pixelRatioCap: 1.0,
    waterSegments: 48,
  },
  medium: {
    shadowMapSize: 1024,
    shadowsEnabled: true,
    treeCount: 110,
    grassCount: 320,
    rockCount: 64,
    wildlifeLimit: 28,
    rainCount: 450,
    fogDensityScale: 1.0,
    terrainSegments: 96,
    pixelRatioCap: 1.5,
    waterSegments: 64,
  },
  high: {
    shadowMapSize: 1024,
    shadowsEnabled: true,
    treeCount: 150,
    grassCount: 520,
    rockCount: 84,
    wildlifeLimit: 36,
    rainCount: 700,
    fogDensityScale: 0.92,
    terrainSegments: 112,
    pixelRatioCap: 2.0,
    waterSegments: 80,
  },
  ultra: {
    shadowMapSize: 2048,
    shadowsEnabled: true,
    treeCount: 185,
    grassCount: 720,
    rockCount: 104,
    wildlifeLimit: 44,
    rainCount: 950,
    fogDensityScale: 0.85,
    terrainSegments: 128,
    pixelRatioCap: 2.0,
    waterSegments: 96,
  },
};

export const DEFAULT_SETTINGS: GameSettings = {
  graphicsPreset: 'high',
  masterVolume: 0.7,
  sfxVolume: 0.85,
  ambientVolume: 0.55,
  mouseSensitivity: 1.0,
  invertY: false,
  showCompass: true,
  showControlsHint: true,
};

export const SAVE_VERSION = 2;
export const SAVE_DB_NAME = 'island_last_survivor_db';
export const SAVE_STORE_NAME = 'saves';
export const LOCAL_STORAGE_FALLBACK_KEY = 'island_last_survivor_saves_v2';
export const LOCAL_ACHIEVEMENTS_KEY = 'island_last_survivor_achievements_v2';

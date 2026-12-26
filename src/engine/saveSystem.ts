import {
  LOCAL_ACHIEVEMENTS_KEY,
  LOCAL_STORAGE_FALLBACK_KEY,
  SAVE_DB_NAME,
  SAVE_STORE_NAME,
} from '../game/config';
import { getRegionAt } from '../game/terrainMath';
import { validateSaveData } from '../game/survivalRules';
import { RegionId, SaveData } from '../game/types';

export interface SaveSlotSummary {
  key: string;
  slotName: string;
  dayCount: number;
  savedAt: number;
  region: RegionId;
}

function openDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    try {
      const req = indexedDB.open(SAVE_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(SAVE_STORE_NAME)) {
          db.createObjectStore(SAVE_STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function readLocalMap(): Record<string, SaveData> {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_FALLBACK_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return typeof parsed === 'object' && parsed ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalMap(map: Record<string, SaveData>): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_FALLBACK_KEY, JSON.stringify(map));
  } catch {
    // quota full or disabled
  }
}

export async function saveGameToSlot(key: string, data: SaveData): Promise<boolean> {
  const payload: SaveData = { ...data, savedAt: Date.now() };
  // Always mirror in localStorage fallback for fast synchronous detection
  const map = readLocalMap();
  map[key] = payload;
  writeLocalMap(map);

  const db = await openDb();
  if (!db) return true;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(SAVE_STORE_NAME, 'readwrite');
      tx.objectStore(SAVE_STORE_NAME).put(payload, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(true);
    } catch {
      resolve(true);
    }
  });
}

export async function loadGameFromSlot(key: string): Promise<SaveData | null> {
  const db = await openDb();
  if (db) {
    const fromDb = await new Promise<SaveData | null>((resolve) => {
      try {
        const tx = db.transaction(SAVE_STORE_NAME, 'readonly');
        const req = tx.objectStore(SAVE_STORE_NAME).get(key);
        req.onsuccess = () => resolve(validateSaveData(req.result));
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    if (fromDb) return fromDb;
  }

  const map = readLocalMap();
  return validateSaveData(map[key]);
}

export function listSaveSlotsSync(): SaveSlotSummary[] {
  const map = readLocalMap();
  return Object.entries(map)
    .map(([key, raw]) => {
      const data = validateSaveData(raw);
      if (!data) return null;
      return {
        key,
        slotName: data.slotName,
        dayCount: data.dayCount,
        savedAt: data.savedAt,
        region: getRegionAt(data.player.x, data.player.z),
      };
    })
    .filter((x): x is SaveSlotSummary => x !== null)
    .sort((a, b) => b.savedAt - a.savedAt);
}

export async function deleteSaveSlot(key: string): Promise<void> {
  const map = readLocalMap();
  delete map[key];
  writeLocalMap(map);

  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction(SAVE_STORE_NAME, 'readwrite');
    tx.objectStore(SAVE_STORE_NAME).delete(key);
  } catch {
    // ignore
  }
}

export function loadPersistentAchievements(): string[] {
  try {
    const raw = localStorage.getItem(LOCAL_ACHIEVEMENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function savePersistentAchievements(ids: string[]): void {
  try {
    localStorage.setItem(LOCAL_ACHIEVEMENTS_KEY, JSON.stringify(Array.from(new Set(ids))));
  } catch {
    // ignore
  }
}

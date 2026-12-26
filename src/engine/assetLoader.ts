import * as THREE from 'three';
import { GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import {
  retargetClipsWorldSpace,
  sanitizeRigBoneNames,
  SURVIVAL_CLIP_SELECTION,
} from './animationRetarget';

export interface AssetManifestEntry {
  id: string;
  label: string;
  url: string;
  source: string;
  license: string;
  targetHeight: number;
  rotateY?: number;
  category: 'human' | 'animal' | 'prop' | 'anim';
  format?: 'glb' | 'fbx';
  notes?: string;
}

/**
 * Verified cohesive CC0-1.0 / MIT local 3D asset manifest.
 * Every model shares Quaternius's stylized low-poly PBR art direction (or Three.js MIT realistic-stylized birds).
 * Gobkit chibi/googly-eye assets were visually inspected and REJECTED for style inconsistency.
 * Every file is bundled under /public/models/ (zero runtime CDN dependency).
 */
export const ASSET_MANIFEST: Record<string, AssetManifestEntry> = {
  // --- Human Player Protagonist ---
  player_adventurer: {
    id: 'player_adventurer',
    label: 'Survivor (Quaternius Adventurer)',
    url: '/models/candidates/Adventurer.glb',
    source: 'Quaternius — Ultimate Modular Men Pack',
    license: 'CC0-1.0',
    targetHeight: 1.78,
    category: 'human',
    notes: '10,198 tris, 49 bones with articulated fingers, separate Backpack mesh, sculpted hair/eyes/brows/boots.',
  },

  // --- Shared Humanoid Animation Library ---
  ual_standard: {
    id: 'ual_standard',
    label: 'Quaternius Universal Animation Library',
    url: '/models/anims/UAL_Standard.gltf',
    source: 'Quaternius via J-Ponzo/gltf-universal-animation-library',
    license: 'CC0-1.0',
    targetHeight: 1.78,
    category: 'anim',
    notes: '46 humanoid clips retargeted via world-space quaternion deltas onto Adventurer skeleton.',
  },

  // --- Cohesive Stylized Wildlife (Quaternius CC0-1.0 + Three.js MIT) ---
  stag: {
    id: 'stag',
    label: 'Stag (Quaternius)',
    url: '/models/candidates/Stag.glb',
    source: 'Quaternius — Ultimate Animated Animal Pack',
    license: 'CC0-1.0',
    targetHeight: 1.55,
    category: 'animal',
    notes: '3,667 tris, 38 bones, antlers, 13 native skeletal animations.',
  },
  deer_doe: {
    id: 'deer_doe',
    label: 'Deer (Quaternius)',
    url: '/models/candidates/Deer.glb',
    source: 'Quaternius — Ultimate Animated Animal Pack',
    license: 'CC0-1.0',
    targetHeight: 1.32,
    category: 'animal',
    notes: '2,096 tris, 46 bones, hooves & eye materials, 13 native skeletal animations.',
  },
  fox: {
    id: 'fox',
    label: 'Island Fox (Quaternius)',
    url: '/models/candidates/Fox.glb',
    source: 'Quaternius — Ultimate Animated Animal Pack',
    license: 'CC0-1.0',
    targetHeight: 0.65,
    category: 'animal',
    notes: '1,848 tris, 51 bones, 12 native skeletal animations.',
  },
  wolf: {
    id: 'wolf',
    label: 'Wild Wolf (Quaternius)',
    url: '/models/candidates/Wolf.glb',
    source: 'Quaternius — Ultimate Animated Animal Pack',
    license: 'CC0-1.0',
    targetHeight: 0.92,
    category: 'animal',
    notes: '1,962 tris, 51 bones, 12 native skeletal animations.',
  },
  bull: {
    id: 'bull',
    label: 'Wild Bull (Quaternius)',
    url: '/models/candidates/Bull.glb',
    source: 'Quaternius — Ultimate Animated Animal Pack',
    license: 'CC0-1.0',
    targetHeight: 1.38,
    category: 'animal',
    notes: '2,418 tris, 42 bones, 12 native skeletal animations.',
  },
  snake: {
    id: 'snake',
    label: 'Jungle Snake (Quaternius)',
    url: '/models/candidates/Snake.glb',
    source: 'Quaternius — Easy Enemy Pack',
    license: 'CC0-1.0',
    targetHeight: 0.65,
    category: 'animal',
    notes: 'Coiled/slithering jungle reptile with native skeletal animations.',
  },
  frog: {
    id: 'frog',
    label: 'Lagoon Frog (Quaternius)',
    url: '/models/candidates/Frog.glb',
    source: 'Quaternius — Easy Enemy Pack',
    license: 'CC0-1.0',
    targetHeight: 0.36,
    category: 'animal',
  },
  stork_three: {
    id: 'stork_three',
    label: 'Coastal Stork (Three.js)',
    url: '/models/candidates/Stork.glb',
    source: 'Three.js examples',
    license: 'MIT',
    targetHeight: 0.78,
    category: 'animal',
  },
  parrot_three: {
    id: 'parrot_three',
    label: 'Tropical Parrot (Three.js)',
    url: '/models/candidates/Parrot.glb',
    source: 'Three.js examples',
    license: 'MIT',
    targetHeight: 0.56,
    category: 'animal',
  },
  flamingo_three: {
    id: 'flamingo_three',
    label: 'Flamingo (Three.js)',
    url: '/models/candidates/Flamingo.glb',
    source: 'Three.js examples',
    license: 'MIT',
    targetHeight: 0.85,
    category: 'animal',
  },
  fish1: {
    id: 'fish1',
    label: 'Tropical Fish (Quaternius)',
    url: '/models/candidates/Fish1.glb',
    source: 'Quaternius — Animated Fish Pack',
    license: 'CC0-1.0',
    targetHeight: 0.42,
    category: 'animal',
  },
  fish2: {
    id: 'fish2',
    label: 'Reef Fish (Quaternius)',
    url: '/models/candidates/Fish2.glb',
    source: 'Quaternius — Animated Fish Pack',
    license: 'CC0-1.0',
    targetHeight: 0.46,
    category: 'animal',
  },
  fish3: {
    id: 'fish3',
    label: 'Ocean Fish (Quaternius)',
    url: '/models/candidates/Fish3.glb',
    source: 'Quaternius — Animated Fish Pack',
    license: 'CC0-1.0',
    targetHeight: 0.62,
    category: 'animal',
  },

  // --- Survival Tool Props ---
  prop_axe: {
    id: 'prop_axe',
    label: 'Survival Axe',
    url: '/models/candidates/Axe.glb',
    source: 'Quaternius — Survival Pack',
    license: 'CC0-1.0',
    targetHeight: 0.72,
    category: 'prop',
  },
  prop_knife: {
    id: 'prop_knife',
    label: 'Survival Knife',
    url: '/models/candidates/Knife.glb',
    source: 'Quaternius — Survival Pack',
    license: 'CC0-1.0',
    targetHeight: 0.34,
    category: 'prop',
  },
  prop_torch: {
    id: 'prop_torch',
    label: 'Wooden Torch',
    url: '/models/candidates/WoodenTorch_Fire.glb',
    source: 'Quaternius — Survival Pack',
    license: 'CC0-1.0',
    targetHeight: 0.65,
    category: 'prop',
  },
  prop_rod: {
    id: 'prop_rod',
    label: 'Fishing Rod',
    url: '/models/candidates/FishingRod_Lvl1.glb',
    source: 'Quaternius — Cute Fish Pack',
    license: 'CC0-1.0',
    targetHeight: 1.65,
    category: 'prop',
  },
};

export interface LoadedAssetStats {
  verts: number;
  tris: number;
  bones: number;
  materials: number;
  clipNames: string[];
  rawHeight: number;
}

export interface CachedAsset {
  entry: AssetManifestEntry;
  scene: THREE.Object3D;
  animations: THREE.AnimationClip[];
  stats: LoadedAssetStats;
  normScale: number;
  groundOffsetY: number;
}

function measureModel(root: THREE.Object3D): {
  box: THREE.Box3;
  verts: number;
  tris: number;
  bones: number;
  materials: number;
} {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  let verts = 0;
  let tris = 0;
  let bones = 0;
  const matSet = new Set<THREE.Material>();

  root.traverse((obj) => {
    if (obj instanceof THREE.SkinnedMesh && obj.skeleton) {
      bones = Math.max(bones, obj.skeleton.bones.length);
    }
    if (obj instanceof THREE.Mesh) {
      const pos = obj.geometry.attributes.position;
      if (pos) verts += pos.count;
      if (obj.geometry.index) tris += Math.round(obj.geometry.index.count / 3);
      else if (pos) tris += Math.round(pos.count / 3);
      if (Array.isArray(obj.material)) obj.material.forEach((m) => matSet.add(m));
      else if (obj.material) matSet.add(obj.material);
    }
  });

  return { box, verts, tris, bones, materials: matSet.size };
}

function normalizeMaterials(root: THREE.Object3D, castShadow: boolean): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = castShadow;
      obj.receiveShadow = true;
      obj.frustumCulled = false; // SkinnedMeshes with tiny bind AABBs vanish otherwise
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m instanceof THREE.MeshStandardMaterial || m instanceof THREE.MeshPhongMaterial) {
          if (m instanceof THREE.MeshStandardMaterial) {
            m.envMapIntensity = 0.62;
            if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
            if (/skin|hair|eyebrow|shirt|body|leg|main|hoov|coat|fur|material/i.test(m.name)) {
              m.roughness = Math.max(m.roughness, 0.74);
              m.metalness = Math.min(m.metalness, 0.05);
            }
          }
          m.needsUpdate = true;
        }
      }
    }
  });
}

class AssetLibrary {
  private gltfLoader = new GLTFLoader();
  private cache = new Map<string, CachedAsset>();
  private inflight = new Map<string, Promise<CachedAsset>>();
  private retargetedPlayerClips: THREE.AnimationClip[] | null = null;

  public async load(id: string): Promise<CachedAsset> {
    const existing = this.cache.get(id);
    if (existing) return existing;

    const pending = this.inflight.get(id);
    if (pending) return pending;

    const entry = ASSET_MANIFEST[id];
    if (!entry) throw new Error(`Unknown asset id: ${id}`);

    const finalize = (sceneObj: THREE.Object3D, animations: THREE.AnimationClip[]): CachedAsset => {
      const m = measureModel(sceneObj);
      const size = m.box.getSize(new THREE.Vector3());
      const rawHeight = Math.max(0.001, size.y);
      const normScale = entry.targetHeight / rawHeight;
      const groundOffsetY = -m.box.min.y * normScale;

      const cached: CachedAsset = {
        entry,
        scene: sceneObj,
        animations,
        normScale,
        groundOffsetY,
        stats: {
          verts: m.verts,
          tris: m.tris,
          bones: m.bones,
          materials: m.materials,
          clipNames: animations.map((a) => a.name),
          rawHeight,
        },
      };
      this.cache.set(id, cached);
      this.inflight.delete(id);
      return cached;
    };

    const promise = new Promise<CachedAsset>((resolve, reject) => {
      this.gltfLoader.load(
        entry.url,
        (gltf: GLTF) => resolve(finalize(gltf.scene, gltf.animations || [])),
        undefined,
        (err) => {
          this.inflight.delete(id);
          reject(err);
        }
      );
    });

    this.inflight.set(id, promise);
    return promise;
  }

  /**
   * Instantiates a skeleton-safe clone wrapped in a bottom-center normalized Group.
   * Sanitizes bone names on human rigs so retargeted UAL clips bind reliably.
   */
  public instantiate(cached: CachedAsset, castShadow = true): {
    wrapper: THREE.Group;
    model: THREE.Object3D;
    clips: THREE.AnimationClip[];
  } {
    const clone = cached.stats.bones > 0 ? SkeletonUtils.clone(cached.scene) : cached.scene.clone(true);
    if (cached.entry.category === 'human') {
      sanitizeRigBoneNames(clone);
    }
    normalizeMaterials(clone, castShadow);

    const wrapper = new THREE.Group();
    wrapper.name = `asset_${cached.entry.id}`;
    clone.scale.setScalar(cached.normScale);
    clone.position.y = cached.groundOffsetY;
    if (cached.entry.rotateY) clone.rotation.y = cached.entry.rotateY;
    wrapper.add(clone);

    return { wrapper, model: clone, clips: cached.animations };
  }

  /**
   * Loads & retargets the curated survival clips from Quaternius Universal Animation Library
   * onto our Adventurer.glb skeleton. Cached so it runs once per session.
   */
  public async getRetargetedPlayerClips(playerAsset: CachedAsset): Promise<THREE.AnimationClip[]> {
    if (this.retargetedPlayerClips) return this.retargetedPlayerClips;
    const ual = await this.load('ual_standard');
    const srcClone = SkeletonUtils.clone(ual.scene);
    const tgtClone = SkeletonUtils.clone(playerAsset.scene);
    this.retargetedPlayerClips = retargetClipsWorldSpace(
      srcClone,
      ual.animations,
      tgtClone,
      undefined,
      { clipNames: SURVIVAL_CLIP_SELECTION, sampleRate: 24, keepRootXZ: false }
    );
    return this.retargetedPlayerClips;
  }

  /** Finds a clip case-insensitively by candidate keywords. */
  public findClip(clips: THREE.AnimationClip[], candidates: string[]): THREE.AnimationClip | null {
    for (const key of candidates) {
      const low = key.toLowerCase();
      const exact = clips.find((c) => c.name.toLowerCase() === low);
      if (exact) return exact;
    }
    for (const key of candidates) {
      const low = key.toLowerCase();
      const partial = clips.find((c) => c.name.toLowerCase().includes(low));
      if (partial) return partial;
    }
    return null;
  }
}

export const assetLibrary = new AssetLibrary();

import * as THREE from 'three';
import { LAKE_CENTER, LAKE_RADIUS, SEA_LEVEL } from '../game/config';
import { createRng, groundHeightAt } from '../game/terrainMath';
import { AnimalSpecies } from '../game/types';
import { assetLibrary } from './assetLoader';

export type AiState = 'idle' | 'wander' | 'graze' | 'flee' | 'chase' | 'fly' | 'swim' | 'dead';

export interface WildlifeActor {
  id: string;
  species: AnimalSpecies;
  displayName: string;
  assetId: string;
  group: THREE.Group;
  mixer: THREE.AnimationMixer;
  actions: {
    idle?: THREE.AnimationAction;
    walk?: THREE.AnimationAction;
    run?: THREE.AnimationAction;
    eat?: THREE.AnimationAction;
    attack?: THREE.AnimationAction;
    death?: THREE.AnimationAction;
    fly?: THREE.AnimationAction;
    swim?: THREE.AnimationAction;
  };
  activeAction?: THREE.AnimationAction;
  state: AiState;
  x: number;
  y: number;
  z: number;
  yaw: number;
  targetX: number;
  targetZ: number;
  homeX: number;
  homeZ: number;
  speed: number;
  timer: number;
  attackCooldown: number;
  hp: number;
  maxHp: number;
  phase: number;
  defensive: boolean;
  alive: boolean;
  deathTimer: number;
  respawnTimer: number;
  orbitRadius: number;
  flyHeight: number;
  swimDepth: number;
}

interface SpeciesBlueprint {
  species: AnimalSpecies;
  displayName: string;
  assetId: string;
  count: number;
  habitat: 'forest' | 'meadow_near' | 'lake_shore' | 'highlands' | 'air_coast' | 'air_forest' | 'ocean';
  speed: number;
  maxHp: number;
  defensive: boolean;
  damage: number;
  scale?: number;
}

const SPECIES_BLUEPRINTS: SpeciesBlueprint[] = [
  { species: 'deer', displayName: 'Island Deer', assetId: 'deer_doe', count: 3, habitat: 'meadow_near', speed: 4.5, maxHp: 40, defensive: false, damage: 0 },
  { species: 'stag', displayName: 'Forest Stag', assetId: 'stag', count: 3, habitat: 'forest', speed: 4.8, maxHp: 55, defensive: false, damage: 0 },
  { species: 'fox', displayName: 'Island Fox', assetId: 'fox', count: 3, habitat: 'meadow_near', speed: 4.6, maxHp: 28, defensive: false, damage: 0 },
  { species: 'bull', displayName: 'Wild Bull', assetId: 'bull', count: 2, habitat: 'forest', speed: 3.9, maxHp: 70, defensive: true, damage: 10 },
  { species: 'wolf', displayName: 'Island Wolf', assetId: 'wolf', count: 2, habitat: 'highlands', speed: 5.0, maxHp: 48, defensive: true, damage: 9 },
  { species: 'frog', displayName: 'Lagoon Frog', assetId: 'frog', count: 3, habitat: 'lake_shore', speed: 2.1, maxHp: 14, defensive: false, damage: 0 },
  { species: 'snake', displayName: 'Jungle Snake', assetId: 'snake', count: 2, habitat: 'forest', speed: 2.3, maxHp: 20, defensive: true, damage: 6 },
  { species: 'stork', displayName: 'Coastal Stork', assetId: 'stork_three', count: 4, habitat: 'air_coast', speed: 6.5, maxHp: 16, defensive: false, damage: 0 },
  { species: 'flamingo', displayName: 'Flamingo', assetId: 'flamingo_three', count: 3, habitat: 'air_coast', speed: 6.0, maxHp: 16, defensive: false, damage: 0 },
  { species: 'parrot', displayName: 'Tropical Parrot', assetId: 'parrot_three', count: 4, habitat: 'air_forest', speed: 7.2, maxHp: 12, defensive: false, damage: 0 },
  { species: 'tropical_fish', displayName: 'Tropical Fish', assetId: 'fish1', count: 4, habitat: 'ocean', speed: 2.4, maxHp: 10, defensive: false, damage: 0 },
  { species: 'reef_fish', displayName: 'Reef Fish', assetId: 'fish2', count: 4, habitat: 'ocean', speed: 2.2, maxHp: 10, defensive: false, damage: 0 },
  { species: 'ocean_fish', displayName: 'Ocean Fish', assetId: 'fish3', count: 3, habitat: 'ocean', speed: 2.6, maxHp: 12, defensive: false, damage: 0 },
];

/**
 * Cohesive GLB wildlife system — zero primitive geometry animals.
 * Every actor uses a visually inspected, licensed CC0-1.0 (Quaternius) or MIT (Three.js)
 * rigged/morph-animated GLB model driven by THREE.AnimationMixer.
 */
export class WildlifeSystem {
  public actors: WildlifeActor[] = [];
  public group = new THREE.Group();
  public readyPromise: Promise<void>;
  private ready = false;
  private disposed = false;
  private playerDamageCb: (amount: number, source: string) => void;
  private damageBySpecies = new Map<string, number>();

  constructor(limit: number, castShadow: boolean, onPlayerDamage: (amount: number, source: string) => void) {
    this.playerDamageCb = onPlayerDamage;
    this.group.name = 'wildlife';
    for (const bp of SPECIES_BLUEPRINTS) {
      this.damageBySpecies.set(bp.species, bp.damage);
    }
    this.readyPromise = this.spawnAllAsync(limit, castShadow);
  }

  public isReady(): boolean {
    return this.ready;
  }

  private async spawnAllAsync(limit: number, castShadow: boolean): Promise<void> {
    const rng = createRng(90421);

    // Preload unique GLB assets in parallel (all local under /public/models/)
    const uniqueAssetIds = Array.from(new Set(SPECIES_BLUEPRINTS.map((b) => b.assetId)));
    const loadedMap = new Map<string, Awaited<ReturnType<typeof assetLibrary.load>>>();
    await Promise.all(
      uniqueAssetIds.map(async (id) => {
        try {
          const cached = await assetLibrary.load(id);
          loadedMap.set(id, cached);
        } catch (err) {
          console.warn(`Wildlife GLB failed to load (${id}):`, err);
        }
      })
    );

    if (this.disposed) return;

    let idx = 0;
    for (const bp of SPECIES_BLUEPRINTS) {
      const cached = loadedMap.get(bp.assetId);
      if (!cached) continue;

      for (let i = 0; i < bp.count && idx < limit; i++) {
        let x = 0;
        let z = 0;
        let y = 0;

        if (bp.habitat === 'meadow_near') {
          // Place one actor near spawn inland edge so life is immediately visible during exploration
          if (i === 0 && bp.species === 'deer') {
            x = 18;
            z = 44;
          } else if (i === 0 && bp.species === 'fox') {
            x = 5;
            z = 42;
          } else {
            for (let k = 0; k < 16; k++) {
              const a = rng() * Math.PI * 2;
              const r = 20 + rng() * 34;
              x = Math.cos(a) * r;
              z = Math.sin(a) * r;
              const h = groundHeightAt(x, z);
              const lakeDist = Math.hypot(x - LAKE_CENTER.x, z - LAKE_CENTER.z);
              if (h > 2.6 && h < 11.5 && lakeDist > LAKE_RADIUS + 4) break;
            }
          }
          y = groundHeightAt(x, z);
        } else if (bp.habitat === 'forest') {
          for (let k = 0; k < 16; k++) {
            const a = rng() * Math.PI * 2;
            const r = 18 + rng() * 40;
            x = Math.cos(a) * r;
            z = Math.sin(a) * r;
            const h = groundHeightAt(x, z);
            const lakeDist = Math.hypot(x - LAKE_CENTER.x, z - LAKE_CENTER.z);
            if (h > 3.2 && h < 13 && lakeDist > LAKE_RADIUS + 4.5) break;
          }
          y = groundHeightAt(x, z);
        } else if (bp.habitat === 'highlands') {
          for (let k = 0; k < 18; k++) {
            const a = rng() * Math.PI * 2;
            const r = 12 + rng() * 30;
            x = Math.cos(a) * r;
            z = Math.sin(a) * r;
            const h = groundHeightAt(x, z);
            const lakeDist = Math.hypot(x - LAKE_CENTER.x, z - LAKE_CENTER.z);
            if (h > 5.0 && h < 16 && lakeDist > LAKE_RADIUS + 4) break;
          }
          y = groundHeightAt(x, z);
        } else if (bp.habitat === 'lake_shore') {
          const a = (i / Math.max(1, bp.count)) * Math.PI * 2 + rng() * 0.6;
          x = LAKE_CENTER.x + Math.cos(a) * (LAKE_RADIUS + 1.8);
          z = LAKE_CENTER.z + Math.sin(a) * (LAKE_RADIUS + 1.8);
          y = groundHeightAt(x, z);
        } else if (bp.habitat === 'air_coast') {
          const a = rng() * Math.PI * 2;
          const r = 34 + rng() * 38;
          x = Math.cos(a) * r;
          z = Math.sin(a) * r;
          y = 14 + rng() * 11;
        } else if (bp.habitat === 'air_forest') {
          const a = rng() * Math.PI * 2;
          const r = 12 + rng() * 32;
          x = Math.cos(a) * r;
          z = Math.sin(a) * r;
          y = 11 + rng() * 8;
        } else {
          const a = rng() * Math.PI * 2;
          const r = 80 + rng() * 24;
          x = Math.cos(a) * r;
          z = Math.sin(a) * r;
          y = SEA_LEVEL - 0.65 - rng() * 1.1;
        }

        const inst = assetLibrary.instantiate(cached, castShadow);
        if (bp.scale) inst.wrapper.scale.setScalar(bp.scale);
        inst.wrapper.position.set(x, y, z);
        const yaw = rng() * Math.PI * 2;
        inst.wrapper.rotation.y = yaw;
        this.group.add(inst.wrapper);

        const mixer = new THREE.AnimationMixer(inst.model);
        const clips = inst.clips;
        const makeAction = (keywords: string[]) => {
          const clip = assetLibrary.findClip(clips, keywords);
          return clip ? mixer.clipAction(clip) : undefined;
        };

        const actions: WildlifeActor['actions'] = {
          idle: makeAction(['idle_2', 'idle', 'snake_idle', 'frog_idle']),
          walk: makeAction(['walk', 'snake_walk', 'frog_jump']),
          run: makeAction(['gallop', 'run', 'frog_jump', 'snake_walk']),
          eat: makeAction(['eating', 'idle_headlow', 'idle_2_headlow']),
          attack: makeAction(['attack_headbutt', 'attack', 'snake_attack', 'frog_attack']),
          death: makeAction(['death', 'frog_death']),
          fly: makeAction(['fly', 'parrot_a_', 'storkfly', 'flamingo_fly']),
          swim: makeAction(['swim']),
        };

        const isAir = bp.habitat === 'air_coast' || bp.habitat === 'air_forest';
        const isOcean = bp.habitat === 'ocean';
        const initialState: AiState = isAir ? 'fly' : isOcean ? 'swim' : 'idle';

        const actor: WildlifeActor = {
          id: `${bp.species}_${idx}`,
          species: bp.species,
          displayName: bp.displayName,
          assetId: bp.assetId,
          group: inst.wrapper,
          mixer,
          actions,
          state: initialState,
          x,
          y,
          z,
          yaw,
          targetX: x + (rng() - 0.5) * 12,
          targetZ: z + (rng() - 0.5) * 12,
          homeX: x,
          homeZ: z,
          speed: bp.speed,
          timer: 1.5 + rng() * 3.5,
          attackCooldown: 0,
          hp: bp.maxHp,
          maxHp: bp.maxHp,
          phase: rng() * Math.PI * 2,
          defensive: bp.defensive,
          alive: true,
          deathTimer: 0,
          respawnTimer: 0,
          orbitRadius: isAir ? 20 + rng() * 20 : 6.5 + rng() * 5,
          flyHeight: y,
          swimDepth: 0.55 + rng() * 0.9,
        };

        const startAct = isAir
          ? actions.fly || actions.idle
          : isOcean
          ? actions.swim || actions.idle
          : actions.idle || actions.walk;
        if (startAct) {
          startAct.reset().play();
          startAct.time = rng() * Math.max(0.1, startAct.getClip().duration);
          actor.activeAction = startAct;
        }

        this.actors.push(actor);
        idx++;
      }
    }

    this.ready = true;
  }

  private switchAnim(a: WildlifeActor, next: THREE.AnimationAction | undefined, fade = 0.2, loop = true, timeScale = 1.0): void {
    if (!next) return;
    next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    next.clampWhenFinished = !loop;
    next.timeScale = timeScale;
    if (a.activeAction === next) return;
    next.reset().setEffectiveWeight(1).play();
    if (a.activeAction) a.activeAction.crossFadeTo(next, fade, false);
    else next.fadeIn(fade);
    a.activeAction = next;
  }

  public update(dt: number, elapsed: number, playerX: number, playerZ: number, isNight: boolean): void {
    for (const a of this.actors) {
      if (!a.alive) {
        if (a.deathTimer > 0) {
          a.deathTimer -= dt;
          a.mixer.update(dt);
          if (a.deathTimer <= 0) {
            a.group.visible = false;
          }
          continue;
        }
        a.respawnTimer -= dt;
        if (a.respawnTimer <= 0) {
          a.alive = true;
          a.hp = a.maxHp;
          a.x = a.homeX;
          a.z = a.homeZ;
          a.y = groundHeightAt(a.x, a.z);
          a.group.position.set(a.x, a.y, a.z);
          a.group.visible = true;
          a.state = 'idle';
          a.timer = 2.5;
          this.switchAnim(a, a.actions.idle, 0.15, true, 1.0);
        }
        continue;
      }

      if (a.state === 'fly') {
        const ang = elapsed * (a.species === 'parrot' ? 0.36 : 0.22) + a.phase;
        const nx = a.homeX + Math.cos(ang) * a.orbitRadius;
        const nz = a.homeZ + Math.sin(ang) * a.orbitRadius;
        a.yaw = Math.atan2(nx - a.x, nz - a.z);
        a.x = nx;
        a.z = nz;
        a.y = a.flyHeight + Math.sin(elapsed * 0.85 + a.phase) * 2.2;
        a.group.position.set(a.x, a.y, a.z);
        a.group.rotation.y = a.yaw;
        // Slight bank inward while turning
        a.group.rotation.z = -0.18;
        a.mixer.update(dt);
        continue;
      }

      if (a.state === 'swim') {
        const ang = elapsed * 0.32 + a.phase;
        const nx = a.homeX + Math.cos(ang) * a.orbitRadius;
        const nz = a.homeZ + Math.sin(ang) * a.orbitRadius;
        a.yaw = Math.atan2(nx - a.x, nz - a.z);
        a.x = nx;
        a.z = nz;
        a.y = SEA_LEVEL - a.swimDepth + Math.sin(elapsed * 1.8 + a.phase) * 0.12;
        a.group.position.set(a.x, a.y, a.z);
        a.group.rotation.y = a.yaw;
        a.mixer.update(dt);
        continue;
      }

      // Ground wildlife AI
      const distP = Math.hypot(playerX - a.x, playerZ - a.z);
      a.timer -= dt;
      if (a.attackCooldown > 0) a.attackCooldown -= dt;

      const aggroRange = a.species === 'wolf' ? 10.5 : a.species === 'bull' ? 8.0 : 5.2;

      if (a.defensive && distP < aggroRange && (!isNight || a.species === 'wolf')) {
        a.state = 'chase';
        a.targetX = playerX;
        a.targetZ = playerZ;
        if (distP < 2.2 && a.attackCooldown <= 0) {
          const dmg = this.damageBySpecies.get(a.species) ?? 8;
          this.playerDamageCb(dmg, a.displayName);
          this.switchAnim(a, a.actions.attack || a.actions.run, 0.1, false, 1.1);
          a.attackCooldown = 1.9;
        }
      } else if (!a.defensive && distP < 6.8) {
        a.state = 'flee';
        const dirX = a.x - playerX;
        const dirZ = a.z - playerZ;
        const len = Math.hypot(dirX, dirZ) || 1;
        a.targetX = a.x + (dirX / len) * 16;
        a.targetZ = a.z + (dirZ / len) * 16;
        a.timer = 2.4;
      } else if (a.timer <= 0) {
        const roll = Math.random();
        if (isNight) {
          a.state = roll < 0.72 ? 'idle' : 'wander';
        } else if (roll < 0.28) {
          a.state = 'idle';
        } else if (roll < 0.5 && a.actions.eat) {
          a.state = 'graze';
        } else {
          a.state = 'wander';
        }
        a.timer = 2.6 + Math.random() * 4.4;
        if (a.state === 'wander') {
          const ang = Math.random() * Math.PI * 2;
          const r = 4 + Math.random() * 14;
          a.targetX = a.homeX + Math.cos(ang) * r;
          a.targetZ = a.homeZ + Math.sin(ang) * r;
        }
      }

      if (a.state === 'wander' || a.state === 'flee' || a.state === 'chase') {
        const dx = a.targetX - a.x;
        const dz = a.targetZ - a.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.65) {
          const sp = a.state === 'flee' ? a.speed * 1.55 : a.state === 'chase' ? a.speed * 1.2 : a.speed * 0.52;
          const nx = a.x + (dx / d) * sp * dt;
          const nz = a.z + (dz / d) * sp * dt;
          const nh = groundHeightAt(nx, nz);
          const lakeDist = Math.hypot(nx - LAKE_CENTER.x, nz - LAKE_CENTER.z);
          if (nh > 0.25 && lakeDist > LAKE_RADIUS + 1.0) {
            a.x = nx;
            a.z = nz;
            const targetYaw = Math.atan2(dx, dz);
            let diff = targetYaw - a.yaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            a.yaw += diff * Math.min(1, dt * 8.5);
          } else {
            a.timer = 0;
          }
        } else if (a.state === 'wander') {
          a.state = 'idle';
          a.timer = 2.0 + Math.random() * 2.5;
        }
      }

      // Drive real skeletal clips (zero fake whole-body bobbing!)
      if (a.attackCooldown <= 1.2) {
        if (a.state === 'flee' || a.state === 'chase') {
          this.switchAnim(a, a.actions.run || a.actions.walk, 0.14, true, 1.15);
        } else if (a.state === 'wander') {
          this.switchAnim(a, a.actions.walk || a.actions.idle, 0.2, true, 1.0);
        } else if (a.state === 'graze') {
          this.switchAnim(a, a.actions.eat || a.actions.idle, 0.28, true, 1.0);
        } else {
          this.switchAnim(a, a.actions.idle, 0.24, true, 1.0);
        }
      }

      a.y = groundHeightAt(a.x, a.z);
      a.group.position.set(a.x, a.y, a.z);
      a.group.rotation.y = a.yaw;
      a.mixer.update(dt);
    }
  }

  public findNearestInteractable(px: number, pz: number, range = 3.8): WildlifeActor | null {
    let best: WildlifeActor | null = null;
    let bestDist = range;
    for (const a of this.actors) {
      if (!a.alive || a.state === 'fly' || a.state === 'swim') continue;
      const d = Math.hypot(a.x - px, a.z - pz);
      if (d < bestDist) {
        bestDist = d;
        best = a;
      }
    }
    return best;
  }

  public hitAnimal(id: string, damage: number): { defeated: boolean; species: AnimalSpecies; displayName: string } | null {
    const a = this.actors.find((x) => x.id === id && x.alive);
    if (!a) return null;
    a.hp -= damage;
    if (a.hp <= 0) {
      a.alive = false;
      a.state = 'dead';
      a.respawnTimer = 65;
      if (a.actions.death) {
        a.deathTimer = 1.8;
        this.switchAnim(a, a.actions.death, 0.12, false, 1.0);
      } else {
        a.deathTimer = 0;
        a.group.visible = false;
      }
      return { defeated: true, species: a.species, displayName: a.displayName };
    }
    a.state = a.defensive ? 'chase' : 'flee';
    a.timer = 3.2;
    return { defeated: false, species: a.species, displayName: a.displayName };
  }

  public dispose(): void {
    this.disposed = true;
    for (const a of this.actors) {
      a.mixer.stopAllAction();
    }
    this.actors = [];
    this.group.clear();
  }
}

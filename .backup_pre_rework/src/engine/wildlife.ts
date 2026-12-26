import * as THREE from 'three';
import { LAKE_CENTER, LAKE_RADIUS, SEA_LEVEL } from '../game/config';
import { createRng, groundHeightAt } from '../game/terrainMath';
import { AnimalSpecies } from '../game/types';

export type AiState = 'idle' | 'wander' | 'graze' | 'flee' | 'chase' | 'fly' | 'swim';

export interface WildlifeActor {
  id: string;
  species: AnimalSpecies;
  group: THREE.Group;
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
  hp: number;
  maxHp: number;
  wingL?: THREE.Mesh;
  wingR?: THREE.Mesh;
  phase: number;
  defensive: boolean;
  alive: boolean;
  respawnTimer: number;
}

const ANIMAL_COLORS: Record<AnimalSpecies, string> = {
  boar: '#5c4033',
  deer: '#a67649',
  rabbit: '#cfc6b8',
  chicken: '#d9d0bd',
  lizard: '#5b8a42',
  tropical_bird: '#e05a3e',
  crab: '#d95338',
  hermit_crab: '#b8774d',
  seagull: '#f2f0eb',
  tropical_fish: '#f0a630',
  reef_fish: '#38b5c9',
  ocean_fish: '#2e6da4',
};

function buildAnimalGroup(species: AnimalSpecies): { group: THREE.Group; wingL?: THREE.Mesh; wingR?: THREE.Mesh } {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: ANIMAL_COLORS[species], roughness: 0.78, flatShading: true });
  const dark = new THREE.MeshStandardMaterial({ color: '#2b241f', roughness: 0.85, flatShading: true });
  let wingL: THREE.Mesh | undefined;
  let wingR: THREE.Mesh | undefined;

  if (species === 'boar') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.56, 1.1), mat);
    body.position.y = 0.52;
    body.castShadow = true;
    g.add(body);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.48), mat);
    head.position.set(0, 0.58, 0.66);
    g.add(head);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.18), new THREE.MeshStandardMaterial({ color: '#b57b70', roughness: 0.8 }));
    snout.position.set(0, 0.5, 0.96);
    g.add(snout);
    for (const sx of [-0.15, 0.15]) {
      const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.2, 4), new THREE.MeshStandardMaterial({ color: '#f0ead8' }));
      tusk.position.set(sx, 0.46, 0.94);
      tusk.rotation.x = Math.PI / 2.6;
      g.add(tusk);
    }
    for (const sx of [-0.22, 0.22]) {
      for (const sz of [-0.36, 0.34]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.32, 0.14), dark);
        leg.position.set(sx, 0.16, sz);
        g.add(leg);
      }
    }
  } else if (species === 'deer') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.52, 1.25), mat);
    body.position.y = 0.92;
    body.castShadow = true;
    g.add(body);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.62, 0.26), mat);
    neck.position.set(0, 1.32, 0.56);
    neck.rotation.x = 0.3;
    g.add(neck);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.44), mat);
    head.position.set(0, 1.56, 0.78);
    g.add(head);
    for (const sx of [-0.12, 0.12]) {
      const antler = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.45, 4), dark);
      antler.position.set(sx, 1.82, 0.66);
      antler.rotation.z = sx * -2.2;
      g.add(antler);
    }
    for (const sx of [-0.18, 0.18]) {
      for (const sz of [-0.46, 0.46]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.72, 0.1), dark);
        leg.position.set(sx, 0.36, sz);
        g.add(leg);
      }
    }
  } else if (species === 'rabbit') {
    const body = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), mat);
    body.position.y = 0.22;
    body.scale.set(0.95, 0.85, 1.25);
    g.add(body);
    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), mat);
    head.position.set(0, 0.36, 0.24);
    g.add(head);
    for (const sx of [-0.07, 0.07]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.28, 0.06), mat);
      ear.position.set(sx, 0.56, 0.18);
      g.add(ear);
    }
  } else if (species === 'chicken') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.38), mat);
    body.position.y = 0.28;
    g.add(body);
    const comb = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.14), new THREE.MeshStandardMaterial({ color: '#c9382b' }));
    comb.position.set(0, 0.48, 0.14);
    g.add(comb);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 4), new THREE.MeshStandardMaterial({ color: '#e6a82e' }));
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.38, 0.26);
    g.add(beak);
  } else if (species === 'lizard') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.72), mat);
    body.position.y = 0.14;
    g.add(body);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.65, 4), mat);
    tail.rotation.x = -Math.PI / 2;
    tail.position.set(0, 0.12, -0.68);
    g.add(tail);
  } else if (species === 'crab' || species === 'hermit_crab') {
    const shell = new THREE.Mesh(
      species === 'hermit_crab' ? new THREE.ConeGeometry(0.2, 0.34, 6) : new THREE.BoxGeometry(0.34, 0.14, 0.26),
      mat
    );
    shell.position.y = 0.12;
    g.add(shell);
    for (const sx of [-0.22, 0.22]) {
      const claw = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.16), mat);
      claw.position.set(sx, 0.11, 0.16);
      g.add(claw);
    }
  } else if (species === 'seagull' || species === 'tropical_bird') {
    const sc = species === 'seagull' ? 1.0 : 0.62;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.22 * sc, 0.18 * sc, 0.5 * sc), mat);
    g.add(body);
    const wingMat = species === 'seagull' ? new THREE.MeshStandardMaterial({ color: '#d8dce0', roughness: 0.8 }) : mat;
    wingL = new THREE.Mesh(new THREE.BoxGeometry(0.58 * sc, 0.04, 0.24 * sc), wingMat);
    wingL.position.set(-0.34 * sc, 0.04, 0);
    wingR = new THREE.Mesh(new THREE.BoxGeometry(0.58 * sc, 0.04, 0.24 * sc), wingMat);
    wingR.position.set(0.34 * sc, 0.04, 0);
    g.add(wingL, wingR);
  } else {
    // Fish (tropical, reef, ocean)
    const sc = species === 'ocean_fish' ? 1.55 : species === 'reef_fish' ? 0.9 : 1.0;
    const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.22 * sc, 0), mat);
    body.scale.set(0.5, 0.85, 1.65);
    g.add(body);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.18 * sc, 0.28 * sc, 3), mat);
    tail.rotation.x = Math.PI / 2;
    tail.position.z = -0.38 * sc;
    g.add(tail);
  }

  return { group: g, wingL, wingR };
}

export class WildlifeSystem {
  public actors: WildlifeActor[] = [];
  public group = new THREE.Group();
  private playerDamageCb: (amount: number, source: string) => void;

  constructor(limit: number, onPlayerDamage: (amount: number, source: string) => void) {
    this.playerDamageCb = onPlayerDamage;
    this.group.name = 'wildlife';
    this.spawnAll(limit);
  }

  private spawnAll(limit: number): void {
    const rng = createRng(90421);
    const plan: Array<{ species: AnimalSpecies; count: number; habitat: 'beach' | 'forest' | 'air' | 'ocean' | 'lake' }> = [
      { species: 'boar', count: 3, habitat: 'forest' },
      { species: 'deer', count: 4, habitat: 'forest' },
      { species: 'rabbit', count: 4, habitat: 'forest' },
      { species: 'chicken', count: 4, habitat: 'forest' },
      { species: 'lizard', count: 3, habitat: 'forest' },
      { species: 'crab', count: 4, habitat: 'beach' },
      { species: 'hermit_crab', count: 3, habitat: 'beach' },
      { species: 'seagull', count: 5, habitat: 'air' },
      { species: 'tropical_bird', count: 3, habitat: 'air' },
      { species: 'tropical_fish', count: 4, habitat: 'ocean' },
      { species: 'reef_fish', count: 4, habitat: 'ocean' },
      { species: 'ocean_fish', count: 3, habitat: 'ocean' },
    ];

    let idx = 0;
    for (const entry of plan) {
      for (let i = 0; i < entry.count && idx < limit; i++) {
        let x = 0;
        let z = 0;
        let y = 0;
        if (entry.habitat === 'beach') {
          const a = rng() * Math.PI * 2;
          const r = 64 + rng() * 14;
          x = Math.cos(a) * r;
          z = Math.sin(a) * r;
          for (let k = 0; k < 8; k++) {
            const h = groundHeightAt(x, z);
            if (h > 0.3 && h < 2.3) break;
            const aa = rng() * Math.PI * 2;
            x = Math.cos(aa) * (62 + rng() * 16);
            z = Math.sin(aa) * (62 + rng() * 16);
          }
          y = groundHeightAt(x, z);
        } else if (entry.habitat === 'forest') {
          for (let k = 0; k < 16; k++) {
            const a = rng() * Math.PI * 2;
            const r = 16 + rng() * 44;
            x = Math.cos(a) * r;
            z = Math.sin(a) * r;
            const h = groundHeightAt(x, z);
            const lakeDist = Math.hypot(x - LAKE_CENTER.x, z - LAKE_CENTER.z);
            if (h > 2.8 && h < 14 && lakeDist > LAKE_RADIUS + 4) break;
          }
          y = groundHeightAt(x, z);
        } else if (entry.habitat === 'air') {
          const a = rng() * Math.PI * 2;
          const r = 22 + rng() * 56;
          x = Math.cos(a) * r;
          z = Math.sin(a) * r;
          y = 14 + rng() * 12;
        } else {
          // Ocean / shallow reef around beach
          const a = rng() * Math.PI * 2;
          const r = 82 + rng() * 24;
          x = Math.cos(a) * r;
          z = Math.sin(a) * r;
          y = SEA_LEVEL - 0.65 - rng() * 1.1;
        }

        const { group, wingL, wingR } = buildAnimalGroup(entry.species);
        group.position.set(x, y, z);
        this.group.add(group);

        const maxHp = entry.species === 'boar' ? 50 : entry.species === 'deer' ? 40 : 18;
        this.actors.push({
          id: `${entry.species}_${idx}`,
          species: entry.species,
          group,
          state: entry.habitat === 'air' ? 'fly' : entry.habitat === 'ocean' ? 'swim' : 'wander',
          x,
          y,
          z,
          yaw: rng() * Math.PI * 2,
          targetX: x + (rng() - 0.5) * 14,
          targetZ: z + (rng() - 0.5) * 14,
          homeX: x,
          homeZ: z,
          speed:
            entry.species === 'seagull' || entry.species === 'tropical_bird'
              ? 6.5
              : entry.species === 'deer'
              ? 4.4
              : entry.species === 'boar'
              ? 3.8
              : entry.species === 'crab' || entry.species === 'hermit_crab'
              ? 1.8
              : 2.8,
          timer: 1.5 + rng() * 4,
          hp: maxHp,
          maxHp,
          wingL,
          wingR,
          phase: rng() * Math.PI * 2,
          defensive: entry.species === 'boar',
          alive: true,
          respawnTimer: 0,
        });
        idx++;
      }
    }
  }

  public update(dt: number, elapsed: number, playerX: number, playerZ: number, isNight: boolean): void {
    for (const a of this.actors) {
      if (!a.alive) {
        a.respawnTimer -= dt;
        if (a.respawnTimer <= 0) {
          a.alive = true;
          a.hp = a.maxHp;
          a.x = a.homeX;
          a.z = a.homeZ;
          a.group.visible = true;
        }
        continue;
      }

      if (a.state === 'fly') {
        const orbitR = 24 + (a.phase * 4) % 18;
        const ang = elapsed * (a.species === 'seagull' ? 0.24 : 0.34) + a.phase;
        const nx = a.homeX + Math.cos(ang) * orbitR;
        const nz = a.homeZ + Math.sin(ang) * orbitR;
        a.yaw = Math.atan2(nx - a.x, nz - a.z);
        a.x = nx;
        a.z = nz;
        a.y = 14 + Math.sin(elapsed * 0.9 + a.phase) * 2.5 + (a.species === 'seagull' ? 3 : 0);
        a.group.position.set(a.x, a.y, a.z);
        a.group.rotation.y = a.yaw;
        if (a.wingL && a.wingR) {
          const flap = Math.sin(elapsed * 8.5 + a.phase) * 0.55;
          a.wingL.rotation.z = flap;
          a.wingR.rotation.z = -flap;
        }
        continue;
      }

      if (a.state === 'swim') {
        const ang = elapsed * 0.35 + a.phase;
        const nx = a.homeX + Math.cos(ang) * 7.5;
        const nz = a.homeZ + Math.sin(ang) * 7.5;
        a.yaw = Math.atan2(nx - a.x, nz - a.z);
        a.x = nx;
        a.z = nz;
        a.y = SEA_LEVEL - 0.55 + Math.sin(elapsed * 2 + a.phase) * 0.14;
        a.group.position.set(a.x, a.y, a.z);
        a.group.rotation.y = a.yaw + Math.sin(elapsed * 7 + a.phase) * 0.1;
        continue;
      }

      // Land & beach AI
      const distP = Math.hypot(playerX - a.x, playerZ - a.z);
      a.timer -= dt;

      if (a.defensive && distP < 7.5 && !isNight) {
        a.state = 'chase';
        a.targetX = playerX;
        a.targetZ = playerZ;
        if (distP < 1.9 && a.timer <= 0) {
          this.playerDamageCb(8, 'Wild Boar');
          a.timer = 1.6;
        }
      } else if (!a.defensive && distP < 6.5) {
        a.state = 'flee';
        const dirX = a.x - playerX;
        const dirZ = a.z - playerZ;
        const len = Math.hypot(dirX, dirZ) || 1;
        a.targetX = a.x + (dirX / len) * 14;
        a.targetZ = a.z + (dirZ / len) * 14;
        a.timer = 2.0;
      } else if (a.timer <= 0) {
        a.state = Math.random() < (isNight ? 0.65 : 0.32) ? 'idle' : 'wander';
        a.timer = 2.2 + Math.random() * 4.0;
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
        if (d > 0.6) {
          const sp = a.state === 'flee' ? a.speed * 1.6 : a.state === 'chase' ? a.speed * 1.25 : a.speed * 0.62;
          const nx = a.x + (dx / d) * sp * dt;
          const nz = a.z + (dz / d) * sp * dt;
          const nh = groundHeightAt(nx, nz);
          if (nh > 0.25 && Math.hypot(nx - LAKE_CENTER.x, nz - LAKE_CENTER.z) > LAKE_RADIUS + 1.2) {
            a.x = nx;
            a.z = nz;
            a.yaw = Math.atan2(dx, dz);
          } else {
            a.timer = 0;
          }
        }
      }

      const groundY = groundHeightAt(a.x, a.z);
      const bob = a.state === 'flee' || a.state === 'wander' ? Math.abs(Math.sin(elapsed * 8 + a.phase)) * (a.species === 'rabbit' ? 0.25 : 0.06) : 0;
      a.y = groundY + bob;
      a.group.position.set(a.x, a.y, a.z);
      a.group.rotation.y = a.yaw;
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

  public hitAnimal(id: string, damage: number): { defeated: boolean; species: AnimalSpecies } | null {
    const a = this.actors.find((x) => x.id === id && x.alive);
    if (!a) return null;
    a.hp -= damage;
    if (a.hp <= 0) {
      a.alive = false;
      a.respawnTimer = 60;
      a.group.visible = false;
      return { defeated: true, species: a.species };
    }
    a.state = 'flee';
    a.timer = 3.0;
    return { defeated: false, species: a.species };
  }

  public dispose(): void {
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  }
}

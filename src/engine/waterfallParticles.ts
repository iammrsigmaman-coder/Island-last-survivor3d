import * as THREE from 'three';
import { ProceduralTextureSet } from './proceduralTextures';

export interface WaterfallParticleSystem {
  group: THREE.Group;
  update: (dt: number, time: number, daylight: number, stormFactor: number) => void;
  dispose: () => void;
}

interface MistParticle {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  age: number;
  maxAge: number;
  baseX: number;
  baseY: number;
  baseZ: number;
  vx: number;
  vy: number;
  vz: number;
  baseScale: number;
}

/**
 * High-detail particle system placed under Lagoon Springs waterfall:
 * 1. Billowing translucent mist plumes rolling outward and upward from the plunge pool.
 * 2. Ballistic water spray droplets bouncing off the pool surface with sun shimmer.
 */
export function createWaterfallParticles(
  originX: number,
  waterY: number,
  originZ: number,
  textures: ProceduralTextureSet
): WaterfallParticleSystem {
  const group = new THREE.Group();
  group.name = 'waterfall_particles';

  // Deterministic pseudo-random helper
  let seed = 90210;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // 1. Billowing Mist Plumes (individual SpriteMaterials allow smooth per-particle fade in/out)
  const mistCount = 22;
  const mist: MistParticle[] = [];
  for (let i = 0; i < mistCount; i++) {
    const mat = new THREE.SpriteMaterial({
      map: textures.softPuff,
      color: '#e8f6fb',
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.renderOrder = 6;
    const p: MistParticle = {
      sprite,
      mat,
      age: rand() * 3.8,
      maxAge: 2.8 + rand() * 2.1,
      baseX: originX + (rand() - 0.5) * 3.4,
      baseY: waterY + 0.15 + rand() * 0.6,
      baseZ: originZ + (rand() - 0.5) * 2.4,
      vx: (rand() - 0.5) * 0.85 + 0.18,
      vy: 0.95 + rand() * 1.15,
      vz: 0.55 + rand() * 1.1,
      baseScale: 2.4 + rand() * 2.4,
    };
    sprite.position.set(p.baseX, p.baseY, p.baseZ);
    group.add(sprite);
    mist.push(p);
  }

  // 2. Ballistic Water Spray Droplets (260 soft shimmering droplets)
  const dropCount = 260;
  const dropPos = new Float32Array(dropCount * 3);
  const dropVel = new Float32Array(dropCount * 3);
  const dropAge = new Float32Array(dropCount);
  const dropLife = new Float32Array(dropCount);

  const resetDrop = (i: number, prewarm = false) => {
    dropPos[i * 3] = originX + (rand() - 0.5) * 3.2;
    dropPos[i * 3 + 1] = waterY + 0.12 + rand() * 0.7;
    dropPos[i * 3 + 2] = originZ + (rand() - 0.5) * 1.8;

    const ang = rand() * Math.PI * 2;
    const spd = 1.4 + rand() * 3.8;
    dropVel[i * 3] = Math.cos(ang) * spd * 0.9;
    dropVel[i * 3 + 1] = 2.8 + rand() * 4.4;
    dropVel[i * 3 + 2] = Math.sin(ang) * spd * 0.8 + 1.25;

    dropLife[i] = 0.75 + rand() * 1.1;
    dropAge[i] = prewarm ? rand() * dropLife[i] : 0;
  };
  for (let i = 0; i < dropCount; i++) resetDrop(i, true);

  const dropGeo = new THREE.BufferGeometry();
  dropGeo.setAttribute('position', new THREE.BufferAttribute(dropPos, 3));
  const dropMat = new THREE.PointsMaterial({
    map: textures.dropletSprite,
    color: '#eff9ff',
    size: 0.36,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const drops = new THREE.Points(dropGeo, dropMat);
  drops.renderOrder = 7;
  drops.frustumCulled = false;
  group.add(drops);

  // 3. Churning Base Splash Halo (soft glowing spray sheet directly at waterfall impact)
  const splashMat = new THREE.SpriteMaterial({
    map: textures.softPuff,
    color: '#f2fbff',
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });
  const splashCore = new THREE.Sprite(splashMat);
  splashCore.position.set(originX, waterY + 0.55, originZ - 0.3);
  splashCore.scale.set(5.4, 2.2, 1);
  splashCore.renderOrder = 5;
  group.add(splashCore);

  return {
    group,
    update: (dt, time, daylight, stormFactor) => {
      const tint = 0.45 + daylight * 0.55;
      const mistBoost = 1 + stormFactor * 0.32;

      for (const m of mist) {
        m.age += dt;
        if (m.age >= m.maxAge) {
          m.age = 0;
        }
        const t = m.age / m.maxAge;
        const fade = Math.sin(t * Math.PI);
        m.sprite.position.set(
          m.baseX + m.vx * m.age + Math.sin(time * 0.9 + m.baseX) * 0.35 * t,
          m.baseY + m.vy * m.age,
          m.baseZ + m.vz * m.age
        );
        const s = m.baseScale * (0.75 + t * 1.45);
        m.sprite.scale.set(s * 1.3, s * 0.95, 1);
        m.mat.opacity = fade * 0.28 * mistBoost;
        m.mat.color.setRGB(0.9 * tint, 0.96 * tint, 1.0 * tint);
      }

      const posAttr = dropGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < dropCount; i++) {
        dropAge[i] += dt;
        if (dropAge[i] >= dropLife[i]) {
          resetDrop(i, false);
          continue;
        }
        const ix = i * 3;
        dropVel[ix + 1] -= 9.8 * dt;
        dropPos[ix] += dropVel[ix] * dt;
        dropPos[ix + 1] += dropVel[ix + 1] * dt;
        dropPos[ix + 2] += dropVel[ix + 2] * dt;

        // Gentle splash bounce when droplet hits the pool surface
        if (dropPos[ix + 1] < waterY + 0.08 && dropVel[ix + 1] < 0) {
          dropPos[ix + 1] = waterY + 0.08;
          dropVel[ix + 1] = -dropVel[ix + 1] * 0.32;
          dropVel[ix] *= 0.65;
          dropVel[ix + 2] *= 0.65;
        }
      }
      posAttr.needsUpdate = true;
      dropMat.opacity = (0.62 + daylight * 0.28) * mistBoost;

      const pulse = 1 + Math.sin(time * 6.5) * 0.08;
      splashCore.scale.set(5.4 * pulse, 2.1 + Math.cos(time * 5.2) * 0.22, 1);
      splashMat.opacity = (0.42 + daylight * 0.16) * mistBoost;
    },
    dispose: () => {
      for (const m of mist) m.mat.dispose();
      dropGeo.dispose();
      dropMat.dispose();
      splashMat.dispose();
    },
  };
}

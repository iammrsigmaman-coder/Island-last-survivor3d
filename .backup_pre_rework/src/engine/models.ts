import * as THREE from 'three';
import { BuildingKind, ResourceState } from '../game/types';
import { ProceduralTextureSet } from './proceduralTextures';

export interface ModelMaterials {
  bark: THREE.MeshStandardMaterial;
  palmBark: THREE.MeshStandardMaterial;
  palmLeaf: THREE.MeshStandardMaterial;
  jungleLeaf: THREE.MeshStandardMaterial;
  jungleLeafDark: THREE.MeshStandardMaterial;
  bananaLeaf: THREE.MeshStandardMaterial;
  rock: THREE.MeshStandardMaterial;
  rockDark: THREE.MeshStandardMaterial;
  ironOre: THREE.MeshStandardMaterial;
  coal: THREE.MeshStandardMaterial;
  clay: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  woodLight: THREE.MeshStandardMaterial;
  thatch: THREE.MeshStandardMaterial;
  canvas: THREE.MeshStandardMaterial;
  rope: THREE.MeshStandardMaterial;
  berry: THREE.MeshStandardMaterial;
  mushroomCap: THREE.MeshStandardMaterial;
  mushroomStem: THREE.MeshStandardMaterial;
  coconut: THREE.MeshStandardMaterial;
  shell: THREE.MeshStandardMaterial;
  skin: THREE.MeshStandardMaterial;
  hair: THREE.MeshStandardMaterial;
  shirt: THREE.MeshStandardMaterial;
  pants: THREE.MeshStandardMaterial;
  boots: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  flame: THREE.MeshBasicMaterial;
  ember: THREE.MeshStandardMaterial;
  water: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createModelMaterials(textures: ProceduralTextureSet): ModelMaterials {
  const mats = {
    bark: new THREE.MeshStandardMaterial({ color: '#6b4c35', roughness: 0.92, metalness: 0.02, flatShading: true }),
    palmBark: new THREE.MeshStandardMaterial({ color: '#8f7250', roughness: 0.88, metalness: 0.02, flatShading: true }),
    palmLeaf: new THREE.MeshStandardMaterial({ color: '#4d9640', roughness: 0.72, metalness: 0.02, side: THREE.DoubleSide, flatShading: true }),
    jungleLeaf: new THREE.MeshStandardMaterial({ color: '#397d36', roughness: 0.78, metalness: 0.02, flatShading: true }),
    jungleLeafDark: new THREE.MeshStandardMaterial({ color: '#265c29', roughness: 0.82, metalness: 0.02, flatShading: true }),
    bananaLeaf: new THREE.MeshStandardMaterial({ color: '#65ad40', roughness: 0.65, metalness: 0.04, side: THREE.DoubleSide, flatShading: true }),
    rock: new THREE.MeshStandardMaterial({ color: '#7d8485', roughness: 0.9, metalness: 0.04, flatShading: true }),
    rockDark: new THREE.MeshStandardMaterial({ color: '#4d5457', roughness: 0.86, metalness: 0.08, flatShading: true }),
    ironOre: new THREE.MeshStandardMaterial({ color: '#9aaab5', roughness: 0.34, metalness: 0.78, flatShading: true }),
    coal: new THREE.MeshStandardMaterial({ color: '#232629', roughness: 0.75, metalness: 0.15, flatShading: true }),
    clay: new THREE.MeshStandardMaterial({ color: '#b8724e', roughness: 0.9, metalness: 0.02, flatShading: true }),
    wood: new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: textures.woodAlbedo,
      bumpMap: textures.woodBump,
      bumpScale: 0.06,
      roughness: 0.82,
      metalness: 0.03,
      flatShading: true,
    }),
    woodLight: new THREE.MeshStandardMaterial({ color: '#a87d4b', roughness: 0.8, metalness: 0.02, flatShading: true }),
    thatch: new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: textures.thatchAlbedo,
      roughness: 0.92,
      metalness: 0.0,
      side: THREE.DoubleSide,
      flatShading: true,
    }),
    canvas: new THREE.MeshStandardMaterial({ color: '#dfd1b2', roughness: 0.92, side: THREE.DoubleSide, flatShading: true }),
    rope: new THREE.MeshStandardMaterial({ color: '#bfa169', roughness: 0.95, flatShading: true }),
    berry: new THREE.MeshStandardMaterial({ color: '#cc2f47', roughness: 0.38, metalness: 0.05, flatShading: true }),
    mushroomCap: new THREE.MeshStandardMaterial({ color: '#cc7a47', roughness: 0.52, flatShading: true }),
    mushroomStem: new THREE.MeshStandardMaterial({ color: '#e8dec8', roughness: 0.75, flatShading: true }),
    coconut: new THREE.MeshStandardMaterial({ color: '#6b4728', roughness: 0.86, flatShading: true }),
    shell: new THREE.MeshStandardMaterial({ color: '#f0dfcb', roughness: 0.42, metalness: 0.06, flatShading: true }),
    skin: new THREE.MeshStandardMaterial({ color: '#d6a078', roughness: 0.72, flatShading: true }),
    hair: new THREE.MeshStandardMaterial({ color: '#3b2b22', roughness: 0.88, flatShading: true }),
    shirt: new THREE.MeshStandardMaterial({ color: '#327873', roughness: 0.84, flatShading: true }),
    pants: new THREE.MeshStandardMaterial({ color: '#5c4b37', roughness: 0.9, flatShading: true }),
    boots: new THREE.MeshStandardMaterial({ color: '#3d2a1c', roughness: 0.65, metalness: 0.08, flatShading: true }),
    metal: new THREE.MeshStandardMaterial({ color: '#c4cfd6', roughness: 0.28, metalness: 0.85, flatShading: true }),
    flame: new THREE.MeshBasicMaterial({ color: '#ff9d2e' }),
    ember: new THREE.MeshStandardMaterial({ color: '#ff5b1f', emissive: '#ff4f14', emissiveIntensity: 1.6, roughness: 0.6 }),
    water: new THREE.MeshStandardMaterial({ color: '#35b4c4', roughness: 0.15, metalness: 0.08, transparent: true, opacity: 0.82 }),
    contactShadow: new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    }),
  };
  return {
    ...mats,
    dispose: () => {
      Object.values(mats).forEach((m) => m.dispose());
    },
  };
}

// Helper: curved coconut palm tree (6 trunk segments + coconuts + 7 arched drooping fronds)
export function buildPalmTree(mats: ModelMaterials, seed: number, castShadow = true): THREE.Group {
  const g = new THREE.Group();
  const leanX = Math.sin(seed * 2.1) * 0.16;
  const leanZ = Math.cos(seed * 3.7) * 0.16;
  const segments = 6;
  let cx = 0;
  let cy = 0;
  let cz = 0;
  const segH = 1.15 + (seed % 0.45);

  for (let i = 0; i < segments; i++) {
    const rBot = 0.34 * (1 - i * 0.11);
    const rTop = 0.34 * (1 - (i + 1) * 0.11);
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, segH + 0.08, 7), mats.palmBark);
    const bend = (i / segments) * 1.45;
    seg.position.set(cx + leanX * bend * 0.5, cy + segH * 0.5, cz + leanZ * bend * 0.5);
    seg.rotation.z = -leanX * (0.28 + i * 0.1);
    seg.rotation.x = leanZ * (0.28 + i * 0.1);
    seg.castShadow = castShadow;
    seg.receiveShadow = true;
    g.add(seg);

    cx += leanX * (0.24 + i * 0.11);
    cz += leanZ * (0.24 + i * 0.11);
    cy += segH * 0.96;
  }

  const crown = new THREE.Group();
  crown.position.set(cx, cy, cz);
  crown.name = 'crown';

  // Coconuts tucked under the fronds
  for (let c = 0; c < 3; c++) {
    const a = (c / 3) * Math.PI * 2 + seed;
    const nut = new THREE.Mesh(new THREE.DodecahedronGeometry(0.19, 0), mats.coconut);
    nut.position.set(Math.cos(a) * 0.28, -0.22, Math.sin(a) * 0.28);
    crown.add(nut);
  }

  // 7 lush curved palm fronds (wide arched blade + drooping tapered tip)
  const frondGeo = new THREE.BoxGeometry(0.92, 0.08, 2.45);
  frondGeo.translate(0, 0, 1.2);
  const tipGeo = new THREE.ConeGeometry(0.56, 1.95, 4);
  tipGeo.rotateX(Math.PI / 2);
  tipGeo.scale(1.0, 0.16, 1.0);
  tipGeo.translate(0, 0, 0.92);

  const frondCount = 8;
  for (let f = 0; f < frondCount; f++) {
    const a = (f / frondCount) * Math.PI * 2 + seed * 0.7;
    const holder = new THREE.Group();
    holder.rotation.y = a;
    holder.rotation.x = -0.42 + (f % 2) * 0.2;

    const leafMat = f % 2 === 0 ? mats.palmLeaf : mats.jungleLeaf;
    const base = new THREE.Mesh(frondGeo, leafMat);
    base.castShadow = castShadow;
    holder.add(base);

    const tip = new THREE.Mesh(tipGeo, leafMat);
    tip.position.set(0, 0.02, 2.25);
    tip.rotation.x = 0.68;
    tip.castShadow = castShadow;
    holder.add(tip);

    crown.add(holder);
  }

  g.add(crown);
  return g;
}

export function buildBananaTree(mats: ModelMaterials, seed: number, castShadow = true): THREE.Group {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 2.6, 7), mats.palmBark);
  stem.position.y = 1.3;
  stem.castShadow = castShadow;
  stem.receiveShadow = true;
  g.add(stem);

  const crown = new THREE.Group();
  crown.position.y = 2.55;
  crown.name = 'crown';

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + seed;
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.05, 2.2), mats.bananaLeaf);
    leaf.position.set(Math.sin(a) * 1.0, 0.12 - (i % 2) * 0.12, Math.cos(a) * 1.0);
    leaf.rotation.y = a;
    leaf.rotation.x = 0.42 + (i % 2) * 0.2;
    leaf.castShadow = castShadow;
    crown.add(leaf);
  }
  g.add(crown);
  return g;
}

export function buildJungleTree(mats: ModelMaterials, seed: number, castShadow = true): THREE.Group {
  const g = new THREE.Group();
  const h = 4.6 + (seed % 1.8);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.54, h, 7), mats.bark);
  trunk.position.y = h * 0.5;
  trunk.castShadow = castShadow;
  trunk.receiveShadow = true;
  g.add(trunk);

  // Buttress roots
  for (let r = 0; r < 3; r++) {
    const a = (r / 3) * Math.PI * 2 + seed;
    const root = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.3, 0.9), mats.bark);
    root.position.set(Math.cos(a) * 0.52, 0.45, Math.sin(a) * 0.52);
    root.rotation.y = -a + Math.PI / 2;
    root.rotation.x = 0.35;
    g.add(root);
  }

  const crown = new THREE.Group();
  crown.position.y = h - 0.1;
  crown.name = 'crown';

  const puffOffsets = [
    { x: 0, y: 0.75, z: 0, r: 2.15, mat: mats.jungleLeaf },
    { x: 1.25, y: 0.0, z: 0.65, r: 1.55, mat: mats.jungleLeafDark },
    { x: -1.15, y: 0.15, z: 0.7, r: 1.45, mat: mats.jungleLeaf },
    { x: -0.25, y: 0.05, z: -1.25, r: 1.6, mat: mats.jungleLeafDark },
  ];
  for (const p of puffOffsets) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(p.r, 0), p.mat);
    m.position.set(p.x, p.y, p.z);
    m.scale.set(1.12, 0.74, 1.05);
    m.rotation.set(seed * 0.4, seed, 0.1);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    crown.add(m);
  }
  g.add(crown);
  return g;
}

export function buildResourceMesh(res: ResourceState, mats: ModelMaterials, castShadow: boolean): THREE.Group {
  const g = new THREE.Group();
  g.userData.resourceId = res.id;
  g.userData.kind = res.kind;

  switch (res.kind) {
    case 'palm_tree':
      g.add(buildPalmTree(mats, res.x * 0.31 + res.z * 0.17, castShadow));
      break;
    case 'banana_tree':
      g.add(buildBananaTree(mats, res.x * 0.27 + res.z * 0.13, castShadow));
      break;
    case 'jungle_tree':
      g.add(buildJungleTree(mats, res.x * 0.19 + res.z * 0.29, castShadow));
      break;
    case 'rock_node': {
      const main = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 0), mats.rock);
      main.position.y = 0.72;
      main.scale.set(1.25, 0.85, 1.0);
      main.rotation.set(0.3, res.rotY, 0.15);
      main.castShadow = castShadow;
      main.receiveShadow = true;
      g.add(main);
      const sub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 0), mats.rockDark);
      sub.position.set(0.85, 0.38, 0.35);
      sub.scale.set(1.1, 0.75, 0.9);
      g.add(sub);
      break;
    }
    case 'iron_ore': {
      const base = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 0), mats.rockDark);
      base.position.y = 0.62;
      base.scale.set(1.2, 0.85, 1.05);
      base.castShadow = castShadow;
      g.add(base);
      for (let i = 0; i < 4; i++) {
        const vein = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), mats.ironOre);
        vein.position.set(Math.cos(i * 1.6) * 0.65, 0.78 + (i % 2) * 0.28, Math.sin(i * 1.6) * 0.58);
        vein.rotation.set(i, i * 0.7, 0.2);
        g.add(vein);
      }
      break;
    }
    case 'coal': {
      const base = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 0), mats.rockDark);
      base.position.y = 0.52;
      base.scale.set(1.15, 0.78, 1.05);
      g.add(base);
      for (let i = 0; i < 4; i++) {
        const lump = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), mats.coal);
        lump.position.set(Math.cos(i * 1.8) * 0.52, 0.62 + (i % 2) * 0.24, Math.sin(i * 1.8) * 0.48);
        g.add(lump);
      }
      break;
    }
    case 'clay': {
      for (let i = 0; i < 3; i++) {
        const mound = new THREE.Mesh(new THREE.DodecahedronGeometry(0.48 - i * 0.08, 0), mats.clay);
        mound.position.set((i - 1) * 0.35, 0.22, (i % 2) * 0.22);
        mound.scale.set(1.2, 0.6, 1.1);
        g.add(mound);
      }
      break;
    }
    case 'stick': {
      for (let i = 0; i < 2; i++) {
        const s = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.25, 5), mats.woodLight);
        s.rotation.z = Math.PI / 2 - 0.12;
        s.rotation.y = i * 0.8 + 0.3;
        s.position.set(0, 0.08 + i * 0.06, 0);
        g.add(s);
      }
      break;
    }
    case 'driftwood': {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 2.5, 6), mats.palmBark);
      log.rotation.z = Math.PI / 2;
      log.position.y = 0.2;
      log.castShadow = castShadow;
      g.add(log);
      const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.75, 5), mats.palmBark);
      stub.position.set(0.5, 0.42, 0.18);
      stub.rotation.x = 0.65;
      g.add(stub);
      break;
    }
    case 'stone':
    case 'flint': {
      const mat = res.kind === 'flint' ? mats.rockDark : mats.rock;
      for (let i = 0; i < 2; i++) {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32 - i * 0.08, 0), mat);
        rock.position.set(i * 0.32 - 0.12, 0.18, i * 0.16);
        rock.scale.set(1.2, 0.7, 0.95);
        g.add(rock);
      }
      break;
    }
    case 'fiber': {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.95, 4), mats.bananaLeaf);
        blade.position.set(Math.cos(a) * 0.18, 0.38, Math.sin(a) * 0.18);
        blade.rotation.z = -Math.cos(a) * 0.42;
        blade.rotation.x = Math.sin(a) * 0.42;
        g.add(blade);
      }
      break;
    }
    case 'coconut_ground': {
      for (let i = 0; i < 2; i++) {
        const nut = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), mats.coconut);
        nut.position.set(i * 0.38 - 0.16, 0.22, i * 0.15);
        g.add(nut);
      }
      break;
    }
    case 'berries': {
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.72, 0), mats.jungleLeaf);
      bush.position.y = 0.48;
      bush.scale.set(1.15, 0.8, 1.05);
      bush.castShadow = castShadow;
      g.add(bush);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const b = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), mats.berry);
        b.position.set(Math.cos(a) * 0.62, 0.56 + (i % 2) * 0.22, Math.sin(a) * 0.58);
        g.add(b);
      }
      break;
    }
    case 'mushroom': {
      for (let i = 0; i < 3; i++) {
        const sc = 0.75 + i * 0.22;
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * sc, 0.08 * sc, 0.3 * sc, 5), mats.mushroomStem);
        stem.position.set((i - 1) * 0.25, 0.14 * sc, (i % 2) * 0.18);
        g.add(stem);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24 * sc, 0.2 * sc, 7), mats.mushroomCap);
        cap.position.set((i - 1) * 0.25, 0.32 * sc, (i % 2) * 0.18);
        g.add(cap);
      }
      break;
    }
    case 'seashell': {
      const sh = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.36, 6), mats.shell);
      sh.rotation.z = Math.PI / 2.2;
      sh.position.y = 0.12;
      g.add(sh);
      break;
    }
    case 'crate': {
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 1.1), mats.wood);
      box.position.y = 0.45;
      box.castShadow = castShadow;
      g.add(box);
      const strap = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.14, 1.16), mats.rope);
      strap.position.y = 0.45;
      g.add(strap);
      break;
    }
    case 'barrel': {
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.08, 8), mats.wood);
      br.position.y = 0.54;
      br.castShadow = castShadow;
      g.add(br);
      for (const hy of [0.22, 0.86]) {
        const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.035, 5, 10), mats.metal);
        hoop.rotation.x = Math.PI / 2;
        hoop.position.y = hy;
        g.add(hoop);
      }
      break;
    }
  }

  g.scale.setScalar(res.scale);
  g.rotation.y = res.rotY;
  return g;
}

// Landmark: Wreck of the Halcyon — dramatic shipwreck resting in south-east turquoise bay
export function buildShipwreck(mats: ModelMaterials): THREE.Group {
  const g = new THREE.Group();
  g.name = 'landmark_shipwreck';

  const hull = new THREE.Group();
  hull.rotation.z = 0.24;
  hull.rotation.x = -0.06;

  // Keel & main hull body
  const keel = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.2, 11.5), mats.wood);
  keel.position.y = 1.1;
  keel.castShadow = true;
  keel.receiveShadow = true;
  hull.add(keel);

  // Tapered bow
  const bow = new THREE.Mesh(new THREE.ConeGeometry(2.95, 5.2, 4), mats.wood);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.position.set(0, 1.25, 7.6);
  bow.castShadow = true;
  hull.add(bow);

  // Broken side ribs
  for (let i = -3; i <= 3; i++) {
    for (const side of [-1, 1]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.8 + Math.abs(i % 2) * 0.4, 0.32), mats.bark);
      rib.position.set(side * 2.05, 2.65, i * 1.45);
      rib.rotation.z = side * 0.14;
      hull.add(rib);
    }
  }

  // Tall main mast (visible landmark from spawn beach!)
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 11.5, 7), mats.palmBark);
  mast.position.set(0, 6.2, -0.5);
  mast.rotation.z = -0.08;
  mast.castShadow = true;
  hull.add(mast);

  // Yardarm + tattered sail
  const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 6.2, 6), mats.woodLight);
  yard.rotation.z = Math.PI / 2 + 0.12;
  yard.position.set(0.2, 9.1, -0.3);
  hull.add(yard);

  const sail = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 3.6, 3, 2), mats.canvas);
  sail.position.set(0.2, 7.4, 0.15);
  sail.rotation.z = 0.1;
  sail.rotation.y = 0.12;
  hull.add(sail);

  // Crow's nest
  const nest = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.6, 0.55, 7), mats.wood);
  nest.position.set(-0.3, 10.6, -0.5);
  hull.add(nest);

  g.add(hull);
  return g;
}

// Landmark: Abandoned Campsite
export function buildAbandonedCamp(mats: ModelMaterials): THREE.Group {
  const g = new THREE.Group();
  g.name = 'landmark_camp';

  // Canvas lean-to tent
  const tent = new THREE.Mesh(new THREE.ConeGeometry(2.6, 2.2, 4), mats.canvas);
  tent.position.set(-1.6, 1.05, -0.8);
  tent.rotation.y = Math.PI / 4 + 0.3;
  tent.scale.set(1.2, 1.0, 0.9);
  tent.castShadow = true;
  g.add(tent);

  // Ridge pole
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.1, 5), mats.woodLight);
  pole.position.set(-1.6, 1.4, -0.8);
  pole.rotation.z = Math.PI / 2;
  g.add(pole);

  // Cold stone campfire ring
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), mats.rockDark);
    st.position.set(1.2 + Math.cos(a) * 0.72, 0.14, 0.9 + Math.sin(a) * 0.72);
    g.add(st);
  }
  const ash = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.08, 8), mats.coal);
  ash.position.set(1.2, 0.04, 0.9);
  g.add(ash);

  // Log bench
  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 2.5, 6), mats.bark);
  log.rotation.z = Math.PI / 2;
  log.rotation.y = 0.4;
  log.position.set(2.3, 0.22, -0.7);
  log.castShadow = true;
  g.add(log);

  return g;
}

// Landmark: Echo Cavern rock arch
export function buildCaveArch(mats: ModelMaterials): THREE.Group {
  const g = new THREE.Group();
  g.name = 'landmark_cave';

  const left = new THREE.Mesh(new THREE.DodecahedronGeometry(3.8, 0), mats.rockDark);
  left.position.set(-3.4, 2.2, 0);
  left.scale.set(0.95, 1.35, 1.25);
  left.castShadow = true;
  left.receiveShadow = true;
  g.add(left);

  const right = new THREE.Mesh(new THREE.DodecahedronGeometry(3.6, 0), mats.rockDark);
  right.position.set(3.4, 2.1, 0);
  right.scale.set(0.95, 1.28, 1.25);
  right.castShadow = true;
  right.receiveShadow = true;
  g.add(right);

  const roof = new THREE.Mesh(new THREE.DodecahedronGeometry(4.2, 0), mats.rock);
  roof.position.set(0, 5.4, -0.5);
  roof.scale.set(1.65, 0.72, 1.25);
  roof.castShadow = true;
  g.add(roof);

  // Back hollow shadow wall
  const back = new THREE.Mesh(new THREE.BoxGeometry(7.2, 5.2, 1.2), mats.coal);
  back.position.set(0, 2.4, -3.1);
  g.add(back);

  // Subtle glowing iron/mineral glint inside cave
  for (let i = 0; i < 3; i++) {
    const ore = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), mats.ironOre);
    ore.position.set(-1.6 + i * 1.6, 0.9 + (i % 2) * 0.5, -1.7);
    g.add(ore);
  }

  return g;
}

// Base Building structures (all 12 buildables)
export function buildStructureMesh(kind: BuildingKind, mats: ModelMaterials, castShadow = true): THREE.Group {
  const g = new THREE.Group();
  g.userData.buildingKind = kind;

  switch (kind) {
    case 'campfire': {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), mats.rock);
        stone.position.set(Math.cos(a) * 0.78, 0.14, Math.sin(a) * 0.78);
        stone.scale.set(1.1, 0.75, 1.0);
        g.add(stone);
      }
      for (let i = 0; i < 3; i++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.05, 6), mats.bark);
        log.position.y = 0.24;
        log.rotation.z = Math.PI / 2 - 0.35;
        log.rotation.y = (i / 3) * Math.PI * 2;
        g.add(log);
      }
      const ember = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), mats.ember);
      ember.position.y = 0.14;
      ember.scale.set(1.3, 0.45, 1.3);
      g.add(ember);

      const flameGroup = new THREE.Group();
      flameGroup.name = 'flame';
      flameGroup.position.y = 0.22;
      const f1 = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.85, 5), mats.flame);
      f1.position.y = 0.38;
      flameGroup.add(f1);
      const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.58, 5), new THREE.MeshBasicMaterial({ color: '#ffdf6b' }));
      f2.position.set(0.06, 0.28, 0.04);
      flameGroup.add(f2);
      g.add(flameGroup);
      break;
    }
    case 'shelter': {
      // Corner timber poles
      for (const sx of [-1.7, 1.7]) {
        for (const sz of [-1.5, 1.5]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.2, 6), mats.bark);
          post.position.set(sx, 1.1, sz);
          post.castShadow = castShadow;
          g.add(post);
        }
      }
      // Sloped thatch A-frame roof
      const leftRoof = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.16, 3.6), mats.thatch);
      leftRoof.position.set(-1.05, 2.35, 0);
      leftRoof.rotation.z = 0.58;
      leftRoof.castShadow = castShadow;
      g.add(leftRoof);
      const rightRoof = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.16, 3.6), mats.thatch);
      rightRoof.position.set(1.05, 2.35, 0);
      rightRoof.rotation.z = -0.58;
      rightRoof.castShadow = castShadow;
      g.add(rightRoof);
      // Floor mat inside
      const mat = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.1, 2.7), mats.wood);
      mat.position.y = 0.05;
      g.add(mat);
      break;
    }
    case 'floor': {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.22, 3.8), mats.wood);
      deck.position.y = 0.11;
      deck.receiveShadow = true;
      g.add(deck);
      for (const sx of [-1.6, 1.6]) {
        for (const sz of [-1.6, 1.6]) {
          const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.45, 6), mats.bark);
          stump.position.set(sx, -0.05, sz);
          g.add(stump);
        }
      }
      break;
    }
    case 'wall': {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.45, 0.24), mats.wood);
      panel.position.y = 1.225;
      panel.castShadow = castShadow;
      panel.receiveShadow = true;
      g.add(panel);
      for (const sx of [-1.7, 1.7]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 2.6, 6), mats.bark);
        post.position.set(sx, 1.3, 0);
        g.add(post);
      }
      break;
    }
    case 'door': {
      for (const sx of [-1.25, 1.25]) {
        const jamb = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.45, 0.24), mats.wood);
        jamb.position.set(sx, 1.225, 0);
        jamb.castShadow = castShadow;
        g.add(jamb);
      }
      const header = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.55, 0.26), mats.wood);
      header.position.set(0, 2.2, 0);
      g.add(header);
      break;
    }
    case 'roof': {
      const slope = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.18, 4.2), mats.thatch);
      slope.position.y = 2.65;
      slope.rotation.x = 0.28;
      slope.castShadow = castShadow;
      g.add(slope);
      break;
    }
    case 'chest': {
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.68, 0.78), mats.wood);
      body.position.y = 0.34;
      body.castShadow = castShadow;
      g.add(body);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.18, 0.82), mats.woodLight);
      lid.position.y = 0.76;
      g.add(lid);
      const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.08), mats.metal);
      clasp.position.set(0, 0.68, 0.41);
      g.add(clasp);
      break;
    }
    case 'bed': {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.16, 2.15), mats.woodLight);
      frame.position.y = 0.08;
      g.add(frame);
      const mat = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.14, 1.98), mats.thatch);
      mat.position.y = 0.22;
      g.add(mat);
      const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.16, 0.42), mats.canvas);
      pillow.position.set(0, 0.34, -0.7);
      g.add(pillow);
      break;
    }
    case 'workbench': {
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.16, 1.05), mats.wood);
      top.position.y = 0.94;
      top.castShadow = castShadow;
      g.add(top);
      for (const sx of [-0.9, 0.9]) {
        for (const sz of [-0.38, 0.38]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.92, 0.14), mats.bark);
          leg.position.set(sx, 0.46, sz);
          g.add(leg);
        }
      }
      // Mini prop axe & stone on workbench
      const anvil = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.28), mats.rockDark);
      anvil.position.set(-0.5, 1.12, 0);
      g.add(anvil);
      const plank = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.06, 0.22), mats.woodLight);
      plank.position.set(0.45, 1.05, 0.1);
      plank.rotation.y = 0.25;
      g.add(plank);
      break;
    }
    case 'water_collector': {
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.2, 5), mats.bark);
        leg.position.set(Math.cos(a) * 0.62, 0.6, Math.sin(a) * 0.62);
        g.add(leg);
      }
      const funnel = new THREE.Mesh(new THREE.ConeGeometry(1.05, 0.68, 8, 1, true), mats.bananaLeaf);
      funnel.rotation.x = Math.PI;
      funnel.position.y = 1.48;
      g.add(funnel);
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.46, 8), mats.clay);
      basin.position.y = 0.3;
      g.add(basin);
      const pool = new THREE.Mesh(new THREE.CircleGeometry(0.36, 8), mats.water);
      pool.rotation.x = -Math.PI / 2;
      pool.position.y = 0.54;
      g.add(pool);
      break;
    }
    case 'fence': {
      for (const sx of [-1.2, 0, 1.2]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.15, 5), mats.bark);
        p.position.set(sx, 0.57, 0);
        p.castShadow = castShadow;
        g.add(p);
      }
      for (const ry of [0.42, 0.85]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.1, 0.08), mats.woodLight);
        rail.position.y = ry;
        g.add(rail);
      }
      break;
    }
    case 'watchtower': {
      for (const sx of [-1.35, 1.35]) {
        for (const sz of [-1.35, 1.35]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 5.4, 6), mats.bark);
          post.position.set(sx, 2.7, sz);
          post.castShadow = castShadow;
          g.add(post);
        }
      }
      const platform = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.24, 3.2), mats.wood);
      platform.position.y = 3.6;
      platform.castShadow = castShadow;
      g.add(platform);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.8, 0.12), mats.woodLight);
      rail.position.set(0, 4.1, 1.54);
      g.add(rail);
      const canopy = new THREE.Mesh(new THREE.ConeGeometry(2.65, 1.45, 4), mats.thatch);
      canopy.position.y = 5.95;
      canopy.rotation.y = Math.PI / 4;
      canopy.castShadow = castShadow;
      g.add(canopy);
      break;
    }
  }

  return g;
}

export interface PlayerRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  backpackMesh: THREE.Group;
  handSlot: THREE.Group;
  contactShadow: THREE.Mesh;
  torchLight: THREE.PointLight;
  setTool: (toolId: string | null) => void;
  setBackpackVisible: (visible: boolean) => void;
}

export function buildPlayerRig(mats: ModelMaterials): PlayerRig {
  const root = new THREE.Group();
  root.name = 'player';

  const contactShadow = new THREE.Mesh(new THREE.CircleGeometry(0.75, 16), mats.contactShadow);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.03;
  root.add(contactShadow);

  const body = new THREE.Group();
  root.add(body);

  // Torso (survivor vest)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.68, 0.3), mats.shirt);
  torso.position.y = 1.1;
  torso.castShadow = true;
  body.add(torso);

  // Belt accent
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.1, 0.32), mats.boots);
  belt.position.y = 0.78;
  body.add(belt);

  // Head + Hair + Bandana
  const head = new THREE.Group();
  head.position.set(0, 1.48, 0);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.38, 0.34), mats.skin);
  skull.position.y = 0.19;
  skull.castShadow = true;
  head.add(skull);

  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.16, 0.38), mats.hair);
  hair.position.set(0, 0.36, -0.02);
  head.add(hair);

  const bandana = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.07, 0.37), new THREE.MeshStandardMaterial({ color: '#c95a3d', roughness: 0.85 }));
  bandana.position.set(0, 0.3, 0);
  head.add(bandana);

  body.add(head);

  // Woven Backpack (toggled by equipped backpack)
  const backpackMesh = new THREE.Group();
  backpackMesh.position.set(0, 1.08, -0.24);
  const packBody = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.54, 0.24), mats.woodLight);
  packBody.castShadow = true;
  backpackMesh.add(packBody);
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.44, 6), mats.canvas);
  roll.rotation.z = Math.PI / 2;
  roll.position.set(0, 0.32, 0.02);
  backpackMesh.add(roll);
  backpackMesh.visible = false;
  body.add(backpackMesh);

  // Arms
  const makeArm = (side: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.38, 1.38, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.18), mats.shirt);
    sleeve.position.y = -0.14;
    sleeve.castShadow = true;
    pivot.add(sleeve);
    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.34, 0.15), mats.skin);
    forearm.position.y = -0.44;
    forearm.castShadow = true;
    pivot.add(forearm);
    return pivot;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  body.add(leftArm, rightArm);

  // Hand attachment point on right forearm
  const handSlot = new THREE.Group();
  handSlot.position.set(0, -0.58, 0.08);
  rightArm.add(handSlot);

  const torchLight = new THREE.PointLight('#ff9a3d', 0, 14, 1.6);
  torchLight.position.set(0, 0.55, 0.2);
  handSlot.add(torchLight);

  // Legs
  const makeLeg = (side: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.15, 0.74, 0);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.56, 0.22), mats.pants);
    leg.position.y = -0.28;
    leg.castShadow = true;
    pivot.add(leg);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.28), mats.boots);
    boot.position.set(0, -0.64, 0.04);
    boot.castShadow = true;
    pivot.add(boot);
    return pivot;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  body.add(leftLeg, rightLeg);

  let currentTool: string | null = null;
  const setTool = (toolId: string | null) => {
    if (toolId === currentTool) return;
    currentTool = toolId;
    while (handSlot.children.length > 1) {
      handSlot.remove(handSlot.children[1]);
    }
    torchLight.intensity = 0;
    if (!toolId) return;

    const tg = new THREE.Group();
    if (toolId === 'stone_axe' || toolId === 'improved_axe') {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.78, 5), mats.woodLight);
      handle.rotation.x = Math.PI / 2;
      handle.position.z = 0.22;
      tg.add(handle);
      const headMat = toolId === 'improved_axe' ? mats.metal : mats.rock;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.24, 0.2), headMat);
      blade.position.set(0, 0.08, 0.52);
      tg.add(blade);
    } else if (toolId === 'stone_pickaxe' || toolId === 'improved_pickaxe') {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.82, 5), mats.woodLight);
      handle.rotation.x = Math.PI / 2;
      handle.position.z = 0.24;
      tg.add(handle);
      const headMat = toolId === 'improved_pickaxe' ? mats.metal : mats.rock;
      const pick = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 0.09), headMat);
      pick.position.set(0, 0.05, 0.56);
      tg.add(pick);
    } else if (toolId === 'wooden_spear') {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 1.85, 5), mats.woodLight);
      shaft.rotation.x = Math.PI / 2;
      shaft.position.z = 0.45;
      tg.add(shaft);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.26, 4), mats.rockDark);
      tip.rotation.x = Math.PI / 2;
      tip.position.z = 1.45;
      tg.add(tip);
    } else if (toolId === 'basic_knife') {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 0.34), mats.rockDark);
      blade.position.z = 0.2;
      tg.add(blade);
    } else if (toolId === 'fishing_rod' || toolId === 'deep_rod') {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.03, 1.95, 5), toolId === 'deep_rod' ? mats.metal : mats.palmBark);
      pole.rotation.x = Math.PI / 2.6;
      pole.position.set(0, 0.35, 0.78);
      tg.add(pole);
    } else if (toolId === 'torch') {
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.65, 5), mats.bark);
      stick.position.set(0, 0.16, 0.16);
      stick.rotation.x = 0.4;
      tg.add(stick);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 5), mats.flame);
      flame.position.set(0, 0.52, 0.28);
      tg.add(flame);
      torchLight.intensity = 2.6;
    }
    handSlot.add(tg);
  };

  return {
    root,
    body,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    backpackMesh,
    handSlot,
    contactShadow,
    torchLight,
    setTool,
    setBackpackVisible: (v) => {
      backpackMesh.visible = v;
    },
  };
}

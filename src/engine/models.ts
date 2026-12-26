import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { fbm2D } from '../game/terrainMath';
import { BuildingKind, ResourceState } from '../game/types';
import { ProceduralTextureSet } from './proceduralTextures';

export interface ModelMaterials {
  bark: THREE.MeshStandardMaterial;
  palmBark: THREE.MeshStandardMaterial;
  palmLeaf: THREE.MeshStandardMaterial;
  jungleLeaf: THREE.MeshStandardMaterial;
  jungleLeafDark: THREE.MeshStandardMaterial;
  leafCard: THREE.MeshStandardMaterial;
  fern: THREE.MeshStandardMaterial;
  vine: THREE.MeshStandardMaterial;
  moss: THREE.MeshStandardMaterial;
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
  lanternMetal: THREE.MeshStandardMaterial;
  lanternGlass: THREE.MeshStandardMaterial;
  lanternGlow: THREE.SpriteMaterial;
  flame: THREE.MeshBasicMaterial;
  ember: THREE.MeshStandardMaterial;
  water: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createModelMaterials(textures: ProceduralTextureSet): ModelMaterials {
  const mats = {
    bark: new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: textures.barkAlbedo,
      normalMap: textures.barkNormal,
      normalScale: new THREE.Vector2(1.4, 1.4),
      bumpMap: textures.barkBump,
      bumpScale: 0.12,
      roughness: 0.94,
      metalness: 0.01,
      envMapIntensity: 0.28,
    }),
    palmBark: new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: textures.palmBarkAlbedo,
      bumpMap: textures.palmBarkBump,
      bumpScale: 0.14,
      roughness: 0.91,
      metalness: 0.01,
      envMapIntensity: 0.28,
    }),
    palmLeaf: new THREE.MeshStandardMaterial({
      color: '#e8f0d8',
      map: textures.palmFrondMap,
      alphaTest: 0.42,
      roughness: 0.68,
      metalness: 0.02,
      side: THREE.DoubleSide,
      envMapIntensity: 0.38,
    }),
    jungleLeaf: new THREE.MeshStandardMaterial({
      color: '#a8d192',
      map: textures.canopyAlbedo,
      bumpMap: textures.canopyBump,
      bumpScale: 0.24,
      roughness: 0.88,
      metalness: 0.01,
      envMapIntensity: 0.25,
    }),
    jungleLeafDark: new THREE.MeshStandardMaterial({
      color: '#739e60',
      map: textures.canopyAlbedo,
      bumpMap: textures.canopyBump,
      bumpScale: 0.24,
      roughness: 0.92,
      metalness: 0.01,
      envMapIntensity: 0.2,
    }),
    leafCard: new THREE.MeshStandardMaterial({
      color: '#e6f2d8',
      map: textures.leafCardMap,
      alphaTest: 0.44,
      roughness: 0.78,
      metalness: 0.01,
      side: THREE.DoubleSide,
      envMapIntensity: 0.34,
    }),
    fern: new THREE.MeshStandardMaterial({
      color: '#e4f4d4',
      map: textures.fernFrondMap,
      alphaTest: 0.4,
      roughness: 0.76,
      metalness: 0.01,
      side: THREE.DoubleSide,
      envMapIntensity: 0.3,
    }),
    vine: new THREE.MeshStandardMaterial({
      color: '#dff0cf',
      map: textures.vineCardMap,
      alphaTest: 0.4,
      roughness: 0.8,
      metalness: 0.01,
      side: THREE.DoubleSide,
      envMapIntensity: 0.28,
    }),
    moss: new THREE.MeshStandardMaterial({
      color: '#dce8cb',
      map: textures.mossAlbedo,
      normalMap: textures.mossNormal,
      normalScale: new THREE.Vector2(1.3, 1.3),
      bumpMap: textures.mossBump,
      bumpScale: 0.08,
      roughness: 0.96,
      metalness: 0.0,
      envMapIntensity: 0.22,
    }),
    bananaLeaf: new THREE.MeshStandardMaterial({
      color: '#edf4e0',
      map: textures.bananaLeafMap,
      alphaTest: 0.42,
      roughness: 0.56,
      metalness: 0.03,
      side: THREE.DoubleSide,
      envMapIntensity: 0.42,
    }),
    rock: new THREE.MeshStandardMaterial({
      color: '#dcddd8',
      map: textures.rockAlbedo,
      displacementMap: textures.rockDisplacement,
      displacementScale: 0.18,
      displacementBias: -0.09,
      normalMap: textures.rockNormal,
      normalScale: new THREE.Vector2(1.45, 1.45),
      roughness: 0.92,
      metalness: 0.03,
      envMapIntensity: 0.32,
    }),
    rockDark: new THREE.MeshStandardMaterial({
      color: '#8d9293',
      map: textures.cliffAlbedo,
      displacementMap: textures.cliffDisplacement,
      displacementScale: 0.22,
      displacementBias: -0.11,
      normalMap: textures.cliffNormal,
      normalScale: new THREE.Vector2(1.6, 1.6),
      roughness: 0.89,
      metalness: 0.05,
      envMapIntensity: 0.36,
    }),
    ironOre: new THREE.MeshStandardMaterial({
      color: '#9aaab5',
      normalMap: textures.rockNormal,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughness: 0.32,
      metalness: 0.82,
    }),
    coal: new THREE.MeshStandardMaterial({
      color: '#232629',
      normalMap: textures.rockNormal,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughness: 0.76,
      metalness: 0.12,
    }),
    clay: new THREE.MeshStandardMaterial({
      color: '#a86b4a',
      bumpMap: textures.terrainBump,
      bumpScale: 0.12,
      roughness: 0.9,
      metalness: 0.02,
    }),
    wood: new THREE.MeshStandardMaterial({
      color: '#f2ece4',
      map: textures.woodAlbedo,
      normalMap: textures.woodNormal,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughness: 0.84,
      metalness: 0.02,
      envMapIntensity: 0.34,
    }),
    woodLight: new THREE.MeshStandardMaterial({
      color: '#cbb08a',
      map: textures.woodAlbedo,
      normalMap: textures.woodNormal,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughness: 0.82,
      metalness: 0.02,
      envMapIntensity: 0.32,
    }),
    thatch: new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: textures.thatchAlbedo,
      bumpMap: textures.thatchBump,
      bumpScale: 0.1,
      roughness: 0.94,
      metalness: 0.0,
      side: THREE.DoubleSide,
      envMapIntensity: 0.25,
    }),
    canvas: new THREE.MeshStandardMaterial({
      color: '#dcd0b4',
      bumpMap: textures.terrainBump,
      bumpScale: 0.03,
      roughness: 0.92,
      side: THREE.DoubleSide,
    }),
    rope: new THREE.MeshStandardMaterial({ color: '#b49862', roughness: 0.95 }),
    berry: new THREE.MeshStandardMaterial({ color: '#b8253d', roughness: 0.36, metalness: 0.05 }),
    mushroomCap: new THREE.MeshStandardMaterial({ color: '#b86c3e', roughness: 0.56 }),
    mushroomStem: new THREE.MeshStandardMaterial({ color: '#e6dcc6', roughness: 0.78 }),
    coconut: new THREE.MeshStandardMaterial({ color: '#5f4226', bumpMap: textures.barkBump, bumpScale: 0.04, roughness: 0.88 }),
    shell: new THREE.MeshStandardMaterial({ color: '#efe0cc', roughness: 0.38, metalness: 0.06 }),
    skin: new THREE.MeshStandardMaterial({ color: '#d6a078', roughness: 0.72 }),
    hair: new THREE.MeshStandardMaterial({ color: '#3b2b22', roughness: 0.88 }),
    shirt: new THREE.MeshStandardMaterial({ color: '#327873', roughness: 0.84 }),
    pants: new THREE.MeshStandardMaterial({ color: '#5c4b37', roughness: 0.9 }),
    boots: new THREE.MeshStandardMaterial({ color: '#3d2a1c', roughness: 0.65, metalness: 0.08 }),
    metal: new THREE.MeshStandardMaterial({ color: '#bcc6cd', roughness: 0.26, metalness: 0.86 }),
    lanternMetal: new THREE.MeshStandardMaterial({ color: '#2e2b29', roughness: 0.42, metalness: 0.78 }),
    lanternGlass: new THREE.MeshStandardMaterial({
      color: '#ffdf8c',
      emissive: '#ff9d28',
      emissiveIntensity: 3.4,
      roughness: 0.18,
      metalness: 0.0,
      toneMapped: false,
    }),
    lanternGlow: new THREE.SpriteMaterial({
      map: textures.softPuff,
      color: '#ffbe55',
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    flame: new THREE.MeshBasicMaterial({ color: '#ffb84a', toneMapped: false }),
    ember: new THREE.MeshStandardMaterial({
      color: '#ff6d24',
      emissive: '#ff4f14',
      emissiveIntensity: 2.6,
      roughness: 0.5,
      toneMapped: false,
    }),
    water: new THREE.MeshStandardMaterial({ color: '#2cb0c0', roughness: 0.14, metalness: 0.08, transparent: true, opacity: 0.82 }),
    contactShadow: new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.52,
    }),
  };
  return {
    ...mats,
    dispose: () => {
      Object.values(mats).forEach((m) => m.dispose());
    },
  };
}

// --- Shared procedural organic geometries (cached for speed & memory) ---
let _palmFrondGeo: THREE.BufferGeometry | null = null;
let _bananaLeafGeo: THREE.BufferGeometry | null = null;
let _leafCardGeo: THREE.BufferGeometry | null = null;
let _contactGeo: THREE.BufferGeometry | null = null;
const _rockGeoCache: THREE.BufferGeometry[] = [];
const _canopyGeoCache: THREE.BufferGeometry[] = [];

/**
 * Merges sibling Meshes inside a container Group by shared Material into minimal draw calls.
 * Preserves exact transforms, UVs, normals, shadows, and appearance while cutting draw calls >90%.
 */
function mergeDirectMeshesByMaterial(container: THREE.Group): void {
  container.updateMatrixWorld(false);
  const buckets = new Map<
    THREE.Material,
    { geos: THREE.BufferGeometry[]; castShadow: boolean; receiveShadow: boolean; toRemove: THREE.Mesh[] }
  >();

  for (const child of container.children) {
    if (!(child instanceof THREE.Mesh)) continue;
    const mat = child.material;
    if (Array.isArray(mat)) continue;
    const srcGeo = child.geometry;
    if (!srcGeo?.attributes?.position) continue;
    let bucket = buckets.get(mat);
    if (!bucket) {
      bucket = { geos: [], castShadow: false, receiveShadow: false, toRemove: [] };
      buckets.set(mat, bucket);
    }
    const g = srcGeo.index ? srcGeo.toNonIndexed() : srcGeo.clone();
    // Ensure consistent attribute set before merging
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      const count = g.attributes.position.count;
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
    }
    // Strip extra mismatched attributes if any exist
    for (const key of Object.keys(g.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') {
        g.deleteAttribute(key);
      }
    }
    child.updateMatrix();
    g.applyMatrix4(child.matrix);
    bucket.geos.push(g);
    if (child.castShadow) bucket.castShadow = true;
    if (child.receiveShadow) bucket.receiveShadow = true;
    bucket.toRemove.push(child);
  }

  for (const [mat, bucket] of buckets) {
    if (bucket.geos.length < 2) {
      for (const tg of bucket.geos) tg.dispose();
      continue;
    }
    const merged = mergeGeometries(bucket.geos, false);
    for (const tg of bucket.geos) tg.dispose();
    if (!merged) continue;
    for (const oldMesh of bucket.toRemove) {
      container.remove(oldMesh);
    }
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = bucket.castShadow;
    mesh.receiveShadow = bucket.receiveShadow;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    container.add(mesh);
  }
}

function getContactShadowGeo(): THREE.BufferGeometry {
  if (!_contactGeo) {
    _contactGeo = new THREE.PlaneGeometry(1, 1);
    _contactGeo.rotateX(-Math.PI / 2);
  }
  return _contactGeo;
}

function addContactShadow(parent: THREE.Group, mats: ModelMaterials, radius: number, y = 0.04): void {
  const m = new THREE.Mesh(getContactShadowGeo(), mats.contactShadow);
  m.scale.set(radius * 2, 1, radius * 2);
  m.position.y = y;
  m.renderOrder = 1;
  parent.add(m);
}

function getPalmFrondGeo(): THREE.BufferGeometry {
  if (_palmFrondGeo) return _palmFrondGeo;
  const geo = new THREE.PlaneGeometry(1.72, 4.35, 4, 10);
  // Shift base (bottom edge, y = -2.175) to origin extending along +Z
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i); // [-0.86, 0.86]
    const y = pos.getY(i); // [-2.175, +2.175]
    const t = Math.max(0, Math.min(1, (y + 2.175) / 4.35)); // 0 = base, 1 = tip
    const z = t * 4.35;
    // Graceful upward arch then natural drooping tip + slight V-fold across leaflets
    const archY = Math.sin(t * Math.PI * 0.82) * 0.72 - Math.pow(t, 2.2) * 1.18;
    const vFold = -Math.abs(x) * (0.24 + t * 0.12);
    pos.setXYZ(i, x, archY + vFold, z);
  }
  geo.computeVertexNormals();
  _palmFrondGeo = geo;
  return geo;
}

function getBananaLeafGeo(): THREE.BufferGeometry {
  if (_bananaLeafGeo) return _bananaLeafGeo;
  const geo = new THREE.PlaneGeometry(1.05, 2.75, 4, 8);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = Math.max(0, Math.min(1, (y + 1.375) / 2.75));
    const z = t * 2.75;
    const archY = Math.sin(t * Math.PI * 0.8) * 0.42 - Math.pow(t, 2.1) * 0.78;
    const cup = -Math.abs(x) * 0.14;
    pos.setXYZ(i, x, archY + cup, z);
  }
  geo.computeVertexNormals();
  _bananaLeafGeo = geo;
  return geo;
}

let _fernFrondGeo: THREE.BufferGeometry | null = null;
let _vineCardGeo: THREE.BufferGeometry | null = null;

function getLeafCardGeo(): THREE.BufferGeometry {
  if (_leafCardGeo) return _leafCardGeo;
  const geo = new THREE.PlaneGeometry(2.35, 2.35, 2, 2);
  // Subtle dish bend so alpha-masked foliage cards read softly from multiple angles
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setZ(i, -(x * x + y * y) * 0.14);
  }
  geo.computeVertexNormals();
  _leafCardGeo = geo;
  return geo;
}

function getFernFrondGeo(): THREE.BufferGeometry {
  if (_fernFrondGeo) return _fernFrondGeo;
  const geo = new THREE.PlaneGeometry(0.92, 1.48, 2, 5);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = Math.max(0, Math.min(1, (y + 0.74) / 1.48));
    const archY = Math.sin(t * Math.PI * 0.82) * 0.46 - Math.pow(t, 2.0) * 0.34;
    pos.setXYZ(i, x, archY - Math.abs(x) * 0.08 + 0.04, t * 1.42);
  }
  geo.computeVertexNormals();
  _fernFrondGeo = geo;
  return geo;
}

function getVineCardGeo(): THREE.BufferGeometry {
  if (_vineCardGeo) return _vineCardGeo;
  const geo = new THREE.PlaneGeometry(1.15, 2.85, 1, 4);
  // Pivot at top edge (y = 0) so vines hang downward naturally
  geo.translate(0, -1.42, 0);
  _vineCardGeo = geo;
  return geo;
}

function getOrganicRockGeo(variant: number): THREE.BufferGeometry {
  const idx = Math.abs(Math.floor(variant)) % 4;
  if (_rockGeoCache[idx]) return _rockGeoCache[idx];
  const raw = new THREE.IcosahedronGeometry(1.0, 3);
  raw.deleteAttribute('normal');
  const geo = mergeVertices(raw, 1e-3);
  raw.dispose();
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const seed = idx * 17.3 + 2.1;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n1 = fbm2D(vx * 0.9 + seed, vz * 0.9 - vy * 0.7 + seed, 3);
    const n2 = fbm2D(vy * 1.4 - seed, vx * 1.2 + vz * 0.6, 2);
    // Ridged noise carves angular fracture planes into the boulder silhouette
    const ridge = 1.0 - Math.abs(fbm2D(vx * 1.8 - vz * 1.1 + seed, vy * 1.6 + seed, 2) * 2.0 - 1.0);
    const disp = 0.76 + n1 * 0.24 + n2 * 0.1 + (ridge - 0.5) * 0.14;
    const yScale = vy < 0 ? 0.62 : 0.9;
    pos.setXYZ(i, vx * disp, vy * disp * yScale, vz * disp);
  }
  geo.computeVertexNormals();
  _rockGeoCache[idx] = geo;
  return geo;
}

function getOrganicCanopyGeo(variant: number): THREE.BufferGeometry {
  const idx = Math.abs(Math.floor(variant)) % 3;
  if (_canopyGeoCache[idx]) return _canopyGeoCache[idx];
  const raw = new THREE.IcosahedronGeometry(1.0, 2);
  raw.deleteAttribute('normal');
  const geo = mergeVertices(raw, 1e-3);
  raw.dispose();
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const seed = idx * 11.7 + 5.3;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const bump = fbm2D(vx * 1.6 + seed, vz * 1.6 + vy * 1.1, 3);
    const s = 0.8 + bump * 0.34;
    pos.setXYZ(i, vx * s, vy * s * 0.72, vz * s);
  }
  geo.computeVertexNormals();
  _canopyGeoCache[idx] = geo;
  return geo;
}

/** Builds a smooth tapered curved trunk mesh following a CatmullRomCurve3 with clean UV tiling. */
function buildTaperedTrunk(
  curve: THREE.CatmullRomCurve3,
  rBottom: number,
  rTop: number,
  radialSegs: number,
  heightSegs: number,
  flare = 1.0
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(heightSegs, false);
  const verts: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();

  for (let i = 0; i <= heightSegs; i++) {
    const t = i / heightSegs;
    curve.getPointAt(t, p);
    const rootFlare = Math.pow(1 - t, 5) * (flare - 1) * rBottom;
    const r = rBottom + (rTop - rBottom) * Math.pow(t, 0.85) + rootFlare;
    const N = frames.normals[i];
    const B = frames.binormals[i];
    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const sin = Math.sin(theta);
      const cos = -Math.cos(theta);
      n.set(
        cos * N.x + sin * B.x,
        cos * N.y + sin * B.y,
        cos * N.z + sin * B.z
      ).normalize();
      verts.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r);
      uvs.push(u, t * 3.0);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < heightSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Helper: curved coconut palm tree with ringed tapered trunk + feathered alpha-tested arched fronds
export function buildPalmTree(mats: ModelMaterials, seed: number, castShadow = true): THREE.Group {
  const g = new THREE.Group();
  const leanX = Math.sin(seed * 2.1) * 1.65;
  const leanZ = Math.cos(seed * 3.7) * 1.65;
  const height = 7.4 + (Math.abs(Math.sin(seed * 1.3)) * 2.6);

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.18, 0),
    new THREE.Vector3(leanX * 0.22, height * 0.34, leanZ * 0.22),
    new THREE.Vector3(leanX * 0.62, height * 0.72, leanZ * 0.62),
    new THREE.Vector3(leanX, height, leanZ),
  ]);

  const trunkGeo = buildTaperedTrunk(curve, 0.36, 0.14, 9, 12, 1.45);
  const trunk = new THREE.Mesh(trunkGeo, mats.palmBark);
  trunk.castShadow = castShadow;
  trunk.receiveShadow = true;
  g.add(trunk);

  addContactShadow(g, mats, 1.9);

  const crown = new THREE.Group();
  crown.position.set(leanX, height - 0.1, leanZ);
  crown.name = 'crown';

  // Cluster of coconuts tucked beneath frond bases
  const nutGeo = new THREE.SphereGeometry(0.18, 8, 7);
  for (let c = 0; c < 4; c++) {
    const a = (c / 4) * Math.PI * 2 + seed;
    const nut = new THREE.Mesh(nutGeo, mats.coconut);
    nut.scale.set(0.95, 1.15, 0.95);
    nut.position.set(Math.cos(a) * 0.25, -0.22 - (c % 2) * 0.1, Math.sin(a) * 0.25);
    crown.add(nut);
  }

  // Two layered whorls of curved feathered palm fronds (10 total)
  const frondGeo = getPalmFrondGeo();
  for (let tier = 0; tier < 2; tier++) {
    const count = tier === 0 ? 6 : 4;
    for (let f = 0; f < count; f++) {
      const a = (f / count) * Math.PI * 2 + seed * 0.7 + tier * 0.55;
      const frond = new THREE.Mesh(frondGeo, mats.palmLeaf);
      const scale = tier === 0 ? 1.0 + (f % 2) * 0.1 : 0.78;
      frond.scale.set(scale, scale, scale);
      frond.rotation.order = 'YXZ';
      frond.rotation.y = a;
      frond.rotation.x = tier === 0 ? 0.12 + (f % 2) * 0.14 : -0.45;
      frond.position.y = tier === 0 ? -0.05 : 0.12;
      frond.castShadow = castShadow;
      crown.add(frond);
    }
  }

  mergeDirectMeshesByMaterial(crown);
  g.add(crown);
  return g;
}

export function buildBananaTree(mats: ModelMaterials, seed: number, castShadow = true): THREE.Group {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.26, 2.75, 8), mats.palmBark);
  stem.position.y = 1.32;
  stem.castShadow = castShadow;
  stem.receiveShadow = true;
  g.add(stem);

  addContactShadow(g, mats, 1.45);

  const crown = new THREE.Group();
  crown.position.y = 2.55;
  crown.name = 'crown';

  const leafGeo = getBananaLeafGeo();
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + seed;
    const leaf = new THREE.Mesh(leafGeo, mats.bananaLeaf);
    leaf.rotation.order = 'YXZ';
    leaf.rotation.y = a;
    leaf.rotation.x = -0.35 + (i % 3) * 0.26;
    const sc = 0.85 + (i % 2) * 0.22;
    leaf.scale.setScalar(sc);
    leaf.castShadow = castShadow;
    crown.add(leaf);
  }
  mergeDirectMeshesByMaterial(crown);
  g.add(crown);
  return g;
}

// Deterministic RNG for cohesive recursive fractal tree skeletons
function treeRng(seed: number): () => number {
  let s = Math.floor(Math.abs(seed * 9301 + 49297)) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Recursive 3-level Fractal Tree:
 * Trunk splits into primary limbs -> secondary branches -> fine tertiary twigs,
 * terminating in layered alpha-masked flat foliage cards & hanging vines.
 */
export function buildJungleTree(mats: ModelMaterials, seed: number, castShadow = true): THREE.Group {
  const g = new THREE.Group();
  const rand = treeRng(seed * 13.7 + 1.1);
  const h = 5.0 + Math.abs(Math.sin(seed * 1.9)) * 1.9;
  const bendX = (rand() - 0.5) * 0.9;
  const bendZ = (rand() - 0.5) * 0.9;

  const trunkTop = new THREE.Vector3(bendX, h, bendZ);
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.2, 0),
    new THREE.Vector3(bendX * 0.3, h * 0.36, bendZ * 0.3),
    new THREE.Vector3(bendX * 0.72, h * 0.72, bendZ * 0.72),
    trunkTop,
  ]);
  const trunk = new THREE.Mesh(buildTaperedTrunk(trunkCurve, 0.52, 0.24, 9, 8, 1.62), mats.bark);
  trunk.castShadow = castShadow;
  trunk.receiveShadow = true;
  g.add(trunk);

  // Flared mossy buttress roots anchoring tree into terrain
  for (let r = 0; r < 4; r++) {
    const a = (r / 4) * Math.PI * 2 + seed;
    const rootCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 0.16, 1.35, Math.sin(a) * 0.16),
      new THREE.Vector3(Math.cos(a) * 0.68, 0.42, Math.sin(a) * 0.68),
      new THREE.Vector3(Math.cos(a) * 1.24, -0.1, Math.sin(a) * 1.24),
    ]);
    const root = new THREE.Mesh(buildTaperedTrunk(rootCurve, 0.22, 0.08, 6, 4), mats.bark);
    root.castShadow = castShadow;
    root.receiveShadow = true;
    g.add(root);

    // Soft velvety moss patch hugging root crevices
    if (r % 2 === 0 || rand() > 0.35) {
      const mPad = new THREE.Mesh(getOrganicRockGeo(seed * 2 + r), mats.moss);
      mPad.position.set(Math.cos(a) * 0.68, 0.08, Math.sin(a) * 0.68);
      mPad.scale.set(0.62 + rand() * 0.25, 0.2, 0.56 + rand() * 0.22);
      mPad.rotation.y = a;
      mPad.receiveShadow = true;
      g.add(mPad);
    }
  }

  addContactShadow(g, mats, 3.2);

  const crown = new THREE.Group();
  crown.position.copy(trunkTop).add(new THREE.Vector3(0, -0.22, 0));
  crown.name = 'crown';

  const cardGeo = getLeafCardGeo();
  const vineGeo = getVineCardGeo();

  const growBranch = (
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    length: number,
    radius: number,
    depth: number
  ) => {
    const mid = origin
      .clone()
      .addScaledVector(dir, length * 0.52)
      .add(new THREE.Vector3((rand() - 0.5) * 0.35, 0.14 * length, (rand() - 0.5) * 0.35));
    const tip = origin
      .clone()
      .addScaledVector(dir, length)
      .add(new THREE.Vector3((rand() - 0.5) * 0.22, 0.08 * length, (rand() - 0.5) * 0.22));
    const bCurve = new THREE.CatmullRomCurve3([origin, mid, tip]);
    const radialSegs = depth === 0 ? 7 : depth === 1 ? 5 : 4;
    const limb = new THREE.Mesh(
      buildTaperedTrunk(bCurve, radius, radius * 0.56, radialSegs, 4),
      mats.bark
    );
    limb.castShadow = castShadow && depth < 2;
    limb.receiveShadow = true;
    crown.add(limb);

    // Rich alpha-masked hanging vines & moss drapes trailing from primary limbs
    if (depth === 0 && rand() > 0.18) {
      const vine = new THREE.Mesh(vineGeo, mats.vine);
      vine.position.copy(mid);
      vine.rotation.y = rand() * Math.PI * 2;
      vine.scale.set(0.95 + rand() * 0.35, 1.05 + rand() * 0.55, 1.0);
      crown.add(vine);
    }

    if (depth >= 2) {
      // Terminal twig bursts into lush crossed alpha-masked flat leaf cards (zero blobby spheres!)
      const leafCount = 5;
      for (let c = 0; c < leafCount; c++) {
        const card = new THREE.Mesh(cardGeo, mats.leafCard);
        card.position.copy(tip).add(
          new THREE.Vector3((rand() - 0.5) * 1.05, (rand() - 0.25) * 0.72, (rand() - 0.5) * 1.05)
        );
        card.rotation.set(
          (c === 0 ? -Math.PI * 0.44 : (rand() - 0.5) * 0.95),
          (c / leafCount) * Math.PI * 2 + rand() * 0.65,
          (rand() - 0.5) * 0.5
        );
        const sc = 0.96 + rand() * 0.52;
        card.scale.setScalar(sc);
        card.castShadow = castShadow;
        crown.add(card);
      }
      return;
    }

    // Add a couple of inner foliage clusters on secondary forks for rich layered volume
    if (depth === 1) {
      for (let c = 0; c < 2; c++) {
        const innerCard = new THREE.Mesh(cardGeo, mats.leafCard);
        innerCard.position.copy(mid).add(
          new THREE.Vector3((rand() - 0.5) * 0.75, 0.25 + rand() * 0.4, (rand() - 0.5) * 0.75)
        );
        innerCard.rotation.set(
          -Math.PI * 0.38 + (rand() - 0.5) * 0.45,
          rand() * Math.PI * 2,
          (rand() - 0.5) * 0.4
        );
        innerCard.scale.setScalar(0.88 + rand() * 0.35);
        innerCard.castShadow = castShadow;
        crown.add(innerCard);
      }
    }

    // Fractal split: each branch forks into 2-3 smaller child branches
    const childCount = depth === 0 ? 2 + (rand() > 0.55 ? 1 : 0) : 2;
    const baseAz = Math.atan2(dir.z, dir.x);
    for (let i = 0; i < childCount; i++) {
      const spreadAngle = (i - (childCount - 1) * 0.5) * (depth === 0 ? 1.15 : 0.92) + (rand() - 0.5) * 0.42;
      const childAz = baseAz + spreadAngle;
      const childElev = depth === 0 ? 0.52 + rand() * 0.34 : 0.35 + rand() * 0.42;
      const childDir = new THREE.Vector3(
        Math.cos(childAz) * Math.cos(childElev),
        Math.sin(childElev),
        Math.sin(childAz) * Math.cos(childElev)
      ).normalize();
      growBranch(tip, childDir, length * (0.64 + rand() * 0.14), radius * 0.62, depth + 1);
    }
  };

  // Level 0: 3 to 4 primary forked branches radiating asymmetrically from trunk crown
  const primaryCount = 3 + (rand() > 0.5 ? 1 : 0);
  for (let i = 0; i < primaryCount; i++) {
    const az = (i / primaryCount) * Math.PI * 2 + seed * 0.7 + (rand() - 0.5) * 0.4;
    const elev = 0.55 + rand() * 0.25;
    const dir = new THREE.Vector3(
      Math.cos(az) * Math.cos(elev),
      Math.sin(elev),
      Math.sin(az) * Math.cos(elev)
    ).normalize();
    growBranch(
      new THREE.Vector3(0, -0.35 + rand() * 0.25, 0),
      dir,
      2.35 + rand() * 0.65,
      0.21,
      0
    );
  }

  // One upright central leader branch completing the natural canopy crown silhouette
  growBranch(
    new THREE.Vector3(0, 0.0, 0),
    new THREE.Vector3((rand() - 0.5) * 0.28, 0.95, (rand() - 0.5) * 0.28).normalize(),
    2.1,
    0.19,
    1
  );

  // Merge all recursive limbs, leaf cards, and vines into 3 draw calls (down from ~110!)
  mergeDirectMeshesByMaterial(crown);
  mergeDirectMeshesByMaterial(g);
  g.add(crown);
  return g;
}

/** Alpha-masked tropical fern rosette made from arched pinnate frond cards. */
export function buildFernCluster(mats: ModelMaterials, seed: number): THREE.Group {
  const g = new THREE.Group();
  const geo = getFernFrondGeo();
  const count = 6;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + seed * 0.6;
    const frond = new THREE.Mesh(geo, mats.fern);
    frond.rotation.order = 'YXZ';
    frond.rotation.y = a;
    frond.rotation.x = -0.32 + (i % 2) * 0.22;
    const sc = 0.85 + ((i * 37) % 10) * 0.045;
    frond.scale.setScalar(sc);
    g.add(frond);
  }
  mergeDirectMeshesByMaterial(g);
  return g;
}

/** Composite hanging brass/iron island lantern with HDR emissive core (for UnrealBloomPass) + halo sprite. */
export function buildLantern(mats: ModelMaterials): THREE.Group {
  const g = new THREE.Group();
  g.name = 'glowing_lantern';

  // Bail handle & chain link
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 6, 12), mats.lanternMetal);
  ring.position.y = 0.16;
  g.add(ring);

  // Beveled dark iron roof cap
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.14, 6), mats.lanternMetal);
  cap.position.y = 0.07;
  g.add(cap);

  // Emissive HDR amber glass cylinder (blooms through UnrealBloomPass!)
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.105, 0.28, 8), mats.lanternGlass);
  glass.position.y = -0.12;
  glass.name = 'lantern_core';
  g.add(glass);

  // Thin iron frame cage bars
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.32, 5), mats.lanternMetal);
    bar.position.set(Math.cos(a) * 0.13, -0.12, Math.sin(a) * 0.13);
    g.add(bar);
  }

  // Bottom plinth tray
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.07, 6), mats.lanternMetal);
  base.position.y = -0.29;
  g.add(base);

  // Soft additive corona sprite (ensures cozy glow even without post-processing)
  const halo = new THREE.Sprite(mats.lanternGlow);
  halo.position.y = -0.12;
  halo.scale.setScalar(1.95);
  halo.renderOrder = 6;
  g.add(halo);

  return g;
}

/**
 * Hero timber coastal deck with rich wood-grain planks, slatted railings
 * (casting PCSS contact-hardening soft shadows across the deck), mossy pilings,
 * corner posts, hanging HDR glowing lanterns, and flanking ferns.
 */
export function buildCoastalDeck(
  mats: ModelMaterials,
  width = 7.4,
  depth = 5.2,
  castShadow = true
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'coastal_timber_deck';
  const deckY = 1.05;

  // Weathered timber plank deck surface
  const deckSlab = new THREE.Mesh(new THREE.BoxGeometry(width, 0.22, depth), mats.wood);
  deckSlab.position.y = deckY;
  deckSlab.castShadow = castShadow;
  deckSlab.receiveShadow = true;
  g.add(deckSlab);

  // Support beams under deck
  for (const bz of [-depth * 0.42, 0, depth * 0.42]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(width + 0.18, 0.2, 0.22), mats.bark);
    beam.position.set(0, deckY - 0.19, bz);
    beam.castShadow = castShadow;
    beam.receiveShadow = true;
    g.add(beam);
  }

  // Tall corner & mid pilings anchored deeply into sloped sand/earth
  const postXs = [-width * 0.46, 0, width * 0.46];
  const postZs = [-depth * 0.46, depth * 0.46];
  for (const px of postXs) {
    for (const pz of postZs) {
      // Leave entry gap open on front-center (+Z)
      const isFrontCenter = pz > 0 && px === 0;
      if (isFrontCenter) continue;
      const isLanternPost = Math.abs(px) > 1.0 && pz > 0;
      const topH = isLanternPost ? deckY + 2.65 : deckY + 1.15;
      const bottomH = -2.2;
      const postH = topH - bottomH;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, postH, 8), mats.bark);
      post.position.set(px, bottomH + postH * 0.5, pz);
      post.castShadow = castShadow;
      post.receiveShadow = true;
      g.add(post);
    }
  }

  // Slatted wooden railings along Left, Right, and Back edges (designed specifically for crisp PCSS soft shadows!)
  const railH = 1.02;
  const railPostPositions: Array<{ x1: number; z1: number; x2: number; z2: number }> = [
    { x1: -width * 0.46, z1: -depth * 0.46, x2: width * 0.46, z2: -depth * 0.46 }, // Back
    { x1: -width * 0.46, z1: -depth * 0.46, x2: -width * 0.46, z2: depth * 0.46 }, // Left
    { x1: width * 0.46, z1: -depth * 0.46, x2: width * 0.46, z2: depth * 0.46 }, // Right
  ];
  for (const seg of railPostPositions) {
    const dx = seg.x2 - seg.x1;
    const dz = seg.z2 - seg.z1;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);

    // Top handrail + bottom rail
    for (const ry of [deckY + 0.24, deckY + railH]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, len), mats.woodLight);
      rail.position.set((seg.x1 + seg.x2) * 0.5, ry, (seg.z1 + seg.z2) * 0.5);
      rail.rotation.y = angle;
      rail.castShadow = castShadow;
      rail.receiveShadow = true;
      g.add(rail);
    }

    // Vertical slatted balusters casting dramatic soft striped shadows onto the deck planks!
    const slats = Math.max(4, Math.floor(len / 0.46));
    for (let s = 1; s < slats; s++) {
      const t = s / slats;
      const sx = seg.x1 + dx * t;
      const sz = seg.z1 + dz * t;
      const baluster = new THREE.Mesh(new THREE.BoxGeometry(0.08, railH - 0.18, 0.08), mats.woodLight);
      baluster.position.set(sx, deckY + 0.6, sz);
      baluster.castShadow = castShadow;
      baluster.receiveShadow = true;
      g.add(baluster);
    }
  }

  // Solid timber entry steps descending firmly into coastal sand on +Z side with side stringers
  for (let i = 0; i < 4; i++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 0.48), mats.wood);
    step.position.set(0, deckY - 0.24 - i * 0.27, depth * 0.5 + 0.22 + i * 0.42);
    step.castShadow = castShadow;
    step.receiveShadow = true;
    g.add(step);
  }
  for (const sx of [-0.98, 0.98]) {
    const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 2.35), mats.bark);
    stringer.position.set(sx, deckY - 0.72, depth * 0.5 + 0.85);
    stringer.rotation.x = 0.56;
    stringer.castShadow = castShadow;
    stringer.receiveShadow = true;
    g.add(stringer);
  }

  // Hanging brass/glass lanterns on the two front corner posts (return positions via userData for PointLights)
  const lanternWorldOffsets: THREE.Vector3[] = [];
  for (const sx of [-1, 1]) {
    const px = sx * width * 0.46;
    const pz = depth * 0.46;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.09, 0.09), mats.woodLight);
    arm.position.set(px - sx * 0.26, deckY + 2.48, pz);
    arm.castShadow = castShadow;
    g.add(arm);

    const lantern = buildLantern(mats);
    lantern.position.set(px - sx * 0.46, deckY + 2.26, pz);
    g.add(lantern);
    lanternWorldOffsets.push(new THREE.Vector3(px - sx * 0.46, deckY + 2.15, pz));
  }

  // Subtle decorative rope-bound crate on corner & fern tufts tucked against pilings
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.78, 0.95), mats.wood);
  crate.position.set(-width * 0.28, deckY + 0.5, -depth * 0.22);
  crate.rotation.y = 0.22;
  crate.castShadow = castShadow;
  crate.receiveShadow = true;
  g.add(crate);

  for (const [fx, fz, sd] of [
    [-width * 0.5 - 0.55, depth * 0.25, 1.3],
    [width * 0.5 + 0.55, -depth * 0.25, 2.7],
    [width * 0.35, -depth * 0.55, 4.1],
  ]) {
    const fern = buildFernCluster(mats, sd);
    fern.position.set(fx, -0.05, fz);
    g.add(fern);
  }

  // Collapse deck planks, beams, pilings, balusters, rails, and steps into 3 draw calls!
  mergeDirectMeshesByMaterial(g);
  g.userData.lanternOffsets = lanternWorldOffsets;
  return g;
}

export function buildResourceMesh(res: ResourceState, mats: ModelMaterials, castShadow: boolean): THREE.Group {
  const g = new THREE.Group();
  g.userData.resourceId = res.id;
  g.userData.kind = res.kind;
  const seed = res.x * 0.31 + res.z * 0.17;

  switch (res.kind) {
    case 'palm_tree':
      g.add(buildPalmTree(mats, seed, castShadow));
      break;
    case 'banana_tree':
      g.add(buildBananaTree(mats, seed, castShadow));
      break;
    case 'jungle_tree':
      g.add(buildJungleTree(mats, seed, castShadow));
      break;
    case 'rock_node': {
      const main = new THREE.Mesh(getOrganicRockGeo(seed * 10), mats.rock);
      main.position.y = 0.42;
      main.scale.set(1.48, 0.92, 1.2);
      main.rotation.set(0.14, res.rotY, 0.08);
      main.castShadow = castShadow;
      main.receiveShadow = true;
      g.add(main);
      const sub = new THREE.Mesh(getOrganicRockGeo(seed * 10 + 1), mats.rockDark);
      sub.position.set(0.92, 0.18, 0.38);
      sub.scale.set(0.76, 0.56, 0.68);
      sub.castShadow = castShadow;
      sub.receiveShadow = true;
      g.add(sub);
      // Soft velvety moss cushion hugging upper faces of inland shaded boulders (not dry beach sand)
      if (res.y > 2.8 && Math.sin(seed * 7.3) > -0.2) {
        const mossCap = new THREE.Mesh(getOrganicRockGeo(seed * 3 + 2), mats.moss);
        mossCap.position.set(-0.08, 0.78, 0.04);
        mossCap.scale.set(1.06, 0.26, 0.9);
        mossCap.rotation.set(0.14, res.rotY, 0.08);
        mossCap.receiveShadow = true;
        g.add(mossCap);
      }
      addContactShadow(g, mats, 1.85);
      break;
    }
    case 'iron_ore': {
      const base = new THREE.Mesh(getOrganicRockGeo(1), mats.rockDark);
      base.position.y = 0.56;
      base.scale.set(1.25, 0.88, 1.1);
      base.castShadow = castShadow;
      base.receiveShadow = true;
      g.add(base);
      for (let i = 0; i < 4; i++) {
        const vein = new THREE.Mesh(getOrganicRockGeo(i + 2), mats.ironOre);
        vein.position.set(Math.cos(i * 1.6) * 0.65, 0.72 + (i % 2) * 0.25, Math.sin(i * 1.6) * 0.56);
        vein.scale.setScalar(0.32);
        vein.rotation.set(i, i * 0.7, 0.2);
        g.add(vein);
      }
      addContactShadow(g, mats, 1.45);
      break;
    }
    case 'coal': {
      const base = new THREE.Mesh(getOrganicRockGeo(2), mats.rockDark);
      base.position.y = 0.48;
      base.scale.set(1.18, 0.78, 1.06);
      base.castShadow = castShadow;
      g.add(base);
      for (let i = 0; i < 4; i++) {
        const lump = new THREE.Mesh(getOrganicRockGeo(i), mats.coal);
        lump.position.set(Math.cos(i * 1.8) * 0.52, 0.58 + (i % 2) * 0.22, Math.sin(i * 1.8) * 0.46);
        lump.scale.setScalar(0.3);
        g.add(lump);
      }
      addContactShadow(g, mats, 1.35);
      break;
    }
    case 'clay': {
      for (let i = 0; i < 3; i++) {
        const mound = new THREE.Mesh(getOrganicRockGeo(i + 1), mats.clay);
        mound.position.set((i - 1) * 0.38, 0.2, (i % 2) * 0.24);
        mound.scale.set(0.58 - i * 0.08, 0.32, 0.52);
        g.add(mound);
      }
      break;
    }
    case 'stick': {
      for (let i = 0; i < 2; i++) {
        const s = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.3, 6), mats.bark);
        s.rotation.z = Math.PI / 2 - 0.1;
        s.rotation.y = i * 0.8 + 0.3;
        s.position.set(0, 0.07 + i * 0.05, 0);
        g.add(s);
      }
      break;
    }
    case 'driftwood': {
      const logCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.35, 0.18, 0.08),
        new THREE.Vector3(-0.3, 0.24, -0.05),
        new THREE.Vector3(0.65, 0.2, 0.06),
        new THREE.Vector3(1.38, 0.16, -0.04),
      ]);
      const log = new THREE.Mesh(buildTaperedTrunk(logCurve, 0.24, 0.15, 8, 8), mats.palmBark);
      log.castShadow = castShadow;
      log.receiveShadow = true;
      g.add(log);
      const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 0.72, 6), mats.palmBark);
      stub.position.set(0.5, 0.42, 0.18);
      stub.rotation.x = 0.65;
      g.add(stub);
      addContactShadow(g, mats, 1.3);
      break;
    }
    case 'stone':
    case 'flint': {
      const mat = res.kind === 'flint' ? mats.rockDark : mats.rock;
      for (let i = 0; i < 2; i++) {
        const rock = new THREE.Mesh(getOrganicRockGeo(i + 2), mat);
        rock.position.set(i * 0.32 - 0.12, 0.16, i * 0.16);
        rock.scale.set(0.36 - i * 0.08, 0.22, 0.28);
        g.add(rock);
      }
      break;
    }
    case 'fiber': {
      const leafGeo = getBananaLeafGeo();
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const blade = new THREE.Mesh(leafGeo, mats.bananaLeaf);
        blade.scale.set(0.28, 0.38, 0.38);
        blade.rotation.order = 'YXZ';
        blade.rotation.y = a;
        blade.rotation.x = -0.62;
        blade.position.y = 0.05;
        g.add(blade);
      }
      break;
    }
    case 'coconut_ground': {
      const nutGeo = new THREE.SphereGeometry(0.22, 9, 8);
      for (let i = 0; i < 2; i++) {
        const nut = new THREE.Mesh(nutGeo, mats.coconut);
        nut.scale.set(0.95, 1.12, 0.95);
        nut.position.set(i * 0.38 - 0.16, 0.2, i * 0.15);
        g.add(nut);
      }
      break;
    }
    case 'berries': {
      const bush = new THREE.Mesh(getOrganicCanopyGeo(0), mats.jungleLeaf);
      bush.position.y = 0.44;
      bush.scale.set(0.86, 0.68, 0.8);
      bush.castShadow = castShadow;
      bush.receiveShadow = true;
      g.add(bush);
      const sprig = new THREE.Mesh(getLeafCardGeo(), mats.leafCard);
      sprig.position.set(0, 0.62, 0);
      sprig.scale.setScalar(0.68);
      sprig.rotation.x = -0.45;
      g.add(sprig);
      const bGeo = new THREE.SphereGeometry(0.075, 7, 6);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const b = new THREE.Mesh(bGeo, mats.berry);
        b.position.set(Math.cos(a) * 0.6, 0.52 + (i % 2) * 0.2, Math.sin(a) * 0.56);
        g.add(b);
      }
      addContactShadow(g, mats, 1.0);
      break;
    }
    case 'mushroom': {
      for (let i = 0; i < 3; i++) {
        const sc = 0.75 + i * 0.22;
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.055 * sc, 0.08 * sc, 0.3 * sc, 7), mats.mushroomStem);
        stem.position.set((i - 1) * 0.25, 0.14 * sc, (i % 2) * 0.18);
        g.add(stem);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.24 * sc, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.55), mats.mushroomCap);
        cap.scale.set(1, 0.7, 1);
        cap.position.set((i - 1) * 0.25, 0.26 * sc, (i % 2) * 0.18);
        g.add(cap);
      }
      break;
    }
    case 'seashell': {
      const sh = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.36, 9), mats.shell);
      sh.rotation.z = Math.PI / 2.2;
      sh.position.y = 0.12;
      g.add(sh);
      break;
    }
    case 'crate': {
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 1.1), mats.wood);
      box.position.y = 0.45;
      box.castShadow = castShadow;
      box.receiveShadow = true;
      g.add(box);
      const strap = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.12, 1.15), mats.rope);
      strap.position.y = 0.45;
      g.add(strap);
      addContactShadow(g, mats, 0.95);
      break;
    }
    case 'barrel': {
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.44, 1.08, 12), mats.wood);
      br.position.y = 0.54;
      br.castShadow = castShadow;
      br.receiveShadow = true;
      g.add(br);
      for (const hy of [0.22, 0.86]) {
        const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.032, 6, 14), mats.metal);
        hoop.rotation.x = Math.PI / 2;
        hoop.position.y = hy;
        g.add(hoop);
      }
      addContactShadow(g, mats, 0.75);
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
  const bow = new THREE.Mesh(new THREE.ConeGeometry(2.95, 5.4, 6), mats.wood);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.y = Math.PI / 6;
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
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 11.5, 10), mats.palmBark);
  mast.position.set(0, 6.2, -0.5);
  mast.rotation.z = -0.08;
  mast.castShadow = true;
  hull.add(mast);

  // Yardarm + curved billowing tattered sail
  const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 6.2, 8), mats.woodLight);
  yard.rotation.z = Math.PI / 2 + 0.12;
  yard.position.set(0.2, 9.1, -0.3);
  hull.add(yard);

  const sailGeo = new THREE.PlaneGeometry(5.2, 3.6, 8, 6);
  const sPos = sailGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sPos.count; i++) {
    const sx = sPos.getX(i);
    const sy = sPos.getY(i);
    sPos.setZ(i, Math.cos((sx / 2.6) * Math.PI * 0.5) * Math.cos((sy / 1.8) * Math.PI * 0.5) * 0.55);
  }
  sailGeo.computeVertexNormals();
  const sail = new THREE.Mesh(sailGeo, mats.canvas);
  sail.position.set(0.2, 7.4, 0.15);
  sail.rotation.z = 0.1;
  sail.rotation.y = 0.12;
  hull.add(sail);

  // Crow's nest
  const nest = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.6, 0.55, 10), mats.wood);
  nest.position.set(-0.3, 10.6, -0.5);
  hull.add(nest);

  g.add(hull);
  return g;
}

// Landmark: Abandoned Campsite
export function buildAbandonedCamp(mats: ModelMaterials): THREE.Group {
  const g = new THREE.Group();
  g.name = 'landmark_camp';

  const tent = new THREE.Mesh(new THREE.ConeGeometry(2.6, 2.2, 4), mats.canvas);
  tent.position.set(-1.6, 1.05, -0.8);
  tent.rotation.y = Math.PI / 4 + 0.3;
  tent.scale.set(1.2, 1.0, 0.9);
  tent.castShadow = true;
  tent.receiveShadow = true;
  g.add(tent);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 3.1, 7), mats.woodLight);
  pole.position.set(-1.6, 1.4, -0.8);
  pole.rotation.z = Math.PI / 2;
  g.add(pole);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const st = new THREE.Mesh(getOrganicRockGeo(i), mats.rockDark);
    st.position.set(1.2 + Math.cos(a) * 0.72, 0.13, 0.9 + Math.sin(a) * 0.72);
    st.scale.set(0.24, 0.18, 0.22);
    g.add(st);
  }
  const ash = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.08, 12), mats.coal);
  ash.position.set(1.2, 0.04, 0.9);
  g.add(ash);

  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 2.5, 9), mats.bark);
  log.rotation.z = Math.PI / 2;
  log.rotation.y = 0.4;
  log.position.set(2.3, 0.22, -0.7);
  log.castShadow = true;
  log.receiveShadow = true;
  g.add(log);

  addContactShadow(g, mats, 3.4);
  return g;
}

// Landmark: Echo Cavern organic basalt rock arch
export function buildCaveArch(mats: ModelMaterials): THREE.Group {
  const g = new THREE.Group();
  g.name = 'landmark_cave';

  const left = new THREE.Mesh(getOrganicRockGeo(0), mats.rockDark);
  left.position.set(-3.4, 2.3, 0);
  left.scale.set(3.6, 5.2, 4.6);
  left.castShadow = true;
  left.receiveShadow = true;
  g.add(left);

  const right = new THREE.Mesh(getOrganicRockGeo(1), mats.rockDark);
  right.position.set(3.4, 2.2, 0);
  right.scale.set(3.5, 4.9, 4.5);
  right.castShadow = true;
  right.receiveShadow = true;
  g.add(right);

  const roof = new THREE.Mesh(getOrganicRockGeo(2), mats.rock);
  roof.position.set(0, 5.4, -0.5);
  roof.scale.set(6.9, 3.0, 5.1);
  roof.castShadow = true;
  roof.receiveShadow = true;
  g.add(roof);

  const back = new THREE.Mesh(new THREE.BoxGeometry(7.2, 5.2, 1.2), mats.coal);
  back.position.set(0, 2.4, -3.1);
  g.add(back);

  for (let i = 0; i < 3; i++) {
    const ore = new THREE.Mesh(getOrganicRockGeo(i + 1), mats.ironOre);
    ore.position.set(-1.6 + i * 1.6, 0.9 + (i % 2) * 0.5, -1.7);
    ore.scale.setScalar(0.5);
    g.add(ore);
  }

  // Alpha-masked cascading vines & moss cushions dressing Echo Cavern entrance
  const vineGeo = getVineCardGeo();
  for (const vx of [-2.4, -0.6, 1.9]) {
    const v = new THREE.Mesh(vineGeo, mats.vine);
    v.position.set(vx, 5.2, 2.3);
    v.scale.set(1.45, 1.35, 1.0);
    g.add(v);
  }
  const caveMoss = new THREE.Mesh(getOrganicRockGeo(3), mats.moss);
  caveMoss.position.set(-0.8, 6.9, 0.8);
  caveMoss.scale.set(4.1, 0.5, 2.6);
  g.add(caveMoss);

  addContactShadow(g, mats, 6.2);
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
        const stone = new THREE.Mesh(getOrganicRockGeo(i), mats.rock);
        stone.position.set(Math.cos(a) * 0.78, 0.13, Math.sin(a) * 0.78);
        stone.scale.set(0.24, 0.17, 0.22);
        g.add(stone);
      }
      for (let i = 0; i < 3; i++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.05, 8), mats.bark);
        log.position.y = 0.24;
        log.rotation.z = Math.PI / 2 - 0.35;
        log.rotation.y = (i / 3) * Math.PI * 2;
        g.add(log);
      }
      const ember = new THREE.Mesh(getOrganicRockGeo(0), mats.ember);
      ember.position.y = 0.14;
      ember.scale.set(0.42, 0.15, 0.42);
      g.add(ember);

      const flameGroup = new THREE.Group();
      flameGroup.name = 'flame';
      flameGroup.position.y = 0.22;
      const f1 = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.85, 7), mats.flame);
      f1.position.y = 0.38;
      flameGroup.add(f1);
      const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.58, 7), new THREE.MeshBasicMaterial({ color: '#ffdf6b' }));
      f2.position.set(0.06, 0.28, 0.04);
      flameGroup.add(f2);
      g.add(flameGroup);
      break;
    }
    case 'shelter': {
      for (const sx of [-1.7, 1.7]) {
        for (const sz of [-1.5, 1.5]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.2, 8), mats.bark);
          post.position.set(sx, 1.1, sz);
          post.castShadow = castShadow;
          g.add(post);
        }
      }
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
      const mat = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.1, 2.7), mats.wood);
      mat.position.y = 0.05;
      mat.receiveShadow = true;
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
          const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.45, 8), mats.bark);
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
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 2.6, 8), mats.bark);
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
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.2, 7), mats.bark);
        leg.position.set(Math.cos(a) * 0.62, 0.6, Math.sin(a) * 0.62);
        g.add(leg);
      }
      const funnel = new THREE.Mesh(new THREE.ConeGeometry(1.05, 0.68, 12, 1, true), mats.bananaLeaf);
      funnel.rotation.x = Math.PI;
      funnel.position.y = 1.48;
      g.add(funnel);
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.46, 12), mats.clay);
      basin.position.y = 0.3;
      g.add(basin);
      const pool = new THREE.Mesh(new THREE.CircleGeometry(0.36, 12), mats.water);
      pool.rotation.x = -Math.PI / 2;
      pool.position.y = 0.54;
      g.add(pool);
      break;
    }
    case 'fence': {
      for (const sx of [-1.2, 0, 1.2]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.15, 7), mats.bark);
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
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 5.4, 8), mats.bark);
          post.position.set(sx, 2.7, sz);
          post.castShadow = castShadow;
          g.add(post);
        }
      }
      const platform = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.24, 3.2), mats.wood);
      platform.position.y = 3.6;
      platform.castShadow = castShadow;
      platform.receiveShadow = true;
      g.add(platform);
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 0.12), mats.woodLight);
      topRail.position.set(0, 4.46, 1.54);
      topRail.castShadow = castShadow;
      g.add(topRail);
      for (let s = -3; s <= 3; s++) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.78, 0.08), mats.woodLight);
        slat.position.set(s * 0.42, 4.05, 1.54);
        slat.castShadow = castShadow;
        g.add(slat);
      }
      const towerLantern = buildLantern(mats);
      towerLantern.position.set(1.35, 5.15, 1.35);
      g.add(towerLantern);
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

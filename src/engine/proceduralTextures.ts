import * as THREE from 'three';

export interface ProceduralTextureSet {
  terrainDetail: THREE.CanvasTexture;
  terrainBump: THREE.CanvasTexture;
  terrainRoughness: THREE.CanvasTexture;
  canopyAlbedo: THREE.CanvasTexture;
  canopyBump: THREE.CanvasTexture;
  rockAlbedo: THREE.CanvasTexture;
  rockBump: THREE.CanvasTexture;
  rockDisplacement: THREE.CanvasTexture;
  rockNormal: THREE.CanvasTexture;
  cliffAlbedo: THREE.CanvasTexture;
  cliffDisplacement: THREE.CanvasTexture;
  cliffNormal: THREE.CanvasTexture;
  barkAlbedo: THREE.CanvasTexture;
  barkBump: THREE.CanvasTexture;
  barkNormal: THREE.CanvasTexture;
  palmBarkAlbedo: THREE.CanvasTexture;
  palmBarkBump: THREE.CanvasTexture;
  woodAlbedo: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  woodNormal: THREE.CanvasTexture;
  mossAlbedo: THREE.CanvasTexture;
  mossBump: THREE.CanvasTexture;
  mossNormal: THREE.CanvasTexture;
  thatchAlbedo: THREE.CanvasTexture;
  thatchBump: THREE.CanvasTexture;
  palmFrondMap: THREE.CanvasTexture;
  bananaLeafMap: THREE.CanvasTexture;
  grassBladeMap: THREE.CanvasTexture;
  leafCardMap: THREE.CanvasTexture;
  fernFrondMap: THREE.CanvasTexture;
  vineCardMap: THREE.CanvasTexture;
  waterFlowMap: THREE.CanvasTexture;
  dropletSprite: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  softPuff: THREE.CanvasTexture;
  cloudPuff: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h = w): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Fast tileable integer hash returning [0, 1)
function tileHash(x: number, y: number, period: number, seed: number): number {
  const px = ((x % period) + period) % period;
  const py = ((y % period) + period) % period;
  let h = (px * 374761393 + py * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >> 13)) * 1274126177) | 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function tileNoise(u: number, v: number, period: number, seed: number): number {
  const x = u * period;
  const y = v * period;
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const sx = xf * xf * (3 - 2 * xf);
  const sy = yf * yf * (3 - 2 * yf);
  const n00 = tileHash(xi, yi, period, seed);
  const n10 = tileHash(xi + 1, yi, period, seed);
  const n01 = tileHash(xi, yi + 1, period, seed);
  const n11 = tileHash(xi + 1, yi + 1, period, seed);
  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

function tileFbm(u: number, v: number, basePeriod: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let p = basePeriod;
  for (let i = 0; i < octaves; i++) {
    sum += tileNoise(u, v, p, seed + i * 31) * amp;
    norm += amp;
    amp *= 0.5;
    p *= 2;
  }
  return sum / norm;
}

// Tileable Worley (Voronoi) edge distance for sharp tectonic rock cracks (0 = crack line, 1 = plate center)
function tileWorleyCrack(u: number, v: number, cells: number, seed: number, yScale = 1): { edge: number; cellId: number } {
  const x = u * cells;
  const y = v * cells * yScale;
  const px = cells;
  const py = Math.max(1, Math.round(cells * yScale));
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  let d1 = 999;
  let d2 = 999;
  let bestId = 0;
  for (let oy = -1; oy <= 1; oy++) {
    for (let ox = -1; ox <= 1; ox++) {
      const cx = xi + ox;
      const cy = yi + oy;
      const rx = tileHash(cx, cy, px, seed);
      const ry = tileHash(cx, cy, py, seed + 137);
      const fx = cx + 0.14 + rx * 0.72;
      const fy = cy + 0.14 + ry * 0.72;
      const dx = fx - x;
      const dy = fy - y;
      const dist = Math.hypot(dx, dy);
      if (dist < d1) {
        d2 = d1;
        d1 = dist;
        bestId = tileHash(cx, cy, px + py, seed + 911);
      } else if (dist < d2) {
        d2 = dist;
      }
    }
  }
  return { edge: Math.max(0, Math.min(1, d2 - d1)), cellId: bestId };
}

// Convert a tileable scalar height array [0..1] into a tangent-space normal map canvas
function buildNormalCanvas(height: Float32Array, size: number, strength: number): HTMLCanvasElement {
  const [nCanvas, nCtx] = makeCanvas(size);
  const img = nCtx.createImageData(size, size);
  const sample = (x: number, y: number) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return height[wy * size + wx];
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Sobel filter for crisp bevel edges on rock fractures
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);
      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const nx = -dX;
      const ny = dY;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.floor((nx * invLen * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.floor((ny * invLen * 0.5 + 0.5) * 255);
      img.data[idx + 2] = Math.floor((nz * invLen * 0.5 + 0.5) * 255);
      img.data[idx + 3] = 255;
    }
  }
  nCtx.putImageData(img, 0, 0);
  return nCanvas;
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
  clamp = false
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const rng = makeSeededRng(2026);
  const created: THREE.CanvasTexture[] = [];
  const reg = (t: THREE.CanvasTexture) => {
    created.push(t);
    return t;
  };

  // 1. Seamless terrain detail albedo + micro-relief bump + roughness variation
  const tbSize = 256;
  const [tdCanvas, tdCtx] = makeCanvas(tbSize);
  const [tbCanvas, tbCtx] = makeCanvas(tbSize);
  const [trCanvas, trCtx] = makeCanvas(tbSize);
  const tdImg = tdCtx.createImageData(tbSize, tbSize);
  const tbImg = tbCtx.createImageData(tbSize, tbSize);
  const trImg = trCtx.createImageData(tbSize, tbSize);
  for (let y = 0; y < tbSize; y++) {
    const v = y / tbSize;
    for (let x = 0; x < tbSize; x++) {
      const u = x / tbSize;
      const n1 = tileFbm(u, v, 8, 4, 11);
      const n2 = tileFbm(u, v, 24, 2, 37);
      const speck = tileNoise(u, v, 64, 53);
      const grain = n1 * 0.56 + n2 * 0.28 + speck * 0.16;
      // Neutral-bright detail albedo multiplies cleanly with biome vertex colors!
      const dl = Math.max(0, Math.min(255, Math.floor(194 + grain * 60)));
      const bv = Math.max(0, Math.min(255, Math.floor(grain * 255)));
      const rv = Math.max(0, Math.min(255, Math.floor((0.84 + grain * 0.14) * 255)));
      const idx = (y * tbSize + x) * 4;
      tdImg.data[idx] = Math.min(255, dl + (speck > 0.85 ? 8 : -2));
      tdImg.data[idx + 1] = dl;
      tdImg.data[idx + 2] = Math.max(0, dl - 6);
      tdImg.data[idx + 3] = 255;
      tbImg.data[idx] = tbImg.data[idx + 1] = tbImg.data[idx + 2] = bv;
      tbImg.data[idx + 3] = 255;
      trImg.data[idx] = trImg.data[idx + 1] = trImg.data[idx + 2] = rv;
      trImg.data[idx + 3] = 255;
    }
  }
  tdCtx.putImageData(tdImg, 0, 0);
  tbCtx.putImageData(tbImg, 0, 0);
  trCtx.putImageData(trImg, 0, 0);
  const terrainDetail = reg(configureTexture(tdCanvas, true, maxAnisotropy, 28, 28));
  const terrainBump = reg(configureTexture(tbCanvas, false, maxAnisotropy, 28, 28));
  const terrainRoughness = reg(configureTexture(trCanvas, false, maxAnisotropy, 18, 18));

  // 1b. Dappled leafy canopy albedo + bump (breaks up smooth jungle tree lobes)
  const [caCanvas, caCtx] = makeCanvas(256);
  const [cbCanvas, cbCtx] = makeCanvas(256);
  caCtx.fillStyle = '#335d28';
  caCtx.fillRect(0, 0, 256, 256);
  cbCtx.fillStyle = '#555555';
  cbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const lx = rng() * 256;
    const ly = rng() * 256;
    const lr = 7 + rng() * 14;
    const tone = 0.72 + rng() * 0.56;
    const r = Math.min(255, Math.floor(62 * tone));
    const g = Math.min(255, Math.floor(116 * tone));
    const b = Math.min(255, Math.floor(42 * tone));
    const ang = rng() * Math.PI * 2;
    for (const ox of [-256, 0, 256]) {
      for (const oy of [-256, 0, 256]) {
        if (lx + ox < -24 || lx + ox > 280 || ly + oy < -24 || ly + oy > 280) continue;
        caCtx.save();
        caCtx.translate(lx + ox, ly + oy);
        caCtx.rotate(ang);
        caCtx.fillStyle = `rgb(${r},${g},${b})`;
        caCtx.beginPath();
        caCtx.ellipse(0, 0, lr * 1.15, lr * 0.65, 0, 0, Math.PI * 2);
        caCtx.fill();
        caCtx.restore();

        const bv = Math.floor(100 + tone * 100);
        cbCtx.save();
        cbCtx.translate(lx + ox, ly + oy);
        cbCtx.rotate(ang);
        cbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
        cbCtx.beginPath();
        cbCtx.ellipse(0, 0, lr * 1.1, lr * 0.6, 0, 0, Math.PI * 2);
        cbCtx.fill();
        cbCtx.restore();
      }
    }
  }
  const canopyAlbedo = reg(configureTexture(caCanvas, true, maxAnisotropy, 2, 2));
  const canopyBump = reg(configureTexture(cbCanvas, false, maxAnisotropy, 2, 2));

  // 2. Cracked volcanic granite & coastal rock PBR (albedo + displacement + tangent normal)
  const rSize = 256;
  const [raCanvas, raCtx] = makeCanvas(rSize);
  const [rdCanvas, rdCtx] = makeCanvas(rSize);
  const raImg = raCtx.createImageData(rSize, rSize);
  const rdImg = rdCtx.createImageData(rSize, rSize);
  const rockHeights = new Float32Array(rSize * rSize);
  for (let y = 0; y < rSize; y++) {
    const v = y / rSize;
    for (let x = 0; x < rSize; x++) {
      const u = x / rSize;
      // Stronger organic domain warp breaks up any regular polygon/shell look
      const wu = u + (tileFbm(u, v, 4, 4, 17) - 0.5) * 0.16;
      const wv = v + (tileFbm(u, v, 4, 4, 43) - 0.5) * 0.16;
      const c1 = tileWorleyCrack(wu, wv, 4, 109);
      const c2 = tileWorleyCrack(wu + 0.31, wv - 0.19, 9, 227);
      // Narrow, crisp natural hairline fractures (high multiplier = thinner sharper crack!)
      const deepCrack = Math.min(1, Math.pow(Math.min(1, c1.edge * 10.5), 0.55));
      const fineCrack = Math.min(1, Math.pow(Math.min(1, c2.edge * 13.0), 0.6));
      const plateTilt = (c1.cellId - 0.5) * 0.18;

      const macro = tileFbm(u, v, 4, 4, 101);
      const mid = tileFbm(u, v, 10, 3, 197);
      const fine = tileNoise(u, v, 48, 211);
      const moss = Math.max(0, Math.min(1, (tileFbm(u, v, 5, 3, 409) - 0.58) * 3.8));
      const warm = tileFbm(u, v, 6, 2, 509);

      // Heightmap: recessed narrow cracks, faceted stone faces, organic macro bump
      const hRaw =
        0.5 +
        plateTilt +
        (macro - 0.5) * 0.32 +
        (mid - 0.5) * 0.18 +
        (fine - 0.5) * 0.08;
      const h = Math.max(
        0,
        Math.min(1, hRaw * (0.36 + deepCrack * 0.64) * (0.76 + fineCrack * 0.24))
      );
      rockHeights[y * rSize + x] = h;

      // Natural ambient occlusion — crisp inside fissures without heavy cartoon outlines
      const ao = (0.48 + deepCrack * 0.52) * (0.82 + fineCrack * 0.18);
      const shade = (0.68 + macro * 0.26 + plateTilt * 0.22 + (fine - 0.5) * 0.12) * ao;
      let r = (146 + warm * 22) * shade;
      let g = (143 + warm * 14) * shade;
      let b = (138 + (1 - warm) * 10) * shade;
      const mossAmt = moss * (1 - deepCrack * 0.35) * 0.34;
      r = r * (1 - mossAmt) + 78 * mossAmt;
      g = g * (1 - mossAmt) + 104 * mossAmt;
      b = b * (1 - mossAmt) + 60 * mossAmt;

      const idx = (y * rSize + x) * 4;
      raImg.data[idx] = Math.max(0, Math.min(255, Math.floor(r)));
      raImg.data[idx + 1] = Math.max(0, Math.min(255, Math.floor(g)));
      raImg.data[idx + 2] = Math.max(0, Math.min(255, Math.floor(b)));
      raImg.data[idx + 3] = 255;

      const hv = Math.max(0, Math.min(255, Math.floor(h * 255)));
      rdImg.data[idx] = rdImg.data[idx + 1] = rdImg.data[idx + 2] = hv;
      rdImg.data[idx + 3] = 255;
    }
  }
  raCtx.putImageData(raImg, 0, 0);
  rdCtx.putImageData(rdImg, 0, 0);
  const rnCanvas = buildNormalCanvas(rockHeights, rSize, 2.5);
  // Integer repeat (1, 1) prevents tiny repeating tiles and keeps seams 100% watertight
  const rockAlbedo = reg(configureTexture(raCanvas, true, maxAnisotropy, 1, 1));
  const rockDisplacement = reg(configureTexture(rdCanvas, false, maxAnisotropy, 1, 1));
  const rockBump = rockDisplacement;
  const rockNormal = reg(configureTexture(rnCanvas, false, maxAnisotropy, 1, 1));

  // 2b. Dedicated Geological Cracked Cliff Rock PBR (warped strata + angular vertical fissures)
  const cSize = 512;
  const [cfCanvas, cfCtx] = makeCanvas(cSize);
  const [cfdCanvas, cfdCtx] = makeCanvas(cSize);
  const cfImg = cfCtx.createImageData(cSize, cSize);
  const cfdImg = cfdCtx.createImageData(cSize, cSize);
  const cliffHeights = new Float32Array(cSize * cSize);
  for (let y = 0; y < cSize; y++) {
    const v = y / cSize;
    for (let x = 0; x < cSize; x++) {
      const u = x / cSize;
      // Strong geological warp keeps cliff strata jagged and non-repeating
      const wu = u + (tileFbm(u, v, 3, 4, 601) - 0.5) * 0.16;
      const wv = v + (tileFbm(u, v, 3, 4, 619) - 0.5) * 0.14;

      // Irregular angled bedding strata (not horizontal brick rows)
      const strataWarp = tileFbm(u, v, 3, 3, 641) * 1.45;
      const strataWave = Math.sin((wv * 3.0 + wu * 0.35 + strataWarp) * Math.PI * 2) * 0.5 + 0.5;
      const shelf = Math.pow(strataWave, 0.78);

      // Multi-scale irregular tectonic fractures
      const crackMajor = tileWorleyCrack(wu, wv, 4, 709, 1.0);
      const crackMinor = tileWorleyCrack(wu + 0.37, wv - 0.21, 9, 757, 1.0);

      const m1 = Math.min(1, Math.pow(Math.min(1, crackMajor.edge * 9.0), 0.55));
      const m2 = Math.min(1, Math.pow(Math.min(1, crackMinor.edge * 12.0), 0.62));
      const plateOffset = (crackMajor.cellId - 0.5) * 0.28;
      const macro = tileFbm(u, v, 5, 4, 811);
      const grain = tileFbm(u, v, 16, 3, 829);
      const micro = tileNoise(u, v, 64, 853);

      const hBase =
        0.44 +
        shelf * 0.16 +
        plateOffset +
        (macro - 0.5) * 0.32 +
        (grain - 0.5) * 0.16 +
        (micro - 0.5) * 0.05;
      const h = Math.max(
        0,
        Math.min(1, hBase * (0.3 + m1 * 0.7) * (0.72 + m2 * 0.28))
      );
      cliffHeights[y * cSize + x] = h;

      // Natural rock shading with iron/volcanic variation & lichen patches
      const ao = (0.42 + m1 * 0.58) * (0.78 + m2 * 0.22);
      const tone = (0.68 + shelf * 0.14 + (macro - 0.5) * 0.26 + plateOffset * 0.22 + (grain - 0.5) * 0.14) * ao;
      const ironBand = Math.max(0, Math.sin(wv * Math.PI * 5.0 + strataWarp * 2.1));
      const mossLedge = Math.max(0, Math.min(1, (tileFbm(u, v, 5, 3, 877) - 0.6) * 3.4)) * m1;

      let r = (132 + ironBand * 22) * tone;
      let g = (129 + ironBand * 12) * tone;
      let b = (124 - ironBand * 4) * tone;
      r = r * (1 - mossLedge * 0.3) + 74 * mossLedge * 0.3;
      g = g * (1 - mossLedge * 0.3) + 102 * mossLedge * 0.3;
      b = b * (1 - mossLedge * 0.3) + 54 * mossLedge * 0.3;

      const idx = (y * cSize + x) * 4;
      cfImg.data[idx] = Math.max(0, Math.min(255, Math.floor(r)));
      cfImg.data[idx + 1] = Math.max(0, Math.min(255, Math.floor(g)));
      cfImg.data[idx + 2] = Math.max(0, Math.min(255, Math.floor(b)));
      cfImg.data[idx + 3] = 255;

      const hv = Math.max(0, Math.min(255, Math.floor(h * 255)));
      cfdImg.data[idx] = cfdImg.data[idx + 1] = cfdImg.data[idx + 2] = hv;
      cfdImg.data[idx + 3] = 255;
    }
  }
  cfCtx.putImageData(cfImg, 0, 0);
  cfdCtx.putImageData(cfdImg, 0, 0);
  const cfnCanvas = buildNormalCanvas(cliffHeights, cSize, 3.2);
  const cliffAlbedo = reg(configureTexture(cfCanvas, true, maxAnisotropy, 1, 1));
  const cliffDisplacement = reg(configureTexture(cfdCanvas, false, maxAnisotropy, 1, 1));
  const cliffNormal = reg(configureTexture(cfnCanvas, false, maxAnisotropy, 1, 1));

  // 3. Hardwood tropical bark PBR (albedo + bump + tangent normal + creeping moss)
  const bSize = 256;
  const [baCanvas, baCtx] = makeCanvas(bSize);
  const [bbCanvas, bbCtx] = makeCanvas(bSize);
  const baImg = baCtx.createImageData(bSize, bSize);
  const bbImg = bbCtx.createImageData(bSize, bSize);
  const barkHeights = new Float32Array(bSize * bSize);
  for (let y = 0; y < bSize; y++) {
    const v = y / bSize;
    for (let x = 0; x < bSize; x++) {
      const u = x / bSize;
      const warp = tileFbm(u, v, 4, 3, 71) * 0.12;
      const ridge = Math.sin((u + warp) * 14 * Math.PI * 2) * 0.5 + 0.5;
      const subRidge = Math.sin((u * 2.0 - warp * 1.4) * 13 * Math.PI * 2) * 0.5 + 0.5;
      const furrow = Math.pow(ridge, 0.68) * 0.72 + subRidge * 0.28;
      const crack = Math.max(0, Math.min(1, tileFbm(u, v * 2, 12, 2, 149) * 1.35 - 0.15));
      const fiber = tileFbm(u, v, 16, 3, 19);
      const moss = Math.max(0, Math.min(1, (tileFbm(u, v, 4, 3, 88) - 0.52) * 3.6));
      const height = Math.max(0, Math.min(1, furrow * 0.62 + fiber * 0.26 + crack * 0.12));
      barkHeights[y * bSize + x] = height;
      const shade = 0.48 + height * 0.48;
      let r = 108 * shade;
      let g = 79 * shade;
      let b = 52 * shade;
      const mossMix = moss * (0.45 + (1 - furrow) * 0.35);
      r = r * (1 - mossMix * 0.62) + 58 * mossMix * 0.62;
      g = g * (1 - mossMix * 0.62) + 98 * mossMix * 0.62;
      b = b * (1 - mossMix * 0.62) + 42 * mossMix * 0.62;

      const idx = (y * bSize + x) * 4;
      baImg.data[idx] = Math.max(0, Math.min(255, Math.floor(r)));
      baImg.data[idx + 1] = Math.max(0, Math.min(255, Math.floor(g)));
      baImg.data[idx + 2] = Math.max(0, Math.min(255, Math.floor(b)));
      baImg.data[idx + 3] = 255;

      const bh = Math.max(0, Math.min(255, Math.floor(height * 255)));
      bbImg.data[idx] = bbImg.data[idx + 1] = bbImg.data[idx + 2] = bh;
      bbImg.data[idx + 3] = 255;
    }
  }
  baCtx.putImageData(baImg, 0, 0);
  bbCtx.putImageData(bbImg, 0, 0);
  const bnCanvas = buildNormalCanvas(barkHeights, bSize, 2.8);
  const barkAlbedo = reg(configureTexture(baCanvas, true, maxAnisotropy, 1, 2));
  const barkBump = reg(configureTexture(bbCanvas, false, maxAnisotropy, 1, 2));
  const barkNormal = reg(configureTexture(bnCanvas, false, maxAnisotropy, 1, 2));

  // 4. Coconut palm ringed trunk bark PBR
  const [paCanvas, paCtx] = makeCanvas(bSize);
  const [pbCanvas, pbCtx] = makeCanvas(bSize);
  const paImg = paCtx.createImageData(bSize, bSize);
  const pbImg = pbCtx.createImageData(bSize, bSize);
  for (let y = 0; y < bSize; y++) {
    const v = y / bSize;
    for (let x = 0; x < bSize; x++) {
      const u = x / bSize;
      const wobble = tileFbm(u, v, 4, 2, 131) * 0.035;
      const ringWave = ((v + wobble) * 10) % 1;
      const ringCrest = ringWave < 0.22 ? 0.6 + (ringWave / 0.22) * 0.4 : 1.0 - (ringWave - 0.22) * 0.32;
      const verticalFiber = tileFbm(u * 1, v * 0.5, 16, 2, 223);
      const shade = ringCrest * (0.76 + verticalFiber * 0.32);

      const idx = (y * bSize + x) * 4;
      paImg.data[idx] = Math.max(0, Math.min(255, Math.floor(156 * shade)));
      paImg.data[idx + 1] = Math.max(0, Math.min(255, Math.floor(132 * shade)));
      paImg.data[idx + 2] = Math.max(0, Math.min(255, Math.floor(102 * shade)));
      paImg.data[idx + 3] = 255;

      const bh = Math.max(0, Math.min(255, Math.floor((ringCrest * 0.72 + verticalFiber * 0.28) * 255)));
      pbImg.data[idx] = pbImg.data[idx + 1] = pbImg.data[idx + 2] = bh;
      pbImg.data[idx + 3] = 255;
    }
  }
  paCtx.putImageData(paImg, 0, 0);
  pbCtx.putImageData(pbImg, 0, 0);
  const palmBarkAlbedo = reg(configureTexture(paCanvas, true, maxAnisotropy, 1, 1.5));
  const palmBarkBump = reg(configureTexture(pbCanvas, false, maxAnisotropy, 1, 1.5));

  // 5. Weathered tropical timber planks (512px) albedo + bump + tangent normal
  const wSize = 512;
  const [waCanvas, waCtx] = makeCanvas(wSize);
  const [wbCanvas, wbCtx] = makeCanvas(wSize);
  const waImg = waCtx.createImageData(wSize, wSize);
  const wbImg = wbCtx.createImageData(wSize, wSize);
  const woodHeights = new Float32Array(wSize * wSize);
  const plankCount = 8;
  const plankH = wSize / plankCount;
  for (let y = 0; y < wSize; y++) {
    const plankIdx = Math.floor(y / plankH);
    const localY = (y % plankH) / plankH;
    const v = y / wSize;
    const plankSeed = 307 + plankIdx * 47;
    const toneBase = 0.84 + tileHash(plankIdx, 3, 17, 61) * 0.3;
    const bevel = Math.min(1, Math.min(localY, 1 - localY) * 18);
    const isSeam = y % plankH < 3 || y % plankH >= plankH - 1;
    for (let x = 0; x < wSize; x++) {
      const u = x / wSize;
      // Rich cathedral grain rings along each board
      const warp = tileFbm(u * 1.5, v * 0.6, 4, 3, plankSeed) * 0.85;
      const ring = Math.sin((localY * 5.2 + warp * 2.4 + Math.sin(u * Math.PI * 2 + plankIdx) * 0.45) * Math.PI * 2) * 0.5 + 0.5;
      const fineFiber = tileFbm(u * 2, v * 12, 8, 2, plankSeed + 19);
      const grain = Math.pow(ring, 0.72) * 0.64 + fineFiber * 0.36;
      // Occasional subtle dark edge weathering & iron nail dots near board ends
      const endWear = Math.max(0, 1 - Math.abs(u - 0.5) * 2) < 0.06 ? 0.85 : 1.0;
      const mossSpeck = Math.max(0, (tileFbm(u, v, 8, 2, 913) - 0.66) * 3.0) * (1 - bevel * 0.65);

      const h = isSeam ? 0.08 : Math.max(0, Math.min(1, (0.38 + grain * 0.46) * (0.65 + bevel * 0.35)));
      woodHeights[y * wSize + x] = h;

      const shade = toneBase * endWear * (isSeam ? 0.25 : 0.66 + grain * 0.42) * (0.8 + bevel * 0.2);
      let r = 148 * shade;
      let g = 104 * shade;
      let b = 66 * shade;
      r = r * (1 - mossSpeck * 0.45) + 64 * mossSpeck * 0.45;
      g = g * (1 - mossSpeck * 0.45) + 98 * mossSpeck * 0.45;
      b = b * (1 - mossSpeck * 0.45) + 46 * mossSpeck * 0.45;

      const idx = (y * wSize + x) * 4;
      waImg.data[idx] = Math.max(0, Math.min(255, Math.floor(r)));
      waImg.data[idx + 1] = Math.max(0, Math.min(255, Math.floor(g)));
      waImg.data[idx + 2] = Math.max(0, Math.min(255, Math.floor(b)));
      waImg.data[idx + 3] = 255;

      const bh = Math.max(0, Math.min(255, Math.floor(h * 255)));
      wbImg.data[idx] = wbImg.data[idx + 1] = wbImg.data[idx + 2] = bh;
      wbImg.data[idx + 3] = 255;
    }
  }
  waCtx.putImageData(waImg, 0, 0);
  wbCtx.putImageData(wbImg, 0, 0);
  // Subtle wood knots & nail heads on each plank
  for (let p = 0; p < plankCount; p++) {
    const py = p * plankH;
    const kx = 64 + rng() * (wSize - 128);
    const ky = py + 16 + rng() * (plankH - 32);
    waCtx.strokeStyle = 'rgba(46, 26, 12, 0.45)';
    waCtx.lineWidth = 2;
    waCtx.beginPath();
    waCtx.ellipse(kx, ky, 14, 7, 0, 0, Math.PI * 2);
    waCtx.stroke();
    waCtx.fillStyle = 'rgba(38, 20, 9, 0.62)';
    waCtx.beginPath();
    waCtx.ellipse(kx, ky, 6, 3.2, 0, 0, Math.PI * 2);
    waCtx.fill();

    for (const nx of [18, wSize - 18]) {
      for (const ny of [py + 14, py + plankH - 14]) {
        waCtx.fillStyle = 'rgba(34, 32, 30, 0.8)';
        waCtx.beginPath();
        waCtx.arc(nx, ny, 3.2, 0, Math.PI * 2);
        waCtx.fill();
      }
    }
  }
  const wnCanvas = buildNormalCanvas(woodHeights, wSize, 2.4);
  const woodAlbedo = reg(configureTexture(waCanvas, true, maxAnisotropy));
  const woodBump = reg(configureTexture(wbCanvas, false, maxAnisotropy));
  const woodNormal = reg(configureTexture(wnCanvas, false, maxAnisotropy));

  // 5b. Velvety Tropical Forest Moss PBR (albedo + bump + normal)
  const mSize = 256;
  const [maCanvas, maCtx] = makeCanvas(mSize);
  const [mbCanvas, mbCtx] = makeCanvas(mSize);
  const maImg = maCtx.createImageData(mSize, mSize);
  const mbImg = mbCtx.createImageData(mSize, mSize);
  const mossHeights = new Float32Array(mSize * mSize);
  for (let y = 0; y < mSize; y++) {
    const v = y / mSize;
    for (let x = 0; x < mSize; x++) {
      const u = x / mSize;
      const cushion = tileFbm(u, v, 6, 4, 419);
      const tuft = tileFbm(u, v, 20, 3, 521);
      const spore = tileNoise(u, v, 64, 607);
      const h = Math.max(0, Math.min(1, cushion * 0.52 + tuft * 0.34 + spore * 0.14));
      mossHeights[y * mSize + x] = h;
      const lush = 0.55 + h * 0.6;
      const dryTip = Math.max(0, (tuft - 0.66) * 2.5);
      const r = (54 + dryTip * 46) * lush;
      const g = (108 + dryTip * 34) * lush;
      const b = (36 + spore * 14) * lush;
      const idx = (y * mSize + x) * 4;
      maImg.data[idx] = Math.max(0, Math.min(255, Math.floor(r)));
      maImg.data[idx + 1] = Math.max(0, Math.min(255, Math.floor(g)));
      maImg.data[idx + 2] = Math.max(0, Math.min(255, Math.floor(b)));
      maImg.data[idx + 3] = 255;
      const bh = Math.max(0, Math.min(255, Math.floor(h * 255)));
      mbImg.data[idx] = mbImg.data[idx + 1] = mbImg.data[idx + 2] = bh;
      mbImg.data[idx + 3] = 255;
    }
  }
  maCtx.putImageData(maImg, 0, 0);
  mbCtx.putImageData(mbImg, 0, 0);
  const mnCanvas = buildNormalCanvas(mossHeights, mSize, 2.2);
  const mossAlbedo = reg(configureTexture(maCanvas, true, maxAnisotropy, 1, 1));
  const mossBump = reg(configureTexture(mbCanvas, false, maxAnisotropy, 1, 1));
  const mossNormal = reg(configureTexture(mnCanvas, false, maxAnisotropy, 1, 1));

  // 6. Layered palm thatch albedo + bump
  const [thCanvas, thCtx] = makeCanvas(256);
  const [thbCanvas, thbCtx] = makeCanvas(256);
  thCtx.fillStyle = '#7c6b39';
  thCtx.fillRect(0, 0, 256, 256);
  thbCtx.fillStyle = '#5a5a5a';
  thbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 950; i++) {
    const x = rng() * 256;
    const y = rng() * 256;
    const len = 18 + rng() * 38;
    const dx = (rng() - 0.5) * 14;
    const lum = 92 + Math.floor(rng() * 72);
    thCtx.strokeStyle = `rgba(${lum + 22}, ${lum + 6}, ${Math.floor(lum * 0.48)}, 0.72)`;
    thCtx.lineWidth = 1.6 + rng() * 2.2;
    thCtx.beginPath();
    thCtx.moveTo(x, y);
    thCtx.lineTo(x + dx, y + len);
    thCtx.stroke();

    const bv = 110 + Math.floor(rng() * 120);
    thbCtx.strokeStyle = `rgb(${bv},${bv},${bv})`;
    thbCtx.lineWidth = 1.8;
    thbCtx.beginPath();
    thbCtx.moveTo(x, y);
    thbCtx.lineTo(x + dx, y + len);
    thbCtx.stroke();
  }
  const thatchAlbedo = reg(configureTexture(thCanvas, true, maxAnisotropy));
  const thatchBump = reg(configureTexture(thbCanvas, false, maxAnisotropy));

  // 7. Feathered coconut palm frond cutout texture (256x512, alpha)
  const [pfLeafCanvas, pfLeafCtx] = makeCanvas(256, 512);
  pfLeafCtx.clearRect(0, 0, 256, 512);
  // Central woody rachis stem
  const stemGrad = pfLeafCtx.createLinearGradient(0, 512, 0, 0);
  stemGrad.addColorStop(0, '#6a7031');
  stemGrad.addColorStop(0.6, '#5c7c2c');
  stemGrad.addColorStop(1, '#79993c');
  pfLeafCtx.strokeStyle = stemGrad;
  pfLeafCtx.lineCap = 'round';
  for (let i = 0; i < 40; i++) {
    const t = i / 39; // 0 = base (bottom), 1 = tip (top)
    const y = 492 - t * 476;
    const widthEnv = Math.sin(Math.pow(t, 0.78) * Math.PI);
    const bladeLen = (18 + widthEnv * 102) * (0.94 + rng() * 0.14);
    const droop = 16 + t * 26;
    for (const side of [-1, 1]) {
      const tipX = 128 + side * bladeLen;
      const tipY = y - droop * 0.55;
      const cpX = 128 + side * bladeLen * 0.55;
      const cpY = y - droop * 0.9;
      const leafletHalf = 4.2 + widthEnv * 4.4;
      const r = Math.floor(54 + t * 40 + (rng() - 0.5) * 14);
      const g = Math.floor(114 + t * 38 + (rng() - 0.5) * 18);
      const b = Math.floor(34 + t * 14 + (rng() - 0.5) * 8);
      pfLeafCtx.fillStyle = `rgb(${r},${g},${b})`;
      pfLeafCtx.beginPath();
      pfLeafCtx.moveTo(128, y + leafletHalf * 0.55);
      pfLeafCtx.quadraticCurveTo(cpX, cpY + leafletHalf * 0.4, tipX, tipY);
      pfLeafCtx.quadraticCurveTo(cpX, cpY - leafletHalf * 0.85, 128, y - leafletHalf * 0.6);
      pfLeafCtx.closePath();
      pfLeafCtx.fill();

      // Sunlit center highlight rib on each leaflet
      pfLeafCtx.strokeStyle = `rgba(170, 204, 96, 0.35)`;
      pfLeafCtx.lineWidth = 1.1;
      pfLeafCtx.beginPath();
      pfLeafCtx.moveTo(128, y);
      pfLeafCtx.quadraticCurveTo(cpX, cpY - 1, tipX, tipY);
      pfLeafCtx.stroke();
    }
  }
  // Draw rachis spine last on top
  pfLeafCtx.strokeStyle = stemGrad;
  pfLeafCtx.lineWidth = 7;
  pfLeafCtx.beginPath();
  pfLeafCtx.moveTo(128, 506);
  pfLeafCtx.lineTo(128, 12);
  pfLeafCtx.stroke();
  const palmFrondMap = reg(configureTexture(pfLeafCanvas, true, maxAnisotropy, 1, 1, true));

  // 8. Broad ribbed banana leaf cutout texture (256x512, alpha)
  const [blCanvas, blCtx] = makeCanvas(256, 512);
  blCtx.clearRect(0, 0, 256, 512);
  const blGrad = blCtx.createLinearGradient(0, 512, 0, 0);
  blGrad.addColorStop(0, '#3e7a28');
  blGrad.addColorStop(0.5, '#599d34');
  blGrad.addColorStop(1, '#79b842');
  blCtx.fillStyle = blGrad;
  blCtx.beginPath();
  blCtx.moveTo(128, 496);
  blCtx.bezierCurveTo(22, 410, 14, 150, 128, 16);
  blCtx.bezierCurveTo(242, 150, 234, 410, 128, 496);
  blCtx.closePath();
  blCtx.fill();

  // Ribbed veins
  blCtx.strokeStyle = 'rgba(42, 92, 22, 0.42)';
  blCtx.lineWidth = 1.6;
  for (let y = 50; y < 470; y += 18) {
    const t = (y - 16) / 480;
    const hw = Math.sin(t * Math.PI) * 96;
    blCtx.beginPath();
    blCtx.moveTo(128, y + 8);
    blCtx.lineTo(128 - hw, y - 6);
    blCtx.moveTo(128, y + 8);
    blCtx.lineTo(128 + hw, y - 6);
    blCtx.stroke();
  }
  // Natural wind tears
  blCtx.globalCompositeOperation = 'destination-out';
  blCtx.strokeStyle = 'rgba(0,0,0,1)';
  blCtx.lineWidth = 5;
  for (const ty of [165, 290, 355]) {
    blCtx.beginPath();
    blCtx.moveTo(ty === 290 ? 256 : 0, ty);
    blCtx.lineTo(ty === 290 ? 158 : 98, ty + 14);
    blCtx.stroke();
  }
  blCtx.globalCompositeOperation = 'source-over';
  blCtx.strokeStyle = '#92c456';
  blCtx.lineWidth = 6;
  blCtx.beginPath();
  blCtx.moveTo(128, 502);
  blCtx.lineTo(128, 22);
  blCtx.stroke();
  const bananaLeafMap = reg(configureTexture(blCanvas, true, maxAnisotropy, 1, 1, true));

  // 9. Tropical grass tuft blade card (256x256, alpha)
  const [grCanvas, grCtx] = makeCanvas(256, 256);
  grCtx.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 16; i++) {
    const bx = 24 + (i / 15) * 208 + (rng() - 0.5) * 14;
    const h = 110 + rng() * 126;
    const lean = (rng() - 0.5) * 68;
    const baseW = 7 + rng() * 6;
    const gGrad = grCtx.createLinearGradient(bx, 256, bx + lean, 256 - h);
    gGrad.addColorStop(0, '#49732e');
    gGrad.addColorStop(0.45, '#6b9a3d');
    gGrad.addColorStop(1, rng() > 0.4 ? '#9ec052' : '#8ab048');
    grCtx.fillStyle = gGrad;
    grCtx.beginPath();
    grCtx.moveTo(bx - baseW * 0.5, 256);
    grCtx.quadraticCurveTo(bx + lean * 0.35 - baseW * 0.25, 256 - h * 0.62, bx + lean, 256 - h);
    grCtx.quadraticCurveTo(bx + lean * 0.45 + baseW * 0.25, 256 - h * 0.58, bx + baseW * 0.5, 256);
    grCtx.closePath();
    grCtx.fill();
  }
  const grassBladeMap = reg(configureTexture(grCanvas, true, maxAnisotropy, 1, 1, true));

  // 10. Crisp tropical foliage leaf cluster card for fractal tree branches (256x256, alpha)
  const [lcCanvas, lcCtx] = makeCanvas(256, 256);
  lcCtx.clearRect(0, 0, 256, 256);
  // Subtle branching twig veins inside each leaf card
  lcCtx.strokeStyle = 'rgba(72, 54, 34, 0.9)';
  lcCtx.lineWidth = 4;
  lcCtx.beginPath();
  lcCtx.moveTo(128, 236);
  lcCtx.quadraticCurveTo(124, 152, 128, 56);
  lcCtx.stroke();
  for (let i = 0; i < 68; i++) {
    const a = rng() * Math.PI * 2;
    const dist = Math.sqrt(rng()) * 88;
    const lx = 128 + Math.cos(a) * dist;
    const ly = 128 + Math.sin(a) * dist * 0.92;
    const r = Math.floor(38 + (1 - dist / 95) * 34 + rng() * 26);
    const g = Math.floor(92 + (1 - ly / 256) * 52 + rng() * 26);
    const b = Math.floor(24 + rng() * 18);
    lcCtx.save();
    lcCtx.translate(lx, ly);
    lcCtx.rotate(a + (rng() - 0.5) * 0.85);
    lcCtx.fillStyle = `rgb(${r},${g},${b})`;
    const lw = 28 + rng() * 20;
    const lh = 13 + rng() * 8;
    lcCtx.beginPath();
    lcCtx.moveTo(-lw, 0);
    lcCtx.quadraticCurveTo(0, -lh * 1.45, lw, 0);
    lcCtx.quadraticCurveTo(0, lh * 1.45, -lw, 0);
    lcCtx.closePath();
    lcCtx.fill();
    lcCtx.strokeStyle = 'rgba(168, 214, 96, 0.45)';
    lcCtx.lineWidth = 1.2;
    lcCtx.beginPath();
    lcCtx.moveTo(-lw * 0.8, 0);
    lcCtx.lineTo(lw * 0.8, 0);
    lcCtx.stroke();
    lcCtx.restore();
  }
  const leafCardMap = reg(configureTexture(lcCanvas, true, maxAnisotropy, 1, 1, true));

  // 10b. Alpha-masked pinnate tropical fern frond card (256x256, alpha)
  const [fnCanvas, fnCtx] = makeCanvas(256, 256);
  fnCtx.clearRect(0, 0, 256, 256);
  fnCtx.strokeStyle = '#537e2e';
  fnCtx.lineWidth = 4.5;
  fnCtx.beginPath();
  fnCtx.moveTo(128, 252);
  fnCtx.lineTo(128, 18);
  fnCtx.stroke();
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const y = 232 - t * 204;
    const env = Math.sin(Math.pow(t, 0.65) * Math.PI);
    const len = 18 + env * 94;
    const w = 5.5 + env * 4.2;
    for (const side of [-1, 1]) {
      const r = Math.floor(46 + t * 38);
      const g = Math.floor(110 + t * 44);
      const b = Math.floor(32 + t * 14);
      fnCtx.fillStyle = `rgb(${r},${g},${b})`;
      fnCtx.beginPath();
      fnCtx.moveTo(128, y + w * 0.55);
      fnCtx.quadraticCurveTo(128 + side * len * 0.55, y - w * 1.1, 128 + side * len, y - 6 - t * 6);
      fnCtx.quadraticCurveTo(128 + side * len * 0.55, y + w * 0.25, 128, y - w * 0.4);
      fnCtx.closePath();
      fnCtx.fill();
    }
  }
  const fernFrondMap = reg(configureTexture(fnCanvas, true, maxAnisotropy, 1, 1, true));

  // 10c. Alpha-masked hanging cascading tropical vine card (256x512, alpha)
  const [vnCanvas, vnCtx] = makeCanvas(256, 512);
  vnCtx.clearRect(0, 0, 256, 512);
  const vineStrands = [
    { x: 66, len: 430, sway: 18 },
    { x: 132, len: 486, sway: -22 },
    { x: 192, len: 392, sway: 14 },
  ];
  for (const st of vineStrands) {
    vnCtx.strokeStyle = '#3d5c28';
    vnCtx.lineWidth = 4;
    vnCtx.beginPath();
    vnCtx.moveTo(st.x, 0);
    for (let y = 0; y <= st.len; y += 24) {
      vnCtx.lineTo(st.x + Math.sin(y * 0.025 + st.x) * st.sway, y);
    }
    vnCtx.stroke();
    for (let y = 26; y < st.len - 16; y += 34) {
      const px = st.x + Math.sin(y * 0.025 + st.x) * st.sway;
      const side = (Math.floor(y / 34) % 2 === 0 ? 1 : -1);
      const sz = 16 + (1 - y / st.len) * 10 + rng() * 6;
      const r = Math.floor(42 + rng() * 28);
      const g = Math.floor(104 + (1 - y / st.len) * 32 + rng() * 22);
      const b = Math.floor(32 + rng() * 16);
      vnCtx.save();
      vnCtx.translate(px + side * 8, y);
      vnCtx.rotate(side * (0.45 + rng() * 0.4));
      vnCtx.fillStyle = `rgb(${r},${g},${b})`;
      vnCtx.beginPath();
      vnCtx.moveTo(0, -sz * 0.4);
      vnCtx.bezierCurveTo(side * sz * 1.15, -sz * 0.5, side * sz * 1.2, sz * 0.9, 0, sz * 1.2);
      vnCtx.bezierCurveTo(-side * sz * 0.65, sz * 0.6, -side * sz * 0.5, -sz * 0.3, 0, -sz * 0.4);
      vnCtx.closePath();
      vnCtx.fill();
      vnCtx.restore();
    }
  }
  const vineCardMap = reg(configureTexture(vnCanvas, true, maxAnisotropy, 1, 1, true));

  // 10d. Procedural tileable Water Flow Map (256x256, RG = flow velocity in [0..1])
  const fSize = 256;
  const [flCanvas, flCtx] = makeCanvas(fSize);
  const flImg = flCtx.createImageData(fSize, fSize);
  for (let y = 0; y < fSize; y++) {
    const v = y / fSize;
    for (let x = 0; x < fSize; x++) {
      const u = x / fSize;
      // Divergence-free curl-like swirling velocity field encoded smoothly in R/G
      const eps = 1 / fSize;
      const nX1 = tileFbm(u + eps, v, 4, 3, 733);
      const nX0 = tileFbm(u - eps, v, 4, 3, 733);
      const nY1 = tileFbm(u, v + eps, 4, 3, 733);
      const nY0 = tileFbm(u, v - eps, 4, 3, 733);
      const vx = Math.max(-1, Math.min(1, (nY1 - nY0) * 14.0 + 0.18));
      const vy = Math.max(-1, Math.min(1, -(nX1 - nX0) * 14.0 + 0.12));
      const idx = (y * fSize + x) * 4;
      flImg.data[idx] = Math.floor((vx * 0.5 + 0.5) * 255);
      flImg.data[idx + 1] = Math.floor((vy * 0.5 + 0.5) * 255);
      flImg.data[idx + 2] = 128;
      flImg.data[idx + 3] = 255;
    }
  }
  flCtx.putImageData(flImg, 0, 0);
  const waterFlowMap = reg(configureTexture(flCanvas, false, 1, 1, 1));

  // 10e. Crisp circular spray droplet sprite for waterfall particle system
  const [drCanvas, drCtx] = makeCanvas(64);
  const drGrad = drCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  drGrad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  drGrad.addColorStop(0.45, 'rgba(220, 244, 255, 0.72)');
  drGrad.addColorStop(1, 'rgba(200, 232, 248, 0.0)');
  drCtx.fillStyle = drGrad;
  drCtx.fillRect(0, 0, 64, 64);
  const dropletSprite = reg(configureTexture(drCanvas, true, 1, 1, 1, true));

  // 11. Soft radial contact shadow
  const [csCanvas, csCtx] = makeCanvas(128);
  const grad = csCtx.createRadialGradient(64, 64, 4, 64, 64, 60);
  grad.addColorStop(0, 'rgba(10, 16, 12, 0.58)');
  grad.addColorStop(0.48, 'rgba(10, 16, 12, 0.28)');
  grad.addColorStop(1, 'rgba(10, 16, 12, 0)');
  csCtx.fillStyle = grad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadow = reg(configureTexture(csCanvas, false, 1, 1, 1, true));

  // 12. Organic wispy puff for smoke/mist/spray
  const [pfCanvas, pfCtx] = makeCanvas(128);
  pfCtx.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 14; i++) {
    const a = rng() * Math.PI * 2;
    const rad = rng() * 22;
    const cx = 64 + Math.cos(a) * rad;
    const cy = 64 + Math.sin(a) * rad;
    const rr = 22 + rng() * 22;
    const pg = pfCtx.createRadialGradient(cx, cy, 2, cx, cy, rr);
    pg.addColorStop(0, 'rgba(255,255,255,0.42)');
    pg.addColorStop(0.55, 'rgba(244,248,252,0.18)');
    pg.addColorStop(1, 'rgba(240,245,250,0)');
    pfCtx.fillStyle = pg;
    pfCtx.beginPath();
    pfCtx.arc(cx, cy, rr, 0, Math.PI * 2);
    pfCtx.fill();
  }
  const softPuff = reg(configureTexture(pfCanvas, true, 1, 1, 1, true));

  // 13. Cumulus cloud billboard texture (256x128) with soft sunlit crown & shaded base
  const [clCanvas, clCtx] = makeCanvas(256, 128);
  clCtx.clearRect(0, 0, 256, 128);
  const puffs = [
    { x: 64, y: 80, rx: 46, ry: 26, a: 0.72 },
    { x: 102, y: 66, rx: 50, ry: 34, a: 0.85 },
    { x: 146, y: 60, rx: 54, ry: 38, a: 0.88 },
    { x: 192, y: 78, rx: 44, ry: 26, a: 0.7 },
    { x: 128, y: 84, rx: 78, ry: 24, a: 0.76 },
  ];
  for (const p of puffs) {
    clCtx.save();
    clCtx.translate(p.x, p.y);
    clCtx.scale(p.rx, p.ry);
    const cg = clCtx.createRadialGradient(0, -0.25, 0.08, 0, 0, 1.0);
    cg.addColorStop(0, `rgba(255,255,255,${p.a})`);
    cg.addColorStop(0.55, `rgba(232,238,246,${p.a * 0.72})`);
    cg.addColorStop(1, 'rgba(205,218,234,0)');
    clCtx.fillStyle = cg;
    clCtx.beginPath();
    clCtx.arc(0, 0, 1, 0, Math.PI * 2);
    clCtx.fill();
    clCtx.restore();
  }
  const cloudPuff = reg(configureTexture(clCanvas, true, 1, 1, 1, true));

  return {
    terrainDetail,
    terrainBump,
    terrainRoughness,
    canopyAlbedo,
    canopyBump,
    rockAlbedo,
    rockBump,
    rockDisplacement,
    rockNormal,
    cliffAlbedo,
    cliffDisplacement,
    cliffNormal,
    barkAlbedo,
    barkBump,
    barkNormal,
    palmBarkAlbedo,
    palmBarkBump,
    woodAlbedo,
    woodBump,
    woodNormal,
    mossAlbedo,
    mossBump,
    mossNormal,
    thatchAlbedo,
    thatchBump,
    palmFrondMap,
    bananaLeafMap,
    grassBladeMap,
    leafCardMap,
    fernFrondMap,
    vineCardMap,
    waterFlowMap,
    dropletSprite,
    contactShadow,
    softPuff,
    cloudPuff,
    dispose: () => {
      for (const t of created) t.dispose();
    },
  };
}

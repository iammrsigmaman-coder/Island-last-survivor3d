import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  LAKE_CENTER,
  LAKE_RADIUS,
  LAKE_WATER_LEVEL,
  OCEAN_SIZE,
  SEA_LEVEL,
  TERRAIN_SIZE,
} from '../game/config';
import { groundHeightAt, groundNormalAt, fbm2D, smoothstep } from '../game/terrainMath';
import { ProceduralTextureSet } from './proceduralTextures';
import { createWaterfallParticles } from './waterfallParticles';

export interface TerrainAndWater {
  terrainMesh: THREE.Mesh;
  oceanMesh: THREE.Mesh;
  oceanMaterial: THREE.ShaderMaterial;
  lakeMesh: THREE.Mesh | Reflector;
  lakeMaterial: THREE.ShaderMaterial;
  waterfallGroup: THREE.Group;
  foamRings: THREE.Mesh[];
  update: (
    time: number,
    dt: number,
    daylight: number,
    sunDir: THREE.Vector3,
    skyColor: THREE.Color,
    fogColor: THREE.Color,
    fogDensity: number,
    stormFactor: number
  ) => void;
  dispose: () => void;
}

const C_DEEP_BED = new THREE.Color('#0c3844');
const C_REEF_SAND = new THREE.Color('#6ca89f');
const C_WET_SAND = new THREE.Color('#8c7046');
const C_DRY_SAND = new THREE.Color('#d1b47b');
const C_PALE_SAND = new THREE.Color('#dec896');
const C_DUNE_GRASS = new THREE.Color('#5a7a34');
const C_MEADOW = new THREE.Color('#325b23');
const C_JUNGLE = new THREE.Color('#1f431a');
const C_MOSS_FLOOR = new THREE.Color('#1a3d17');
const C_EARTH = new THREE.Color('#4b3f2d');
const C_CLIFF = new THREE.Color('#6b6e68');
const C_BASALT = new THREE.Color('#393d42');
const C_LAKE_BED = new THREE.Color('#356352');

function computeTerrainColor(x: number, y: number, z: number, out: THREE.Color): void {
  const { ny } = groundNormalAt(x, z);
  const macro = fbm2D(x * 0.03 + 2.4, z * 0.03 - 1.8, 3) * 0.5 + 0.5;
  const micro = fbm2D(x * 0.14 - 7.1, z * 0.14 + 4.3, 2) * 0.5 + 0.5;
  const lakeDist = Math.hypot(x - LAKE_CENTER.x, z - LAKE_CENTER.z);

  if (y < -3.2) {
    out.copy(C_DEEP_BED);
  } else if (y < -0.55) {
    out.lerpColors(C_DEEP_BED, C_REEF_SAND, smoothstep(-3.2, -0.55, y));
  } else if (y < 0.72) {
    out.lerpColors(C_REEF_SAND, C_WET_SAND, smoothstep(-0.55, 0.25, y));
  } else if (y < 2.25) {
    const dryT = smoothstep(0.55, 1.85, y);
    out.lerpColors(C_WET_SAND, C_DRY_SAND, dryT);
    out.lerp(C_PALE_SAND, dryT * smoothstep(0.45, 0.82, macro) * 0.45);
  } else if (y < 4.1) {
    const t = smoothstep(2.15, 3.85, y);
    out.lerpColors(C_DRY_SAND, C_DUNE_GRASS, t);
    out.lerp(C_MEADOW, t * (0.25 + micro * 0.45));
  } else if (y < 11.8) {
    const t = smoothstep(3.6, 9.2, y) * 0.62 + macro * 0.38;
    out.lerpColors(C_DUNE_GRASS, C_MEADOW, smoothstep(0.0, 0.42, t));
    out.lerp(C_JUNGLE, smoothstep(0.32, 0.82, t));
    if (micro > 0.46) out.lerp(C_MOSS_FLOOR, smoothstep(0.46, 0.82, micro) * 0.68);
    if (micro < 0.22 && y > 5.2) out.lerp(C_EARTH, 0.3);
  } else if (y < 18.2) {
    const t = smoothstep(11.4, 16.8, y);
    out.lerpColors(C_JUNGLE, C_EARTH, smoothstep(0.0, 0.45, t));
    out.lerp(C_CLIFF, smoothstep(0.32, 0.95, t));
  } else {
    out.lerpColors(C_CLIFF, C_BASALT, smoothstep(17.5, 26.5, y));
  }

  // Wet mossy shoreline around Lagoon Springs freshwater lake
  if (lakeDist < LAKE_RADIUS + 2.6 && y < LAKE_WATER_LEVEL + 0.9) {
    const t = 1 - smoothstep(LAKE_RADIUS - 3.5, LAKE_RADIUS + 2.6, lakeDist);
    out.lerp(C_LAKE_BED, t * 0.72);
    if (y > LAKE_WATER_LEVEL - 0.15 && y < LAKE_WATER_LEVEL + 0.55) {
      out.lerp(C_WET_SAND, t * 0.42);
    }
  }

  // Steep slopes reveal stratified volcanic cliff rock
  if (ny < 0.88 && y > 1.2) {
    const rockMix = smoothstep(0.88, 0.6, ny);
    out.lerp(C_CLIFF, rockMix * 0.9);
    if (ny < 0.68) {
      out.lerp(C_BASALT, smoothstep(0.68, 0.48, ny) * 0.48);
    }
  }

  // Subtle ambient occlusion in valleys / crevices + organic brightness variation
  const avgNbr =
    (groundHeightAt(x + 2.2, z) +
      groundHeightAt(x - 2.2, z) +
      groundHeightAt(x, z + 2.2) +
      groundHeightAt(x, z - 2.2)) *
    0.25;
  const concavity = Math.max(0, Math.min(1, (avgNbr - y) * 0.32));
  const ao = 1.0 - concavity * 0.24 - (1.0 - ny) * 0.14;
  const variance = 0.92 + macro * 0.12 + (micro - 0.5) * 0.08;
  out.multiplyScalar(ao * variance);
}

function makeOrganicBoulderGeo(radius: number, seed: number, detail = 2): THREE.BufferGeometry {
  const raw = new THREE.IcosahedronGeometry(radius, detail);
  raw.deleteAttribute('normal');
  const geo = mergeVertices(raw, 1e-3);
  raw.dispose();
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n = fbm2D(vx * 0.75 + seed, vz * 0.75 - vy * 0.6 + seed * 0.4, 3);
    const s = 0.82 + n * 0.34;
    pos.setXYZ(i, vx * s, vy * (s * (vy < 0 ? 0.72 : 1.0)), vz * s);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createTerrainAndWater(
  textures: ProceduralTextureSet,
  terrainSegments: number,
  waterSegments: number,
  isSoftwareGl = false
): TerrainAndWater {
  // 1. Smooth Indexed Realistic Island Terrain with multi-octave PBR micro-relief
  const tGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, terrainSegments, terrainSegments);
  tGeo.rotateX(-Math.PI / 2);

  const posAttr = tGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = groundHeightAt(x, z);
    posAttr.setY(i, y);
  }
  tGeo.computeVertexNormals();

  for (let i = 0; i < posAttr.count; i++) {
    computeTerrainColor(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i), tmpColor);
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  tGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: textures.terrainDetail,
    roughness: 1.0,
    roughnessMap: textures.terrainRoughness,
    metalness: 0.01,
    flatShading: false,
    bumpMap: textures.terrainBump,
    bumpScale: 0.42,
    envMapIntensity: 0.28,
  });

  // Slope-masked triplanar GPU displacement + cracked cliff relief (leaves flat walking ground untouched)
  terrainMat.onBeforeCompile = (shader) => {
    shader.uniforms.uCliffDispMap = { value: textures.cliffDisplacement };
    shader.uniforms.uCliffAlbedoMap = { value: textures.cliffAlbedo };
    shader.uniforms.uCliffDispScale = { value: 2.35 };
    shader.uniforms.uCliffRelief = { value: 3.4 };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uCliffDispMap;
        uniform float uCliffDispScale;
        varying vec3 vTerrainWorldPos;
        varying vec3 vTerrainWorldNormal;
        varying float vCliffMask;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 tWorldN = normalize(mat3(modelMatrix) * objectNormal);
        vec3 tWorldP = (modelMatrix * vec4(transformed, 1.0)).xyz;
        float tSlopeMask = smoothstep(0.93, 0.58, tWorldN.y);
        float tHeightMask = smoothstep(1.8, 7.5, tWorldP.y);
        float tCliffMask = clamp(tSlopeMask * (0.45 + 0.55 * tHeightMask) + smoothstep(13.0, 19.0, tWorldP.y) * 0.72, 0.0, 1.0);
        // Zero out beach/flat walk zone so character feet stay perfectly flush
        tCliffMask *= smoothstep(0.94, 0.80, tWorldN.y) + smoothstep(13.5, 17.5, tWorldP.y);
        tCliffMask = clamp(tCliffMask, 0.0, 1.0);
        vec3 tBlend = pow(abs(tWorldN), vec3(3.0));
        tBlend /= max(tBlend.x + tBlend.y + tBlend.z, 0.0001);
        float tdX = texture2D(uCliffDispMap, tWorldP.zy * 0.042).r;
        float tdY = texture2D(uCliffDispMap, tWorldP.xz * 0.042).r;
        float tdZ = texture2D(uCliffDispMap, tWorldP.xy * 0.042).r;
        float tCliffH = tdX * tBlend.x + tdY * tBlend.y + tdZ * tBlend.z;
        transformed += objectNormal * ((tCliffH - 0.5) * uCliffDispScale * tCliffMask);
        vTerrainWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vTerrainWorldNormal = tWorldN;
        vCliffMask = tCliffMask;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uCliffDispMap;
        uniform sampler2D uCliffAlbedoMap;
        uniform float uCliffRelief;
        varying vec3 vTerrainWorldPos;
        varying vec3 vTerrainWorldNormal;
        varying float vCliffMask;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float cfH = 0.5;
        vec3 cColLinear = diffuseColor.rgb;
        if (vCliffMask > 0.005) {
          vec3 cb = pow(abs(normalize(vTerrainWorldNormal)), vec3(3.0));
          cb /= max(cb.x + cb.y + cb.z, 0.0001);
          vec2 uvX = vTerrainWorldPos.zy * 0.042;
          vec2 uvY = vTerrainWorldPos.xz * 0.042;
          vec2 uvZ = vTerrainWorldPos.xy * 0.042;
          vec3 cCol =
            texture2D(uCliffAlbedoMap, uvX).rgb * cb.x +
            texture2D(uCliffAlbedoMap, uvY).rgb * cb.y +
            texture2D(uCliffAlbedoMap, uvZ).rgb * cb.z;
          // Convert custom sRGB uniform sample to linear space to match Three.js PBR pipeline
          cColLinear = pow(max(cCol, vec3(0.0)), vec3(2.2));
          float hMacro =
            texture2D(uCliffDispMap, uvX).r * cb.x +
            texture2D(uCliffDispMap, uvY).r * cb.y +
            texture2D(uCliffDispMap, uvZ).r * cb.z;
          float hFine =
            texture2D(uCliffDispMap, uvX * 2.6).r * cb.x +
            texture2D(uCliffDispMap, uvY * 2.6).r * cb.y +
            texture2D(uCliffDispMap, uvZ * 2.6).r * cb.z;
          cfH = hMacro * 0.68 + hFine * 0.32;
          float crackAO = smoothstep(0.08, 0.54, cfH);
          vec3 crackedRock = cColLinear * (0.42 + 0.72 * crackAO);
          diffuseColor.rgb = mix(diffuseColor.rgb, crackedRock, vCliffMask * 0.92);
        }`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        // Evaluate derivatives unconditionally to avoid GLSL non-uniform gradient artifacts
        vec3 dPosX = dFdx(vViewPosition);
        vec3 dPosY = dFdy(vViewPosition);
        float dHx = dFdx(cfH);
        float dHy = dFdy(cfH);
        if (vCliffMask > 0.01) {
          vec3 r1 = cross(dPosY, normal);
          vec3 r2 = cross(normal, dPosX);
          float det = dot(dPosX, r1);
          if (abs(det) > 1e-6) {
            vec3 surfGrad = sign(det) * (dHx * r1 + dHy * r2);
            normal = normalize(abs(det) * normal - surfGrad * (uCliffRelief * vCliffMask));
          }
        }`
      );
  };
  terrainMat.customProgramCacheKey = () => 'island-terrain-cracked-cliff-disp-v1';

  const terrainMesh = new THREE.Mesh(tGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = false;
  terrainMesh.name = 'island_terrain';

  // 2. Bake shoreline depth map (192x192) for realistic Beer-Lambert absorption & surf foam
  const depthSize = 192;
  const depthData = new Uint8Array(depthSize * depthSize * 4);
  const halfT = TERRAIN_SIZE / 2;
  for (let j = 0; j < depthSize; j++) {
    for (let i = 0; i < depthSize; i++) {
      const wx = ((i + 0.5) / depthSize) * TERRAIN_SIZE - halfT;
      const wz = ((j + 0.5) / depthSize) * TERRAIN_SIZE - halfT;
      const h = groundHeightAt(wx, wz);
      const waterDepth = Math.max(0, SEA_LEVEL - h);
      const normDepth = Math.min(1, waterDepth / 11.5);
      const idx = (j * depthSize + i) * 4;
      depthData[idx] = Math.floor(normDepth * 255);
      depthData[idx + 1] = h > -0.3 ? 255 : 0;
      depthData[idx + 2] = 0;
      depthData[idx + 3] = 255;
    }
  }
  const depthTex = new THREE.DataTexture(depthData, depthSize, depthSize, THREE.RGBAFormat);
  depthTex.needsUpdate = true;
  depthTex.magFilter = THREE.LinearFilter;
  depthTex.minFilter = THREE.LinearFilter;

  const oceanGeo = new THREE.PlaneGeometry(OCEAN_SIZE, OCEAN_SIZE, waterSegments, waterSegments);
  oceanGeo.rotateX(-Math.PI / 2);

  const oceanMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uStorm: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.4).normalize() },
      uSkyColor: { value: new THREE.Color('#6dbce6') },
      uFogColor: { value: new THREE.Color('#b6dced') },
      uFogDensity: { value: 0.0042 },
      uDepthMap: { value: depthTex },
      uFlowMap: { value: textures.waterFlowMap },
      uTerrainSize: { value: TERRAIN_SIZE },
      uShallowColor: { value: new THREE.Color('#2ec4b8') },
      uMidColor: { value: new THREE.Color('#137a8e') },
      uDeepColor: { value: new THREE.Color('#092f52') },
      uFoamColor: { value: new THREE.Color('#f1f8fa') },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uStorm;
      varying vec3 vWorldPos;
      varying vec3 vBaseNormal;

      float waveSum(vec2 p, float ampBoost) {
        float h = 0.0;
        h += sin(dot(p, vec2(0.92, 0.39)) * 0.12 + uTime * 1.15) * 0.16 * ampBoost;
        h += sin(dot(p, vec2(-0.55, 0.83)) * 0.19 + uTime * 1.55) * 0.11 * ampBoost;
        h += sin(dot(p, vec2(0.32, -0.95)) * 0.31 + uTime * 2.05) * 0.06 * ampBoost;
        h += sin(dot(p, vec2(-0.84, -0.54)) * 0.48 + uTime * 2.65) * 0.032 * ampBoost;
        return h;
      }

      void main() {
        vec3 pos = position;
        float ampBoost = 1.0 + uStorm * 1.35;
        float h = waveSum(pos.xz, ampBoost);
        pos.y += h;

        float eps = 0.45;
        float hx = waveSum(pos.xz + vec2(eps, 0.0), ampBoost);
        float hz = waveSum(pos.xz + vec2(0.0, eps), ampBoost);
        vBaseNormal = normalize(vec3(h - hx, eps, h - hz));

        vec4 worldPos = modelMatrix * vec4(pos, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uStorm;
      uniform vec3 uSunDir;
      uniform vec3 uSkyColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform sampler2D uDepthMap;
      uniform sampler2D uFlowMap;
      uniform float uTerrainSize;
      uniform vec3 uShallowColor;
      uniform vec3 uMidColor;
      uniform vec3 uDeepColor;
      uniform vec3 uFoamColor;

      varying vec3 vWorldPos;
      varying vec3 vBaseNormal;

      float hash2(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x),
          mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float rippleHeightRaw(vec2 p) {
        float r = 0.0;
        r += vnoise(p * 0.55) * 0.52;
        r += vnoise(p * 1.25 + vec2(3.7, -2.1)) * 0.28;
        r += vnoise(p * 2.65 - vec2(1.9, 4.3)) * 0.20;
        return r;
      }

      // Dual-phase flow-map advection moves water continuously without stretching
      float rippleFlow(vec2 p) {
        vec2 flow = (texture2D(uFlowMap, p * 0.014).rg * 2.0 - 1.0) * (1.0 + uStorm * 0.65);
        float t = uTime * 0.28;
        float ph0 = fract(t);
        float ph1 = fract(t + 0.5);
        float w = abs(0.5 - ph0) * 2.0;
        float s0 = rippleHeightRaw(p - flow * ph0 * 9.5);
        float s1 = rippleHeightRaw(p - flow * ph1 * 9.5 + vec2(5.2, 3.1));
        return mix(s0, s1, w);
      }

      void main() {
        vec2 uv = (vWorldPos.xz + uTerrainSize * 0.5) / uTerrainSize;
        float depth = 1.0;
        if (uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0) {
          depth = texture2D(uDepthMap, uv).r;
        }

        // Beer-Lambert shallow turquoise -> mid emerald -> deep sapphire ocean
        vec3 shallowMix = mix(uShallowColor, uMidColor, smoothstep(0.02, 0.28, depth));
        vec3 waterColor = mix(shallowMix, uDeepColor, smoothstep(0.22, 0.85, depth));

        // Animated underwater caustics advected by flow map in shallow water
        vec2 cFlow = (texture2D(uFlowMap, vWorldPos.xz * 0.018).rg * 2.0 - 1.0) * 0.8;
        float causticA = vnoise(vWorldPos.xz * 0.55 + cFlow * 2.0 + vec2(uTime * 0.36, -uTime * 0.24));
        float causticB = vnoise(vWorldPos.xz * 0.72 - cFlow * 1.6 - vec2(uTime * 0.28, uTime * 0.32));
        float caustic = pow(clamp(causticA * causticB * 2.35, 0.0, 1.0), 2.4);
        float shallowMask = 1.0 - smoothstep(0.02, 0.32, depth);
        waterColor += vec3(0.24, 0.46, 0.42) * caustic * shallowMask * (1.0 - uStorm * 0.7) * 0.52;

        // Storm darkening
        waterColor *= mix(1.0, 0.56, uStorm);

        // Flow-advected micro-ripple normal perturbation for realistic ocean movement & sparkle
        float dist = length(cameraPosition - vWorldPos);
        float rippleFade = 1.0 - smoothstep(45.0, 220.0, dist);
        float r0 = rippleFlow(vWorldPos.xz);
        float rx = rippleFlow(vWorldPos.xz + vec2(0.22, 0.0));
        float rz = rippleFlow(vWorldPos.xz + vec2(0.0, 0.22));
        vec3 microN = vec3((r0 - rx) * 1.85, 0.0, (r0 - rz) * 1.85) * rippleFade * (1.0 + uStorm * 0.55);
        vec3 N = normalize(vBaseNormal + microN);

        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndotv = max(dot(N, V), 0.0);
        // Realistic Schlick Fresnel for water (F0 = 0.02)
        float fresnel = 0.02 + 0.98 * pow(1.0 - ndotv, 4.2);

        // Sky reflection blended subtly between horizon haze and zenith sky
        vec3 reflDir = reflect(-V, N);
        float reflHoriz = pow(1.0 - clamp(reflDir.y, 0.0, 1.0), 2.2);
        vec3 reflColor = mix(uSkyColor * 0.94, uFogColor, reflHoriz * 0.75);
        vec3 color = mix(waterColor, reflColor, clamp(fresnel * 0.85, 0.0, 0.82));

        // Subtle subsurface turquoise glow through backlit wave crests
        float crest = smoothstep(0.1, 0.42, vWorldPos.y);
        float sss = pow(max(dot(V, -uSunDir + N * 0.3), 0.0), 3.0) * crest * (1.0 - uStorm * 0.8);
        color += vec3(0.08, 0.42, 0.44) * sss * 0.55;

        // Dual-lobe solar specular glitter path
        vec3 H = normalize(uSunDir + V);
        float ndoth = max(dot(N, H), 0.0);
        float sunVis = clamp(uSunDir.y * 4.0 + 0.25, 0.0, 1.0) * (1.0 - uStorm * 0.78);
        float tightSpec = pow(ndoth, 240.0) * 2.2 * sunVis;
        float wideSpec = pow(ndoth, 28.0) * 0.24 * sunVis;
        vec3 sunTint = mix(vec3(1.0, 0.72, 0.45), vec3(1.0, 0.97, 0.9), clamp(uSunDir.y * 3.0, 0.0, 1.0));
        color += sunTint * (tightSpec + wideSpec);

        // Organic broken shoreline surf foam (domain-warped noise, no stiff sine rings!)
        float foamNoise = vnoise(vWorldPos.xz * 0.55 + vec2(uTime * 0.28, -uTime * 0.22));
        float fineFoam = vnoise(vWorldPos.xz * 2.2 - vec2(uTime * 0.4, uTime * 0.3));
        float edgeBand = 1.0 - smoothstep(0.0, 0.095, depth);
        float surfPulse = sin(depth * 42.0 - uTime * 2.6 + foamNoise * 5.2) * 0.5 + 0.5;
        float shoreLine = (1.0 - smoothstep(0.0, 0.032, depth)) * (0.65 + fineFoam * 0.45);
        float foam = smoothstep(0.42, 0.86, surfPulse * edgeBand * (0.45 + foamNoise * 0.75) + shoreLine);

        // Subtle wind whitecaps on open sea
        float capNoise = vnoise(vWorldPos.xz * 0.28 + vec2(uTime * 0.35, -uTime * 0.22));
        float whitecap = smoothstep(0.84 - uStorm * 0.22, 0.96, capNoise * (0.6 + fineFoam * 0.5)) * (0.16 + uStorm * 0.48) * smoothstep(0.18, 0.5, depth);

        color = mix(color, uFoamColor, clamp(foam * 0.82 + whitecap, 0.0, 0.9));

        // Exponential distance fog matching the sky dome horizon
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
        color = mix(color, uFogColor, clamp(fogFactor, 0.0, 1.0));

        float alpha = mix(0.58, 0.97, smoothstep(0.0, 0.2, depth));
        gl_FragColor = vec4(color, max(alpha, foam * 0.88));
      }
    `,
    transparent: true,
    depthWrite: false,
  });

  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMaterial);
  oceanMesh.position.y = SEA_LEVEL;
  oceanMesh.renderOrder = 2;
  oceanMesh.name = 'ocean_water';

  // 3. Lagoon Springs Mirror Pool — Planar Reflection (Reflector on GPU) + Flow Map advection
  const lakeGeo = new THREE.CircleGeometry(LAKE_RADIUS + 1.0, 56);
  // Note: Reflector expects local plane facing +Z before mesh rotation; rotateX(-PI/2) aligns mirror upward!

  const lakeShader = {
    uniforms: {
      color: { value: new THREE.Color('#1d6f6e') },
      tDiffuse: { value: null as THREE.Texture | null },
      textureMatrix: { value: new THREE.Matrix4() },
      uTime: { value: 0 },
      uHasPlanar: { value: 0 },
      uFlowMap: { value: textures.waterFlowMap },
      uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.4).normalize() },
      uSkyColor: { value: new THREE.Color('#6dbce6') },
      uFogColor: { value: new THREE.Color('#b6dced') },
      uFogDensity: { value: 0.0042 },
    },
    vertexShader: `
      uniform mat4 textureMatrix;
      varying vec4 vReflUv;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vReflUv = textureMatrix * vec4(position, 1.0);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform sampler2D uFlowMap;
      uniform float uTime;
      uniform float uHasPlanar;
      uniform vec3 uSunDir;
      uniform vec3 uSkyColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec4 vReflUv;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      float hash2(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x),
          mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      // Dual-phase flow-map advection radiating from the waterfall plunge pool
      float poolFlowRipple(vec2 wp, out vec2 outFlow) {
        vec2 fromFalls = wp - vec2(-10.6, -31.8);
        vec2 radial = normalize(fromFalls + vec2(0.001));
        vec2 curlFlow = texture2D(uFlowMap, vUv * 1.4).rg * 2.0 - 1.0;
        outFlow = normalize(mix(radial, curlFlow, 0.52) + vec2(0.001)) * 0.72;
        float t = uTime * 0.36;
        float ph0 = fract(t);
        float ph1 = fract(t + 0.5);
        float w = abs(0.5 - ph0) * 2.0;
        float s0 = vnoise(wp * 0.85 - outFlow * ph0 * 4.5) * 0.65 + vnoise(wp * 1.9 - outFlow * ph0 * 5.8) * 0.35;
        float s1 = vnoise(wp * 0.85 - outFlow * ph1 * 4.5 + vec2(3.1, 4.7)) * 0.65 + vnoise(wp * 1.9 - outFlow * ph1 * 5.8 + vec2(1.4, -2.9)) * 0.35;
        return mix(s0, s1, w);
      }

      void main() {
        float r = length(vUv - 0.5) * 2.0;
        vec3 shallow = vec3(0.20, 0.66, 0.60);
        vec3 deep = vec3(0.06, 0.28, 0.36);
        vec3 waterBody = mix(deep, shallow, smoothstep(0.38, 0.96, r));

        vec2 flow;
        float r0 = poolFlowRipple(vWorldPos.xz, flow);
        vec2 dummy;
        float rx = poolFlowRipple(vWorldPos.xz + vec2(0.22, 0.0), dummy);
        float rz = poolFlowRipple(vWorldPos.xz + vec2(0.0, 0.22), dummy);
        vec3 N = normalize(vec3((r0 - rx) * 0.9, 1.0, (r0 - rz) * 0.9));
        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = 0.24 + 0.74 * pow(1.0 - max(dot(N, V), 0.0), 3.1);

        // Planar mirror sample perturbed smoothly by flowing ripples
        vec3 mirrorCol = mix(uSkyColor * 0.92, vec3(0.18, 0.38, 0.26), 0.22);
        if (uHasPlanar > 0.5 && vReflUv.w > 0.001) {
          vec4 proj = vReflUv;
          proj.xy += (N.xz * 0.68 + flow * 0.04) * proj.w * 0.25;
          mirrorCol = texture2DProj(tDiffuse, proj).rgb;
        }
        vec3 col = mix(waterBody, mirrorCol, clamp(fresnel * 0.92, 0.0, 0.88));

        // Bank shoreline foam & waterfall plunge ring ripples
        float ripple = sin(r * 22.0 - uTime * 2.8 + r0 * 4.2) * 0.5 + 0.5;
        col = mix(col, vec3(0.92, 0.98, 0.99), smoothstep(0.84, 1.0, r) * 0.42 * ripple);

        vec3 H = normalize(uSunDir + V);
        float spec = pow(max(dot(N, H), 0.0), 180.0);
        col += vec3(1.0, 0.97, 0.9) * spec * 1.35;

        float dist = length(cameraPosition - vWorldPos);
        float fog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
        col = mix(col, uFogColor, clamp(fog, 0.0, 1.0));
        gl_FragColor = vec4(col, mix(0.94, 0.42, smoothstep(0.84, 1.0, r)));
      }
    `,
    transparent: true,
    depthWrite: false,
  };

  let lakeMesh: THREE.Mesh | Reflector;
  let lakeMaterial: THREE.ShaderMaterial;
  if (!isSoftwareGl) {
    const reflector = new Reflector(lakeGeo, {
      clipBias: 0.004,
      textureWidth: 512,
      textureHeight: 512,
      color: 0x226e6d,
      shader: lakeShader,
    });
    reflector.rotation.x = -Math.PI / 2;
    reflector.position.set(LAKE_CENTER.x, LAKE_WATER_LEVEL, LAKE_CENTER.z);
    reflector.renderOrder = 3;
    reflector.name = 'freshwater_lake';
    lakeMaterial = reflector.material as THREE.ShaderMaterial;
    lakeMaterial.transparent = true;
    lakeMaterial.depthWrite = false;
    lakeMaterial.uniforms.uHasPlanar.value = 1.0;
    lakeMesh = reflector;
  } else {
    lakeGeo.rotateX(-Math.PI / 2);
    lakeMaterial = new THREE.ShaderMaterial(lakeShader);
    lakeMaterial.uniforms.uHasPlanar.value = 0.0;
    lakeMesh = new THREE.Mesh(lakeGeo, lakeMaterial);
    lakeMesh.position.set(LAKE_CENTER.x, LAKE_WATER_LEVEL, LAKE_CENTER.z);
    lakeMesh.renderOrder = 3;
    lakeMesh.name = 'freshwater_lake';
  }

  // 4. Scenic Animated Waterfall + Mist Spray Sprites
  const waterfallGroup = new THREE.Group();
  const wfMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uFogColor: { value: new THREE.Color('#b6dced') },
      uFogDensity: { value: 0.0042 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      float hash2(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x),
          mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec2 uv1 = vec2(vUv.x * 4.5, vUv.y * 3.0 + uTime * 2.2);
        vec2 uv2 = vec2(vUv.x * 8.0 + 1.3, vUv.y * 5.2 + uTime * 3.3);
        float streak = vnoise(uv1) * 0.6 + vnoise(uv2) * 0.4;
        float foam = smoothstep(0.42, 0.78, streak);
        float topCrest = smoothstep(0.82, 1.0, vUv.y);
        float bottomSplash = 1.0 - smoothstep(0.0, 0.25, vUv.y);
        float edgeFade = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));

        vec3 baseCol = mix(vec3(0.24, 0.66, 0.74), vec3(0.92, 0.98, 1.0), clamp(foam * 0.72 + topCrest * 0.5 + bottomSplash * 0.6, 0.0, 1.0));
        float dist = length(cameraPosition - vWorldPos);
        float fog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
        baseCol = mix(baseCol, uFogColor, clamp(fog, 0.0, 1.0));

        float alpha = (0.58 + foam * 0.34) * edgeFade;
        gl_FragColor = vec4(baseCol, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const wfGeo = new THREE.PlaneGeometry(3.2, 12.6, 6, 14);
  // Subtle natural outward arc at top crest
  const wfPos = wfGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < wfPos.count; i++) {
    const t = (wfPos.getY(i) + 6.3) / 12.6; // 0 bottom, 1 top
    wfPos.setZ(i, Math.sin(t * Math.PI) * 0.45);
  }
  wfGeo.computeVertexNormals();
  const wfRibbon = new THREE.Mesh(wfGeo, wfMat);
  wfRibbon.position.set(LAKE_CENTER.x + 6.5, LAKE_WATER_LEVEL + 5.7, LAKE_CENTER.z - 11.4);
  wfRibbon.rotation.x = 0.22;
  wfRibbon.rotation.y = -0.35;
  wfRibbon.renderOrder = 4;
  waterfallGroup.add(wfRibbon);

  // Expanding plunge foam rings
  const foamRings: THREE.Mesh[] = [];
  const foamMat = new THREE.MeshBasicMaterial({
    color: '#eef8fc',
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.9 + i * 0.65, 1.4 + i * 0.72, 24), foamMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(LAKE_CENTER.x + 5.4, LAKE_WATER_LEVEL + 0.08 + i * 0.01, LAKE_CENTER.z - 9.8);
    ring.userData.phase = i * 2.1;
    waterfallGroup.add(ring);
    foamRings.push(ring);
  }

  // Dedicated Mist Plumes + Ballistic Water Spray Particle System under the falls
  const wfParticles = createWaterfallParticles(
    LAKE_CENTER.x + 5.3,
    LAKE_WATER_LEVEL,
    LAKE_CENTER.z - 9.8,
    textures
  );
  waterfallGroup.add(wfParticles.group);

  // Organic cracked cliff ledges framing the waterfall with real GPU displacement mapping
  const rockMat = new THREE.MeshStandardMaterial({
    map: textures.cliffAlbedo,
    displacementMap: textures.cliffDisplacement,
    displacementScale: 0.55,
    displacementBias: -0.26,
    normalMap: textures.cliffNormal,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughness: 0.92,
    metalness: 0.03,
    flatShading: false,
  });
  const mossCapMat = new THREE.MeshStandardMaterial({
    color: '#d8e8c8',
    map: textures.mossAlbedo,
    normalMap: textures.mossNormal,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughness: 0.96,
    metalness: 0.0,
  });
  const vineMat = new THREE.MeshStandardMaterial({
    color: '#e0f0d4',
    map: textures.vineCardMap,
    alphaTest: 0.42,
    roughness: 0.84,
    side: THREE.DoubleSide,
  });

  const leftGeo = makeOrganicBoulderGeo(2.8, 3.1, 3);
  const rightGeo = makeOrganicBoulderGeo(2.7, 7.4, 3);
  const leftLedge = new THREE.Mesh(leftGeo, rockMat);
  leftLedge.position.set(LAKE_CENTER.x + 6.5 - 2.6, LAKE_WATER_LEVEL + 2.2, LAKE_CENTER.z - 11.2);
  leftLedge.scale.set(1.15, 1.9, 1.1);
  leftLedge.receiveShadow = true;
  leftLedge.castShadow = !isSoftwareGl;
  waterfallGroup.add(leftLedge);
  const rightLedge = new THREE.Mesh(rightGeo, rockMat);
  rightLedge.position.set(LAKE_CENTER.x + 6.5 + 2.6, LAKE_WATER_LEVEL + 2.1, LAKE_CENTER.z - 11.2);
  rightLedge.scale.set(1.15, 1.85, 1.1);
  rightLedge.receiveShadow = true;
  rightLedge.castShadow = !isSoftwareGl;
  waterfallGroup.add(rightLedge);

  // Velvety moss cushions topping wet waterfall ledges + alpha-masked cascading vines
  const mossGeo = makeOrganicBoulderGeo(1.75, 11.2, 2);
  for (const offset of [-2.6, 2.6]) {
    const mc = new THREE.Mesh(mossGeo, mossCapMat);
    mc.position.set(LAKE_CENTER.x + 6.5 + offset, LAKE_WATER_LEVEL + 6.9, LAKE_CENTER.z - 11.0);
    mc.scale.set(1.35, 0.34, 1.18);
    waterfallGroup.add(mc);

    const vCard = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 5.2), vineMat);
    vCard.position.set(LAKE_CENTER.x + 6.5 + offset * 0.92, LAKE_WATER_LEVEL + 4.3, LAKE_CENTER.z - 8.4);
    vCard.rotation.y = offset < 0 ? 0.32 : -0.38;
    waterfallGroup.add(vCard);
  }

  return {
    terrainMesh,
    oceanMesh,
    oceanMaterial,
    lakeMesh,
    lakeMaterial,
    waterfallGroup,
    foamRings,
    update: (time, dt, daylight, sunDir, skyColor, fogColor, fogDensity, stormFactor) => {
      oceanMaterial.uniforms.uTime.value = time;
      oceanMaterial.uniforms.uSunDir.value.copy(sunDir);
      oceanMaterial.uniforms.uSkyColor.value.copy(skyColor);
      oceanMaterial.uniforms.uFogColor.value.copy(fogColor);
      oceanMaterial.uniforms.uFogDensity.value = fogDensity;
      oceanMaterial.uniforms.uStorm.value = stormFactor;

      lakeMaterial.uniforms.uTime.value = time;
      lakeMaterial.uniforms.uSunDir.value.copy(sunDir);
      lakeMaterial.uniforms.uSkyColor.value.copy(skyColor);
      lakeMaterial.uniforms.uFogColor.value.copy(fogColor);
      lakeMaterial.uniforms.uFogDensity.value = fogDensity;

      wfMat.uniforms.uTime.value = time;
      wfMat.uniforms.uFogColor.value.copy(fogColor);
      wfMat.uniforms.uFogDensity.value = fogDensity;

      for (const ring of foamRings) {
        const p = ((time * 1.1 + (ring.userData.phase as number)) % 2.2) / 2.2;
        const s = 0.7 + p * 1.45;
        ring.scale.set(s, s, 1);
      }

      wfParticles.update(dt, time, daylight, stormFactor);
    },
    dispose: () => {
      tGeo.dispose();
      terrainMat.dispose();
      oceanGeo.dispose();
      oceanMaterial.dispose();
      depthTex.dispose();
      lakeGeo.dispose();
      if (lakeMesh instanceof Reflector) lakeMesh.dispose();
      lakeMaterial.dispose();
      wfGeo.dispose();
      wfMat.dispose();
      foamMat.dispose();
      wfParticles.dispose();
      leftGeo.dispose();
      rightGeo.dispose();
      mossGeo.dispose();
      rockMat.dispose();
      mossCapMat.dispose();
      vineMat.dispose();
    },
  };
}

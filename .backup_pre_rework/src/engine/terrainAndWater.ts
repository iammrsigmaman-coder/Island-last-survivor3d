import * as THREE from 'three';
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

export interface TerrainAndWater {
  terrainMesh: THREE.Mesh;
  oceanMesh: THREE.Mesh;
  oceanMaterial: THREE.ShaderMaterial;
  lakeMesh: THREE.Mesh;
  lakeMaterial: THREE.ShaderMaterial;
  waterfallGroup: THREE.Group;
  foamRings: THREE.Mesh[];
  update: (time: number, sunDir: THREE.Vector3, skyColor: THREE.Color, fogColor: THREE.Color, fogDensity: number, stormFactor: number) => void;
  dispose: () => void;
}

const C_DEEP_SAND = new THREE.Color('#134652');
const C_WET_SAND = new THREE.Color('#9e814a');
const C_GOLD_SAND = new THREE.Color('#e3c176');
const C_COAST_GRASS = new THREE.Color('#6ca13f');
const C_JUNGLE_GRASS = new THREE.Color('#346e2f');
const C_DARK_MOSS = new THREE.Color('#224d23');
const C_ROCK = new THREE.Color('#62686b');
const C_OBSIDIAN = new THREE.Color('#3e434a');
const C_LAKE_BED = new THREE.Color('#4d8776');

function computeTerrainColor(x: number, y: number, z: number, out: THREE.Color): void {
  const { ny } = groundNormalAt(x, z);
  const patch = fbm2D(x * 0.045 + 5.1, z * 0.045 - 3.3, 2) * 0.5 + 0.5;
  const lakeDist = Math.hypot(x - LAKE_CENTER.x, z - LAKE_CENTER.z);

  if (y < -2.2) {
    out.copy(C_DEEP_SAND);
  } else if (y < 0.35) {
    out.lerpColors(C_DEEP_SAND, C_WET_SAND, smoothstep(-2.2, 0.35, y));
  } else if (y < 2.15) {
    out.lerpColors(C_WET_SAND, C_GOLD_SAND, smoothstep(0.25, 1.45, y));
  } else if (y < 4.0) {
    const t = smoothstep(2.15, 3.8, y);
    out.lerpColors(C_GOLD_SAND, C_COAST_GRASS, t);
  } else if (y < 11.5) {
    const t = smoothstep(4.0, 10.5, y) * 0.65 + patch * 0.35;
    out.lerpColors(C_COAST_GRASS, C_JUNGLE_GRASS, t);
    if (patch > 0.72) {
      out.lerp(C_DARK_MOSS, 0.45);
    }
  } else if (y < 18.0) {
    out.lerpColors(C_JUNGLE_GRASS, C_ROCK, smoothstep(11.0, 16.5, y));
  } else {
    out.lerpColors(C_ROCK, C_OBSIDIAN, smoothstep(18.0, 27.0, y));
  }

  // Lake bed mossy tint
  if (lakeDist < LAKE_RADIUS + 1.5 && y < LAKE_WATER_LEVEL + 0.5) {
    const t = 1 - smoothstep(LAKE_RADIUS - 3, LAKE_RADIUS + 1.5, lakeDist);
    out.lerp(C_LAKE_BED, t * 0.75);
  }

  // Steep slopes become exposed cliff rock
  if (ny < 0.84 && y > 1.4) {
    const rockMix = smoothstep(0.84, 0.62, ny);
    out.lerp(C_ROCK, rockMix * 0.88);
  }

  // Subtle organic brightness variance per facet
  const v = 0.94 + patch * 0.12;
  out.multiplyScalar(v);
}

export function createTerrainAndWater(
  textures: ProceduralTextureSet,
  terrainSegments: number,
  waterSegments: number
): TerrainAndWater {
  // 1. Stylized Low-Poly Island Terrain
  const tGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, terrainSegments, terrainSegments);
  tGeo.rotateX(-Math.PI / 2);

  const posAttr = tGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    posAttr.setY(i, groundHeightAt(x, z));
  }

  // Convert to non-indexed for crisp stylized faceted low-poly shading
  const flatGeo = tGeo.toNonIndexed();
  tGeo.dispose();
  flatGeo.computeVertexNormals();

  const fPos = flatGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(fPos.count * 3);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < fPos.count; i += 3) {
    const cx = (fPos.getX(i) + fPos.getX(i + 1) + fPos.getX(i + 2)) / 3;
    const cy = (fPos.getY(i) + fPos.getY(i + 1) + fPos.getY(i + 2)) / 3;
    const cz = (fPos.getZ(i) + fPos.getZ(i + 1) + fPos.getZ(i + 2)) / 3;
    computeTerrainColor(cx, cy, cz, tmpColor);
    for (let k = 0; k < 3; k++) {
      colors[(i + k) * 3] = tmpColor.r;
      colors[(i + k) * 3 + 1] = tmpColor.g;
      colors[(i + k) * 3 + 2] = tmpColor.b;
    }
  }
  flatGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.02,
    flatShading: true,
    bumpMap: textures.terrainBump,
    bumpScale: 0.14,
  });

  const terrainMesh = new THREE.Mesh(flatGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = false;
  terrainMesh.name = 'island_terrain';

  // 2. Custom GLSL Ocean Shader with depth tint, animated waves, shoreline foam, Fresnel & sun specular
  // Bake shoreline depth map (128x128) for exact shallow-turquoise vs deep-blue water + foam!
  const depthSize = 128;
  const depthData = new Uint8Array(depthSize * depthSize * 4);
  const halfT = TERRAIN_SIZE / 2;
  for (let j = 0; j < depthSize; j++) {
    for (let i = 0; i < depthSize; i++) {
      const wx = ((i + 0.5) / depthSize) * TERRAIN_SIZE - halfT;
      const wz = ((j + 0.5) / depthSize) * TERRAIN_SIZE - halfT;
      const h = groundHeightAt(wx, wz);
      const waterDepth = Math.max(0, SEA_LEVEL - h);
      const normDepth = Math.min(1, waterDepth / 10.0);
      const idx = (j * depthSize + i) * 4;
      depthData[idx] = Math.floor(normDepth * 255);
      depthData[idx + 1] = h > -0.35 ? 255 : 0; // land/reef flag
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
      uSkyColor: { value: new THREE.Color('#7fc8e8') },
      uFogColor: { value: new THREE.Color('#a6d8eb') },
      uFogDensity: { value: 0.0042 },
      uDepthMap: { value: depthTex },
      uTerrainSize: { value: TERRAIN_SIZE },
      uShallowColor: { value: new THREE.Color('#2ec4b6') },
      uDeepColor: { value: new THREE.Color('#0c436b') },
      uFoamColor: { value: new THREE.Color('#eef8fa') },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uStorm;
      varying vec3 vWorldPos;
      varying vec3 vNormal;

      float wave(vec2 p, vec2 dir, float freq, float amp, float speed) {
        return sin(dot(p, dir) * freq + uTime * speed) * amp;
      }

      void main() {
        vec3 pos = position;
        float ampBoost = 1.0 + uStorm * 1.4;
        float h = 0.0;
        h += wave(pos.xz, normalize(vec2(1.0, 0.4)), 0.14, 0.22 * ampBoost, 1.35);
        h += wave(pos.xz, normalize(vec2(-0.6, 0.9)), 0.21, 0.16 * ampBoost, 1.85);
        h += wave(pos.xz, normalize(vec2(0.3, -1.0)), 0.36, 0.08 * ampBoost, 2.4);
        pos.y += h;

        float eps = 0.55;
        float hx = wave(pos.xz + vec2(eps, 0.0), normalize(vec2(1.0, 0.4)), 0.14, 0.22 * ampBoost, 1.35)
                 + wave(pos.xz + vec2(eps, 0.0), normalize(vec2(-0.6, 0.9)), 0.21, 0.16 * ampBoost, 1.85)
                 + wave(pos.xz + vec2(eps, 0.0), normalize(vec2(0.3, -1.0)), 0.36, 0.08 * ampBoost, 2.4);
        float hz = wave(pos.xz + vec2(0.0, eps), normalize(vec2(1.0, 0.4)), 0.14, 0.22 * ampBoost, 1.35)
                 + wave(pos.xz + vec2(0.0, eps), normalize(vec2(-0.6, 0.9)), 0.21, 0.16 * ampBoost, 1.85)
                 + wave(pos.xz + vec2(0.0, eps), normalize(vec2(0.3, -1.0)), 0.36, 0.08 * ampBoost, 2.4);

        vec3 n = normalize(vec3(h - hx, eps, h - hz));
        vNormal = n;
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
      uniform float uTerrainSize;
      uniform vec3 uShallowColor;
      uniform vec3 uDeepColor;
      uniform vec3 uFoamColor;

      varying vec3 vWorldPos;
      varying vec3 vNormal;

      void main() {
        vec2 uv = (vWorldPos.xz + uTerrainSize * 0.5) / uTerrainSize;
        float depth = 1.0;
        if (uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0) {
          depth = texture2D(uDepthMap, uv).r;
        }

        // Shallow turquoise lagoon blending into deep tropical sapphire ocean
        float shallowMask = smoothstep(0.0, 0.52, depth);
        vec3 waterColor = mix(uShallowColor, uDeepColor, shallowMask);

        // Darken subtly in storms
        waterColor *= mix(1.0, 0.62, uStorm);

        // Animated shoreline foam rings
        float foamWave = sin(depth * 36.0 - uTime * 2.8 + sin(vWorldPos.x * 0.25) * 2.0) * 0.5 + 0.5;
        float nearShore = 1.0 - smoothstep(0.0, 0.14, depth);
        float foam = smoothstep(0.45, 0.85, foamWave * nearShore + (1.0 - smoothstep(0.0, 0.045, depth)) * 0.9);

        // Whitecap sparkles far from shore
        float chop = sin(vWorldPos.x * 0.35 + uTime * 2.1) * cos(vWorldPos.z * 0.32 - uTime * 1.7);
        float whitecap = smoothstep(0.84 - uStorm * 0.22, 0.98, chop) * (0.28 + uStorm * 0.45);

        vec3 N = normalize(vNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);

        vec3 color = mix(waterColor, uSkyColor * 0.92, clamp(fresnel * 0.65, 0.0, 0.72));

        // Crisp sun specular highlight
        vec3 H = normalize(uSunDir + V);
        float spec = pow(max(dot(N, H), 0.0), 64.0) * (1.25 - uStorm * 0.75);
        color += vec3(1.0, 0.95, 0.82) * spec;

        // Apply shoreline foam and whitecaps
        color = mix(color, uFoamColor, clamp(foam * 0.82 + whitecap, 0.0, 0.9));

        // Distance exponential fog matching scene horizon
        float dist = length(cameraPosition - vWorldPos);
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
        color = mix(color, uFogColor, clamp(fogFactor, 0.0, 1.0));

        float alpha = mix(0.68, 0.96, smoothstep(0.0, 0.22, depth));
        gl_FragColor = vec4(color, max(alpha, foam * 0.9));
      }
    `,
    transparent: true,
    depthWrite: false,
  });

  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMaterial);
  oceanMesh.position.y = SEA_LEVEL;
  oceanMesh.renderOrder = 2;
  oceanMesh.name = 'ocean_water';

  // 3. Lagoon Springs Freshwater Lake
  const lakeGeo = new THREE.CircleGeometry(LAKE_RADIUS + 0.8, 36);
  lakeGeo.rotateX(-Math.PI / 2);

  const lakeMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.4).normalize() },
      uSkyColor: { value: new THREE.Color('#7fc8e8') },
      uFogColor: { value: new THREE.Color('#a6d8eb') },
      uFogDensity: { value: 0.0042 },
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.y += sin(p.x * 0.8 + uTime * 2.0) * 0.03 + cos(p.z * 0.7 - uTime * 1.6) * 0.03;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSkyColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        float r = length(vUv - 0.5) * 2.0;
        vec3 shallow = vec3(0.24, 0.78, 0.74);
        vec3 deep = vec3(0.11, 0.48, 0.58);
        vec3 col = mix(deep, shallow, smoothstep(0.45, 0.98, r));
        float ripple = sin(r * 22.0 - uTime * 2.6) * 0.5 + 0.5;
        col = mix(col, vec3(0.88, 0.97, 0.98), smoothstep(0.84, 1.0, r) * 0.5 * ripple);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float spec = pow(max(dot(vec3(0.0, 1.0, 0.0), normalize(uSunDir + V)), 0.0), 42.0);
        col += vec3(1.0, 0.97, 0.88) * spec * 0.7;
        float dist = length(cameraPosition - vWorldPos);
        float fog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
        col = mix(col, uFogColor, clamp(fog, 0.0, 1.0));
        gl_FragColor = vec4(col, mix(0.82, 0.42, smoothstep(0.82, 1.0, r)));
      }
    `,
    transparent: true,
    depthWrite: false,
  });

  const lakeMesh = new THREE.Mesh(lakeGeo, lakeMaterial);
  lakeMesh.position.set(LAKE_CENTER.x, LAKE_WATER_LEVEL, LAKE_CENTER.z);
  lakeMesh.renderOrder = 3;
  lakeMesh.name = 'freshwater_lake';

  // 4. Scenic Waterfall feeding Lagoon Springs from Obsidian Ridge
  const waterfallGroup = new THREE.Group();
  const wfMat = new THREE.MeshStandardMaterial({
    color: '#9ee8f0',
    emissive: '#388e9c',
    emissiveIntensity: 0.25,
    roughness: 0.2,
    metalness: 0.1,
    transparent: true,
    opacity: 0.78,
  });
  const wfRibbon = new THREE.Mesh(new THREE.BoxGeometry(2.8, 12.5, 0.55), wfMat);
  wfRibbon.position.set(LAKE_CENTER.x + 6.5, LAKE_WATER_LEVEL + 5.8, LAKE_CENTER.z - 11.5);
  wfRibbon.rotation.x = 0.22;
  wfRibbon.rotation.y = -0.35;
  waterfallGroup.add(wfRibbon);

  // Waterfall plunge foam discs
  const foamRings: THREE.Mesh[] = [];
  const foamMat = new THREE.MeshBasicMaterial({
    color: '#eefcff',
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.9 + i * 0.6, 1.35 + i * 0.7, 16), foamMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(LAKE_CENTER.x + 5.4, LAKE_WATER_LEVEL + 0.08 + i * 0.01, LAKE_CENTER.z - 9.8);
    ring.userData.phase = i * 2.1;
    waterfallGroup.add(ring);
    foamRings.push(ring);
  }

  // Waterfall rock ledge framing
  const rockMat = new THREE.MeshStandardMaterial({ color: '#63696b', roughness: 0.92, flatShading: true });
  for (let side of [-1, 1]) {
    const ledge = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 0), rockMat);
    ledge.position.set(LAKE_CENTER.x + 6.5 + side * 2.6, LAKE_WATER_LEVEL + 2.1, LAKE_CENTER.z - 11.2);
    ledge.scale.set(1.1, 1.8, 1.1);
    waterfallGroup.add(ledge);
  }

  return {
    terrainMesh,
    oceanMesh,
    oceanMaterial,
    lakeMesh,
    lakeMaterial,
    waterfallGroup,
    foamRings,
    update: (time, sunDir, skyColor, fogColor, fogDensity, stormFactor) => {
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

      for (const ring of foamRings) {
        const p = ((time * 1.1 + (ring.userData.phase as number)) % 2.2) / 2.2;
        const s = 0.7 + p * 1.4;
        ring.scale.set(s, s, 1);
      }
      wfRibbon.position.y = LAKE_WATER_LEVEL + 5.8 + Math.sin(time * 9) * 0.08;
    },
    dispose: () => {
      flatGeo.dispose();
      terrainMat.dispose();
      oceanGeo.dispose();
      oceanMaterial.dispose();
      depthTex.dispose();
      lakeGeo.dispose();
      lakeMaterial.dispose();
      wfMat.dispose();
      foamMat.dispose();
      rockMat.dispose();
    },
  };
}

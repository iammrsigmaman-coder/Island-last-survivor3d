import * as THREE from 'three';
import { LAKE_CENTER, LAKE_WATER_LEVEL } from '../game/config';
import { createRng, groundHeightAt } from '../game/terrainMath';

export interface VolumetricLightSystem {
  group: THREE.Group;
  update: (
    time: number,
    sunDir: THREE.Vector3,
    daylight: number,
    sunsetWarm: number,
    stormFactor: number,
    morningBoost?: number
  ) => void;
  dispose: () => void;
}

/**
 * Builds a rich volumetric lighting & atmospheric mist system for the mossy forest:
 *  - Camera-axis-aligned cylindrical god-ray shafts locked to the live sun vector
 *    (zero flat card edges from any orbit angle), with animated crepuscular streaks
 *    and subtle golden Mie forward scattering.
 *  - Layered drifting morning mist ribbons weaving between the mossy tree trunks.
 *  - Floating backlit pollen / dust motes suspended inside the sunbeam corridors.
 */
export function createVolumetricLights(): VolumetricLightSystem {
  const group = new THREE.Group();
  group.name = 'volumetric_lights';

  // --- 1. View-Aligned Cylindrical Volumetric Sunbeams ---
  const shaftMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.75, 0.42, -0.35).normalize() },
      uColor: { value: new THREE.Color('#ffe8ad') },
      uIntensity: { value: 0.42 },
    },
    vertexShader: `
      attribute vec3 aAnchor;
      attribute vec2 aSize; // (width, height)
      attribute float aSeed;

      uniform vec3 uSunDir;

      varying vec2 vUv;
      varying float vSeed;
      varying float vMie;
      varying float vVert;

      void main() {
        vUv = uv;
        vSeed = aSeed;
        vVert = position.y + 0.5; // 0 = ground base, 1 = upper canopy entry

        // Keep beam axis locked tightly along the live sun/moon vector
        vec3 rayAxis = normalize(vec3(uSunDir.x, max(0.28, uSunDir.y), uSunDir.z));
        // Billboard width axis perpendicular to both rayAxis and camera view direction
        // so beams stay smoothly cylindrical from every camera orbit angle
        vec3 toCam = normalize(cameraPosition - aAnchor);
        vec3 side = cross(rayAxis, toCam);
        float sideLen = length(side);
        if (sideLen < 0.001) {
          side = vec3(1.0, 0.0, 0.0);
        } else {
          side /= sideLen;
        }

        // Slight cone widening as sunlight scatters downward into forest mist
        float flare = mix(1.42, 0.68, vVert);
        vec3 worldPos = aAnchor
          + side * (position.x * aSize.x * flare)
          + rayAxis * (position.y * aSize.y);

        // Soft Mie forward-scattering boost when camera looks toward the incoming sun
        vec3 lookDir = normalize(worldPos - cameraPosition);
        vMie = pow(max(0.0, dot(lookDir, rayAxis)), 3.0);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uIntensity;

      varying vec2 vUv;
      varying float vSeed;
      varying float vMie;
      varying float vVert;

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
        // Soft smooth cylindrical cross-section falloff
        float xDist = abs(vUv.x - 0.5) * 2.0;
        float hFade = pow(max(0.0, 1.0 - xDist), 2.35);

        // Taper smoothly into forest floor mist and softly feather high canopy entry so overlapping beams never band
        float vFade = smoothstep(0.0, 0.16, vVert) * (1.0 - smoothstep(0.46, 0.98, vVert));

        // Fine crepuscular ray filaments carved by drifting canopy leaves
        float streak1 = vnoise(vec2(vUv.x * 6.8 + vSeed * 4.1 + sin(uTime * 0.16 + vSeed) * 0.18, vVert * 1.1 - uTime * 0.04));
        float streak2 = vnoise(vec2(vUv.x * 13.5 - vSeed * 2.7 - uTime * 0.06, vVert * 2.2 - uTime * 0.08));
        float mistMod = vnoise(vec2(vUv.x * 3.0 + uTime * 0.07 + vSeed, vVert * 2.4 - uTime * 0.04));
        float rays = (0.40 + streak1 * 0.46 + streak2 * 0.34) * (0.72 + mistMod * 0.44);

        // Warm morning scattering glow with soft cream-gold core
        float mieBoost = 0.88 + vMie * 0.72;
        float alpha = clamp(hFade * vFade * rays * mieBoost * uIntensity * 0.76, 0.0, 0.56);
        vec3 beamCol = mix(uColor, vec3(1.0, 0.96, 0.80), hFade * 0.38);
        gl_FragColor = vec4(beamCol * alpha, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  // Curated morning sunbeam anchors threading BETWEEN mossy forest trees, across the clearing,
  // over the abandoned camp, and pouring down into Lagoon Springs waterfall canyon.
  const shaftDefs: Array<[number, number, number, number, number]> = [
    // Foreground / mid mossy forest corridor directly visible from Title & Spawn!
    [2.5, 42.5, 4.4, 24, 6.2],
    [-4.5, 36.0, 5.0, 26, 6.8],
    [9.8, 35.5, 4.2, 24, 6.4],
    [16.2, 39.0, 4.6, 24, 6.0],
    [-11.5, 30.0, 5.4, 28, 7.2],
    [3.8, 27.5, 4.8, 26, 6.8],
    [13.5, 25.0, 5.2, 28, 7.2],
    [-2.0, 20.5, 6.0, 30, 7.6],
    [21.5, 30.5, 4.8, 26, 6.6],
    [-18.0, 22.0, 5.2, 28, 7.2],
    // Suncrest coastal deck & clearing halo rays
    [18.0, 47.0, 3.6, 20, 5.6],
    [6.5, 48.5, 4.0, 22, 5.8],
    // Deep mossy interior cathedral beams
    [-7.5, 11.0, 6.2, 32, 8.2],
    [5.5, 10.5, 5.8, 30, 7.8],
    [-14.5, 2.0, 5.6, 30, 8.0],
    [1.0, -3.5, 5.4, 28, 7.6],
    [-24.0, 8.0, 5.2, 28, 7.4],
    // Lagoon Springs mirror pool & waterfall mist beams
    [LAKE_CENTER.x + 5.0, LAKE_CENTER.z - 5.5, 7.4, 32, 8.5],
    [LAKE_CENTER.x - 3.5, LAKE_CENTER.z - 1.5, 6.2, 28, 7.6],
    [LAKE_CENTER.x + 8.5, LAKE_CENTER.z + 4.0, 5.2, 26, 7.0],
    // North forest slope toward Echo Cavern
    [-29.0, -31.0, 5.6, 28, 8.0],
    [16.0, 12.5, 5.0, 28, 7.4],
  ];

  // Build all shafts as a single batched BufferGeometry (1 draw call!)
  const basePositions = [
    -0.5, -0.5, 0,
     0.5, -0.5, 0,
     0.5,  0.5, 0,
    -0.5,  0.5, 0,
  ];
  const baseUvs = [0, 0, 1, 0, 1, 1, 0, 1];
  const sPos: number[] = [];
  const sUv: number[] = [];
  const sAnchor: number[] = [];
  const sSize: number[] = [];
  const sSeed: number[] = [];
  const sIdx: number[] = [];

  for (let i = 0; i < shaftDefs.length; i++) {
    const [x, z, w, h, yOff] = shaftDefs[i];
    const gy = Math.max(1.2, groundHeightAt(x, z));
    const ay = gy + yOff;
    const baseV = i * 4;
    const seed = i * 1.73 + 0.42;
    for (let v = 0; v < 4; v++) {
      sPos.push(basePositions[v * 3], basePositions[v * 3 + 1], basePositions[v * 3 + 2]);
      sUv.push(baseUvs[v * 2], baseUvs[v * 2 + 1]);
      sAnchor.push(x, ay, z);
      sSize.push(w, h);
      sSeed.push(seed);
    }
    sIdx.push(baseV, baseV + 1, baseV + 2, baseV, baseV + 2, baseV + 3);
  }

  const shaftGeo = new THREE.BufferGeometry();
  shaftGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
  shaftGeo.setAttribute('uv', new THREE.Float32BufferAttribute(sUv, 2));
  shaftGeo.setAttribute('aAnchor', new THREE.Float32BufferAttribute(sAnchor, 3));
  shaftGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(sSize, 2));
  shaftGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(sSeed, 1));
  shaftGeo.setIndex(sIdx);
  // Generous bounding sphere so shafts never pop/frustum-cull unexpectedly
  shaftGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 15, 0), 160);

  const shaftMesh = new THREE.Mesh(shaftGeo, shaftMat);
  shaftMesh.frustumCulled = false;
  shaftMesh.renderOrder = 8;
  group.add(shaftMesh);

  // --- 2. Layered Drifting Morning Forest Mist (Horizontal Ground Sheets + Vertical Forest Banks) ---
  const hazeMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#d2e4d8') },
      uSunTint: { value: new THREE.Color('#ffe8be') },
      uOpacity: { value: 0.24 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform vec3 uSunTint;
      uniform float uOpacity;
      varying vec2 vUv;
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
      float fbm(vec2 p) {
        return vnoise(p) * 0.56 + vnoise(p * 2.13 + vec2(4.2, -1.7)) * 0.30 + vnoise(p * 4.21) * 0.14;
      }
      void main() {
        float dist = length(vUv - 0.5) * 2.0;
        float radial = pow(max(0.0, 1.0 - dist), 1.75);
        float wisp = fbm(vUv * 3.8 + vec2(uTime * 0.038, -uTime * 0.02));
        float a = radial * smoothstep(0.18, 0.88, wisp) * uOpacity;
        vec3 col = mix(uColor, uSunTint, smoothstep(0.45, 0.92, wisp) * 0.42);
        gl_FragColor = vec4(col, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const hazeGeo = new THREE.PlaneGeometry(1, 1);
  hazeGeo.rotateX(-Math.PI / 2);
  const hazePatches = [
    // Low mist hugging mossy forest floor right behind clearing
    { x: 2, y: groundHeightAt(2, 36) + 1.5, z: 36, s: 38 },
    { x: 15, y: groundHeightAt(15, 32) + 1.8, z: 32, s: 34 },
    { x: -10, y: groundHeightAt(-10, 28) + 2.0, z: 28, s: 42 },
    { x: 6, y: groundHeightAt(6, 18) + 2.2, z: 18, s: 48 },
    { x: -16, y: groundHeightAt(-16, 10) + 2.4, z: 10, s: 46 },
    { x: 18, y: groundHeightAt(18, 16) + 2.2, z: 16, s: 40 },
    // Lagoon Springs mist basin
    { x: LAKE_CENTER.x + 2, y: LAKE_WATER_LEVEL + 1.0, z: LAKE_CENTER.z - 4, s: 38 },
    { x: LAKE_CENTER.x - 2, y: LAKE_WATER_LEVEL + 2.8, z: LAKE_CENTER.z - 6, s: 32 },
  ];
  for (const hp of hazePatches) {
    const hm = new THREE.Mesh(hazeGeo, hazeMat);
    hm.position.set(hp.x, hp.y, hp.z);
    hm.scale.setScalar(hp.s);
    hm.renderOrder = 4;
    group.add(hm);
  }

  // Upright translucent mist veils layered between tree trunks (adds lush parallax depth!)
  const veilGeo = new THREE.PlaneGeometry(1, 1);
  const veilPatches: Array<{ x: number; z: number; w: number; h: number; ry: number }> = [
    { x: 4, z: 38, w: 30, h: 7.5, ry: 0.08 },
    { x: -8, z: 31, w: 34, h: 8.5, ry: -0.18 },
    { x: 14, z: 27, w: 32, h: 8.0, ry: 0.24 },
    { x: 0, z: 19, w: 42, h: 10.5, ry: -0.06 },
    { x: -14, z: 9, w: 40, h: 10.0, ry: 0.32 },
    { x: LAKE_CENTER.x + 3, z: LAKE_CENTER.z + 2, w: 34, h: 9.0, ry: -0.14 },
  ];
  for (const vp of veilPatches) {
    const vm = new THREE.Mesh(veilGeo, hazeMat);
    vm.position.set(vp.x, groundHeightAt(vp.x, vp.z) + vp.h * 0.42, vp.z);
    vm.scale.set(vp.w, vp.h, 1);
    vm.rotation.y = vp.ry;
    vm.renderOrder = 5;
    group.add(vm);
  }

  // --- 3. Backlit Golden Pollen & Forest Dust Motes drifting through sunbeams ---
  const rng = createRng(90421);
  const moteCount = 300;
  const motePos = new Float32Array(moteCount * 3);
  const motePhase = new Float32Array(moteCount);
  const moteScale = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    // Cluster pollen motes along the mossy forest & sunbeam shafts
    const def = shaftDefs[i % shaftDefs.length];
    const spread = 6.5 + rng() * 6.0;
    const mx = def[0] + (rng() - 0.5) * spread * 2;
    const mz = def[1] + (rng() - 0.5) * spread * 2;
    const gy = Math.max(1.2, groundHeightAt(mx, mz));
    motePos[i * 3] = mx;
    motePos[i * 3 + 1] = gy + 0.8 + rng() * 11.0;
    motePos[i * 3 + 2] = mz;
    motePhase[i] = rng() * Math.PI * 2;
    moteScale[i] = 0.55 + rng() * 1.1;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute('aPhase', new THREE.BufferAttribute(motePhase, 1));
  moteGeo.setAttribute('aScale', new THREE.BufferAttribute(moteScale, 1));

  const moteMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#fff2bf') },
      uOpacity: { value: 0.72 },
    },
    vertexShader: `
      attribute float aPhase;
      attribute float aScale;
      uniform float uTime;
      varying float vTwinkle;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.35 + aPhase) * 0.75;
        p.y += sin(uTime * 0.48 + aPhase * 1.7) * 0.55;
        p.z += cos(uTime * 0.31 + aPhase * 1.3) * 0.65;
        vTwinkle = 0.45 + 0.55 * sin(uTime * 1.9 + aPhase * 3.1);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp((28.0 * aScale) / max(1.0, -mv.z), 1.5, 9.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vTwinkle;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float glow = pow(max(0.0, 1.0 - d), 2.4);
        gl_FragColor = vec4(uColor * glow * vTwinkle * uOpacity, glow * vTwinkle * uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  motes.renderOrder = 9;
  group.add(motes);

  const _warm = new THREE.Color('#ffc462');
  const _morningGold = new THREE.Color('#ffd97a');
  const _noon = new THREE.Color('#fff5cf');
  const _moon = new THREE.Color('#9dbce8');
  const _mistShadow = new THREE.Color('#5a756b');
  const _mistDay = new THREE.Color('#c8e0d3');
  const _mistGold = new THREE.Color('#fae0b2');

  return {
    group,
    update: (time, sunDir, daylight, sunsetWarm, stormFactor, morningBoost = 0) => {
      shaftMat.uniforms.uTime.value = time;
      shaftMat.uniforms.uSunDir.value.copy(sunDir).normalize();
      hazeMat.uniforms.uTime.value = time;
      moteMat.uniforms.uTime.value = time;

      // Golden morning crepuscular shafts shine richly through damp morning forest mist
      shaftMat.uniforms.uColor.value
        .copy(_moon)
        .lerp(_noon, daylight)
        .lerp(_morningGold, morningBoost * 0.92 * (1 - stormFactor))
        .lerp(_warm, sunsetWarm * 0.72 * (1 - stormFactor));
      const beamStrength =
        (0.065 + daylight * 0.28 + sunsetWarm * 0.26 + morningBoost * 0.42) *
        (1 - stormFactor * 0.78);
      shaftMat.uniforms.uIntensity.value = beamStrength;

      hazeMat.uniforms.uColor.value
        .copy(_mistShadow)
        .lerp(_mistDay, daylight)
        .lerp(_mistGold, (sunsetWarm * 0.35 + morningBoost * 0.38) * (1 - stormFactor));
      hazeMat.uniforms.uSunTint.value.copy(_morningGold).lerp(_warm, sunsetWarm * 0.55);
      hazeMat.uniforms.uOpacity.value =
        (0.16 + morningBoost * 0.24 + stormFactor * 0.08) * (0.42 + daylight * 0.58);

      moteMat.uniforms.uColor.value.copy(_morningGold).lerp(_warm, sunsetWarm * 0.4);
      moteMat.uniforms.uOpacity.value = (0.16 + daylight * 0.58 + morningBoost * 0.42) * (1 - stormFactor * 0.82);
    },
    dispose: () => {
      shaftGeo.dispose();
      shaftMat.dispose();
      hazeGeo.dispose();
      hazeMat.dispose();
      veilGeo.dispose();
      moteGeo.dispose();
      moteMat.dispose();
    },
  };
}

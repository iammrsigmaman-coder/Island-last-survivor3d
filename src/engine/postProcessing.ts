import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

export interface PostProcessingPipeline {
  composer: EffectComposer;
  gtaoPass: GTAOPass;
  bloomPass: UnrealBloomPass;
  render: () => void;
  setSize: (width: number, height: number, pixelRatio: number) => void;
  setBloomStrength: (strength: number) => void;
  dispose: () => void;
}

/**
 * Composes RenderPass -> GTAO (Ground-Truth Ambient Occlusion) ->
 * selective HDR UnrealBloomPass (for emissive lanterns/flames) -> OutputPass (ACES Filmic + sRGB).
 */
export function createPostProcessing(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number
): PostProcessingPipeline {
  const safeW = Math.max(2, Math.floor(width));
  const safeH = Math.max(2, Math.floor(height));

  // Half-float HDR buffer preserves bright emissive lanterns (>1.0) for selective bloom
  const renderTarget = new THREE.WebGLRenderTarget(safeW, safeH, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    depthBuffer: true,
    stencilBuffer: false,
  });

  const composer = new EffectComposer(renderer, renderTarget);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(safeW, safeH);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  // Ground-Truth Ambient Occlusion runs at 65% resolution for smooth low-frequency AO at ~58% lower GPU cost
  const aoW = Math.max(2, Math.floor(safeW * 0.65));
  const aoH = Math.max(2, Math.floor(safeH * 0.65));
  const gtaoPass = new GTAOPass(scene, camera, aoW, aoH);
  gtaoPass.output = GTAOPass.OUTPUT.Default;
  gtaoPass.blendIntensity = 0.68;
  gtaoPass.updateGtaoMaterial({
    radius: 0.62,
    distanceExponent: 1.4,
    thickness: 1.6,
    scale: 1.0,
    samples: 12,
    distanceFallOff: 0.55,
  });
  composer.addPass(gtaoPass);

  // Selective HDR bloom: threshold > 1.05 ensures only emissive lanterns, embers, flames & sunlit peaks glow
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(Math.max(2, Math.floor(safeW / 2)), Math.max(2, Math.floor(safeH / 2))),
    0.54,
    0.48,
    1.08
  );
  composer.addPass(bloomPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  return {
    composer,
    gtaoPass,
    bloomPass,
    render: () => composer.render(),
    setSize: (w: number, h: number, pr: number) => {
      const nw = Math.max(2, Math.floor(w));
      const nh = Math.max(2, Math.floor(h));
      composer.setPixelRatio(pr);
      composer.setSize(nw, nh);
      gtaoPass.setSize(Math.max(2, Math.floor(nw * 0.65)), Math.max(2, Math.floor(nh * 0.65)));
      bloomPass.resolution.set(Math.max(2, Math.floor(nw / 2)), Math.max(2, Math.floor(nh / 2)));
    },
    setBloomStrength: (strength: number) => {
      bloomPass.strength = strength;
    },
    dispose: () => {
      gtaoPass.dispose?.();
      bloomPass.dispose?.();
      renderTarget.dispose();
      composer.dispose();
    },
  };
}

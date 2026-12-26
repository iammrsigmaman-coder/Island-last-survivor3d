import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { assetLibrary, ASSET_MANIFEST, LoadedAssetStats } from '../engine/assetLoader';

interface StageActor {
  id: string;
  label: string;
  license: string;
  wrapper: THREE.Group;
  model: THREE.Object3D;
  mixer: THREE.AnimationMixer | null;
  clips: THREE.AnimationClip[];
  activeClip: string;
  stats: LoadedAssetStats;
  skeletonHelper: THREE.SkeletonHelper | null;
  posX: number;
}

const SHOWCASE_IDS = [
  'player_adventurer',
  'stag',
  'deer_doe',
  'fox',
  'wolf',
  'bull',
  'parrot_three',
  'stork_three',
  'flamingo_three',
  'snake',
  'frog',
  'fish1',
] as const;

type CameraPreset = 'lineup' | 'front' | 'side' | 'back' | 'closeup';

function detectSoftwareGl(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function AssetTestScene() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState('Loading cohesive CC0/MIT assets…');
  const [actorsInfo, setActorsInfo] = useState<Array<{ id: string; label: string; license: string; stats: LoadedAssetStats; clips: string[] }>>([]);
  const [selectedId, setSelectedId] = useState<string>('player_adventurer');
  const [preset, setPreset] = useState<CameraPreset>('lineup');
  const [activeClip, setActiveClip] = useState<string>('');
  const [showBones, setShowBones] = useState(false);

  const apiRef = useRef<{
    setCamera: (p: CameraPreset, id: string) => void;
    playClip: (id: string, clipName: string) => void;
    toggleBones: (on: boolean) => void;
  } | null>(null);

  useEffect(() => {
    const host = mountRef.current;
    if (!host) return;
    const isSoftwareGl = detectSoftwareGl();

    const w = Math.max(1, host.clientWidth || window.innerWidth);
    const h = Math.max(1, host.clientHeight || window.innerHeight);

    const renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, powerPreference: 'high-performance' });
    renderer.setSize(w, h);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#273742');
    scene.fog = new THREE.Fog('#273742', 32, 85);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.52;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 140);
    camera.position.set(0, 3.8, 22);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.85, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.update();

    scene.add(new THREE.HemisphereLight('#c4e0f9', '#3f473e', 0.98));
    const key = new THREE.DirectionalLight('#fff2dc', 2.25);
    key.position.set(10, 14, 12);
    key.castShadow = !isSoftwareGl;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -16;
    key.shadow.camera.right = 16;
    key.shadow.camera.top = 12;
    key.shadow.camera.bottom = -12;
    scene.add(key);
    const rim = new THREE.DirectionalLight('#8ac4eb', 0.78);
    rim.position.set(-10, 8, -12);
    scene.add(rim);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(36, 48),
      new THREE.MeshStandardMaterial({ color: '#394b57', roughness: 0.92, metalness: 0.04 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    const grid = new THREE.GridHelper(44, 44, '#5c788a', '#435866');
    grid.position.y = 0.005;
    scene.add(grid);

    const stageActors = new Map<string, StageActor>();
    let disposed = false;
    let frameId = 0;

    (async () => {
      try {
        const spacing = 2.0;
        const startX = -((SHOWCASE_IDS.length - 1) * spacing) / 2;
        const infoList: Array<{ id: string; label: string; license: string; stats: LoadedAssetStats; clips: string[] }> = [];

        for (let i = 0; i < SHOWCASE_IDS.length; i++) {
          const id = SHOWCASE_IDS[i];
          setStatus(`Loading ${ASSET_MANIFEST[id].label} (${i + 1}/${SHOWCASE_IDS.length})…`);
          try {
            const cached = await assetLibrary.load(id);
            if (disposed) return;

            const inst = assetLibrary.instantiate(cached, !isSoftwareGl);
            let clips = inst.clips;
            if (id === 'player_adventurer') {
              setStatus('Retargeting 22 UAL survival clips onto Survivor…');
              clips = await assetLibrary.getRetargetedPlayerClips(cached);
            }
            if (disposed) return;

            const posX = startX + i * spacing;
            inst.wrapper.position.set(posX, id === 'parrot_three' || id === 'stork_three' || id === 'fish1' ? 0.5 : 0, 0);
            scene.add(inst.wrapper);

            const mixer = clips.length > 0 ? new THREE.AnimationMixer(inst.model) : null;
            const idle = assetLibrary.findClip(clips, ['idle_loop', 'idle', 'swim', 'fly', 'parrot']);
            let active = '';
            if (mixer && idle) {
              mixer.clipAction(idle).play();
              active = idle.name;
            } else if (mixer && clips[0]) {
              mixer.clipAction(clips[0]).play();
              active = clips[0].name;
            }

            let skelHelper: THREE.SkeletonHelper | null = null;
            if (cached.stats.bones > 0) {
              skelHelper = new THREE.SkeletonHelper(inst.model);
              skelHelper.visible = false;
              scene.add(skelHelper);
            }

            stageActors.set(id, {
              id,
              label: cached.entry.label,
              license: cached.entry.license,
              wrapper: inst.wrapper,
              model: inst.model,
              mixer,
              clips,
              activeClip: active,
              stats: { ...cached.stats, clipNames: clips.map((c) => c.name) },
              skeletonHelper: skelHelper,
              posX,
            });

            infoList.push({
              id,
              label: cached.entry.label,
              license: cached.entry.license,
              stats: { ...cached.stats, clipNames: clips.map((c) => c.name) },
              clips: clips.map((c) => c.name),
            });
          } catch (assetErr) {
            console.warn(`Failed loading ${id}:`, assetErr);
          }
        }

        if (disposed) return;
        setActorsInfo(infoList);
        const firstIdle = infoList[0]?.clips.find((c) => c.toLowerCase().includes('idle')) || infoList[0]?.clips[0] || '';
        setActiveClip(firstIdle);
        setStatus(`Loaded ${infoList.length} cohesive CC0/MIT assets.`);
        renderer.render(scene, camera);
        document.body.dataset.state = 'testscene_ready';
      } catch (err) {
        setStatus(`Asset load error: ${err instanceof Error ? err.message : String(err)}`);
        console.error(err);
      }
    })();

    const setCamera = (p: CameraPreset, id: string) => {
      // Isolate inspected model on close turntable angles so neighbors never obstruct
      for (const a of stageActors.values()) {
        a.wrapper.visible = p === 'lineup' || a.id === id;
      }
      const a = stageActors.get(id);
      if (p === 'lineup') {
        controls.target.set(0, 0.85, 0);
        camera.position.set(0, 3.8, 22);
      } else if (a) {
        const lift = a.wrapper.position.y;
        const hModel = ASSET_MANIFEST[id].targetHeight;
        const y = lift + Math.max(0.32, hModel * 0.52);
        const d = Math.max(1.7, hModel * 2.25);
        controls.target.set(a.posX, y, 0);
        if (p === 'front') camera.position.set(a.posX, y + 0.15, d);
        else if (p === 'side') camera.position.set(a.posX + d, y + 0.12, 0.05);
        else if (p === 'back') camera.position.set(a.posX, y + 0.15, -d);
        else if (p === 'closeup') camera.position.set(a.posX + 0.35, y + hModel * 0.24, d * 0.55);
      }
      controls.update();
      renderer.render(scene, camera);
    };

    const playClip = (id: string, clipName: string) => {
      const a = stageActors.get(id);
      if (!a || !a.mixer) return;
      const clip = a.clips.find((c) => c.name === clipName);
      if (!clip) return;
      a.mixer.stopAllAction();
      const act = a.mixer.clipAction(clip);
      act.reset().play();
      a.mixer.setTime(Math.min(0.28, clip.duration * 0.35));
      a.activeClip = clipName;
      renderer.render(scene, camera);
    };

    const toggleBones = (on: boolean) => {
      for (const a of stageActors.values()) {
        if (a.skeletonHelper) a.skeletonHelper.visible = on;
      }
    };

    apiRef.current = { setCamera, playClip, toggleBones };

    let last = performance.now();
    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const done = !sync || gl.getSyncParameter(sync, gl.SYNC_STATUS) !== gl.UNSIGNALED;
        if (done) {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        } else {
          frameId = window.setTimeout(poll, 5);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      for (const a of stageActors.values()) {
        if (a.wrapper.visible) a.mixer?.update(dt);
      }
      controls.update();
      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };
    tick();

    const onResize = () => {
      const nw = Math.max(1, host.clientWidth || window.innerWidth);
      const nh = Math.max(1, host.clientHeight || window.innerHeight);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      renderer.dispose();
    };
  }, []);

  const currentInfo = actorsInfo.find((a) => a.id === selectedId);

  const handlePreset = (p: CameraPreset) => {
    setPreset(p);
    apiRef.current?.setCamera(p, selectedId);
  };

  const handleSelectActor = (id: string) => {
    setSelectedId(id);
    const info = actorsInfo.find((a) => a.id === id);
    const firstClip = info?.clips.find((c) => c.toLowerCase().includes('idle')) || info?.clips[0] || '';
    setActiveClip(firstClip);
    if (preset === 'lineup') {
      setPreset('front');
      apiRef.current?.setCamera('front', id);
    } else {
      apiRef.current?.setCamera(preset, id);
    }
  };

  const handleClip = (clipName: string) => {
    setActiveClip(clipName);
    apiRef.current?.playClip(selectedId, clipName);
  };

  const handleToggleBones = () => {
    const next = !showBones;
    setShowBones(next);
    apiRef.current?.toggleBones(next);
  };

  return (
    <div className="relative w-full h-full bg-[#273742] text-stone-100 select-none overflow-hidden">
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      <div className="absolute top-3 left-3 max-w-md bg-[#131d24]/92 border border-white/15 rounded-md px-3 py-2 text-xs">
        <div className="font-display text-xs tracking-[0.06em] text-amber-300">COHESIVE ASSET TEST SCENE · QUATERNIUS + THREE.JS</div>
        <div className="text-stone-300 mt-0.5">{status}</div>
        {currentInfo && (
          <div className="mt-1.5 pt-1.5 border-t border-white/10 text-[11px] text-stone-200 flex flex-wrap gap-x-3 gap-y-0.5 font-mono tabular-nums">
            <span>{currentInfo.label}</span>
            <span>{currentInfo.stats.tris.toLocaleString()} tris</span>
            <span>{currentInfo.stats.bones} bones</span>
            <span>{currentInfo.clips.length} clips</span>
            <span className="text-emerald-300">{currentInfo.license}</span>
          </div>
        )}
      </div>

      <div className="absolute top-3 right-3 flex flex-wrap gap-1.5 justify-end">
        {(['lineup', 'front', 'side', 'back', 'closeup'] as CameraPreset[]).map((p) => (
          <button
            key={p}
            type="button"
            data-testid={`cam-${p}`}
            onClick={() => handlePreset(p)}
            className={`px-2.5 py-1.5 rounded text-xs font-medium capitalize border cursor-pointer ${
              preset === p
                ? 'bg-amber-400 text-stone-950 border-amber-300'
                : 'bg-[#131d24]/92 text-stone-200 border-white/15 hover:bg-[#1e2d38]'
            }`}
          >
            {p}
          </button>
        ))}
        <button
          type="button"
          onClick={handleToggleBones}
          className={`px-2.5 py-1.5 rounded text-xs font-medium border cursor-pointer ${
            showBones
              ? 'bg-emerald-500 text-stone-950 border-emerald-300'
              : 'bg-[#131d24]/92 text-stone-200 border-white/15 hover:bg-[#1e2d38]'
          }`}
        >
          Bones
        </button>
        <a
          href="/"
          className="px-2.5 py-1.5 rounded text-xs font-medium bg-[#131d24]/92 text-sky-300 border border-white/15 hover:bg-[#1e2d38]"
        >
          Game
        </a>
      </div>

      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 max-w-[96vw] w-fit bg-[#131d24]/94 border border-white/15 rounded-md p-2 flex flex-col gap-1.5">
        <div className="flex flex-wrap gap-1 justify-center">
          {SHOWCASE_IDS.map((id) => (
            <button
              key={id}
              type="button"
              data-testid={`actor-${id}`}
              onClick={() => handleSelectActor(id)}
              className={`px-2 py-1 rounded text-[11px] font-medium border cursor-pointer whitespace-nowrap ${
                selectedId === id
                  ? 'bg-amber-400 text-stone-950 border-amber-300'
                  : 'bg-[#1c2b35] text-stone-200 border-white/10 hover:bg-[#243745]'
              }`}
            >
              {ASSET_MANIFEST[id].label.split(' (')[0]}
            </button>
          ))}
        </div>
        {currentInfo && currentInfo.clips.length > 0 && (
          <div className="flex flex-wrap gap-1 justify-center max-h-16 overflow-y-auto border-t border-white/10 pt-1.5">
            {currentInfo.clips.map((c) => (
              <button
                key={c}
                type="button"
                data-testid={`clip-${c}`}
                onClick={() => handleClip(c)}
                className={`px-2 py-0.5 rounded text-[10px] font-mono border cursor-pointer ${
                  activeClip === c
                    ? 'bg-sky-400 text-stone-950 border-sky-200'
                    : 'bg-[#19262f] text-stone-300 border-white/10 hover:bg-[#253946]'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

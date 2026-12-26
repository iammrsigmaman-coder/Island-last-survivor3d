import * as THREE from 'three';

/**
 * Bone map from Quaternius Universal Animation Library (`UAL_Standard.gltf`, DEF-* rig)
 * onto Quaternius Ultimate Modular Characters (`Adventurer.glb`, 49-bone rig).
 */
export const UAL_TO_ADVENTURER_BONES: Record<string, string> = {
  'DEF-hips': 'Hips',
  'DEF-spine.001': 'Abdomen',
  'DEF-spine.002': 'Torso',
  'DEF-spine.003': 'Chest',
  'DEF-neck': 'Neck',
  'DEF-head': 'Head',

  'DEF-shoulder.L': 'Shoulder.L',
  'DEF-upper_arm.L': 'UpperArm.L',
  'DEF-forearm.L': 'LowerArm.L',
  'DEF-hand.L': 'Hand.L',
  'DEF-f_index.01.L': 'Index2.L',
  'DEF-f_index.02.L': 'Index3.L',
  'DEF-f_index.03.L': 'Index4.L',
  'DEF-f_middle.01.L': 'Middle2.L',
  'DEF-f_middle.02.L': 'Middle3.L',
  'DEF-f_middle.03.L': 'Middle4.L',
  'DEF-f_ring.01.L': 'Ring2.L',
  'DEF-f_ring.02.L': 'Ring3.L',
  'DEF-f_ring.03.L': 'Ring4.L',
  'DEF-f_pinky.01.L': 'Pinky2.L',
  'DEF-f_pinky.02.L': 'Pinky3.L',
  'DEF-f_pinky.03.L': 'Pinky4.L',
  'DEF-thumb.01.L': 'Thumb2.L',
  'DEF-thumb.02.L': 'Thumb3.L',

  'DEF-shoulder.R': 'Shoulder.R',
  'DEF-upper_arm.R': 'UpperArm.R',
  'DEF-forearm.R': 'LowerArm.R',
  'DEF-hand.R': 'Hand.R',
  'DEF-f_index.01.R': 'Index2.R',
  'DEF-f_index.02.R': 'Index3.R',
  'DEF-f_index.03.R': 'Index4.R',
  'DEF-f_middle.01.R': 'Middle2.R',
  'DEF-f_middle.02.R': 'Middle3.R',
  'DEF-f_middle.03.R': 'Middle4.R',
  'DEF-f_ring.01.R': 'Ring2.R',
  'DEF-f_ring.02.R': 'Ring3.R',
  'DEF-f_ring.03.R': 'Ring4.R',
  'DEF-f_pinky.01.R': 'Pinky2.R',
  'DEF-f_pinky.02.R': 'Pinky3.R',
  'DEF-f_pinky.03.R': 'Pinky4.R',
  'DEF-thumb.01.R': 'Thumb2.R',
  'DEF-thumb.02.R': 'Thumb3.R',

  'DEF-thigh.L': 'UpperLeg.L',
  'DEF-shin.L': 'LowerLeg.L',
  'DEF-foot.L': 'Foot.L',

  'DEF-thigh.R': 'UpperLeg.R',
  'DEF-shin.R': 'LowerLeg.R',
  'DEF-foot.R': 'Foot.R',
};

/** Clips we retarget from UAL_Standard.gltf onto our survival player character. */
export const SURVIVAL_CLIP_SELECTION = [
  'Idle_Loop',
  'Idle_Torch_Loop',
  'Walk_Loop',
  'Jog_Fwd_Loop',
  'Sprint_Loop',
  'Jump_Start',
  'Jump_Loop',
  'Jump_Land',
  'Crouch_Idle_Loop',
  'Crouch_Fwd_Loop',
  'Swim_Idle_Loop',
  'Swim_Fwd_Loop',
  'Interact',
  'PickUp_Table',
  'Fixing_Kneeling',
  'Sword_Attack',
  'Punch_Cross',
  'Sitting_Idle_Loop',
  'Sitting_Enter',
  'Sitting_Exit',
  'Hit_Chest',
  'Death01',
] as const;

export interface RetargetOptions {
  /** Override clip names to retarget (defaults to SURVIVAL_CLIP_SELECTION). */
  clipNames?: readonly string[];
  /** Sampling rate in Hz for world-space delta baking (default 24). */
  sampleRate?: number;
  /** Keep horizontal hip displacement (false strips X/Z root motion for game physics). */
  keepRootXZ?: boolean;
}

const _q = new THREE.Quaternion();
const _qInv = new THREE.Quaternion();
const _pWorld = new THREE.Vector3();
const _pInvMat = new THREE.Matrix4();

/**
 * Replaces dots (`.`) with underscores (`_`) on rig nodes so Three.js PropertyBinding
 * never misinterprets `UpperArm.L.quaternion` as nested property `UpperArm -> L -> quaternion`.
 */
export function sanitizeRigBoneNames(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj.name && obj.name.includes('.')) {
      obj.name = obj.name.replace(/\./g, '_');
    }
  });
}

function getDepth(obj: THREE.Object3D): number {
  let d = 0;
  let cur = obj.parent;
  while (cur) {
    d++;
    cur = cur.parent;
  }
  return d;
}

function collectNodesByName(root: THREE.Object3D): Map<string, THREE.Object3D> {
  const map = new Map<string, THREE.Object3D>();
  root.traverse((obj) => {
    if (obj.name) {
      if (!map.has(obj.name)) map.set(obj.name, obj);
      const san = THREE.PropertyBinding.sanitizeNodeName(obj.name);
      if (san && !map.has(san)) map.set(san, obj);
    }
  });
  return map;
}

function lookupBone(map: Map<string, THREE.Object3D>, rawName: string): THREE.Object3D | undefined {
  return (
    map.get(rawName) ||
    map.get(THREE.PropertyBinding.sanitizeNodeName(rawName)) ||
    map.get(rawName.replace(/\./g, '')) ||
    map.get(rawName.replace(/\./g, '_'))
  );
}

/**
 * Computes a world-space quaternion delta retarget from `sourceRoot` (with `sourceClips`)
 * onto `targetRoot` (using `boneMap` from source bone name -> target bone name).
 *
 * Math per bone b (parent before child):
 *   D_world(b, t)      = S_world(b, t) * inv(S_rest_world(b))
 *   T_world(b, t)      = D_world(b, t) * T_rest_world(b)
 *   T_local(b, t)      = inv(T_parent_world(b, t)) * T_world(b, t)
 *
 * Because it operates in world space relative to both rigs' rest poses, it handles
 * differing bone roll axes, Y-up vs Z-up root exports, and FBX/Blender scale cleanly.
 */
export function retargetClipsWorldSpace(
  sourceRoot: THREE.Object3D,
  sourceClips: THREE.AnimationClip[],
  targetRoot: THREE.Object3D,
  boneMap: Record<string, string> = UAL_TO_ADVENTURER_BONES,
  options: RetargetOptions = {}
): THREE.AnimationClip[] {
  const sampleRate = options.sampleRate ?? 24;
  const keepRootXZ = options.keepRootXZ ?? false;
  const wanted = options.clipNames ? new Set(options.clipNames) : null;

  const srcNodes = collectNodesByName(sourceRoot);
  const tgtNodes = collectNodesByName(targetRoot);

  // Build ordered bone pairs (target depth ascending so parent is always solved before child)
  interface BonePair {
    srcName: string;
    tgtName: string;
    srcNode: THREE.Object3D;
    tgtNode: THREE.Object3D;
    srcRestWorldQ: THREE.Quaternion;
    tgtRestWorldQ: THREE.Quaternion;
    tgtRestLocalQ: THREE.Quaternion;
    tgtRestWorldPos: THREE.Vector3;
    tgtRestLocalPos: THREE.Vector3;
  }

  // Put source into reference rest pose (A_TPose if available, otherwise frame 0 bind)
  sourceRoot.updateMatrixWorld(true);
  targetRoot.updateMatrixWorld(true);

  const tPoseClip = sourceClips.find((c) => c.name === 'A_TPose');
  const restMixer = new THREE.AnimationMixer(sourceRoot);
  if (tPoseClip) {
    const a = restMixer.clipAction(tPoseClip);
    a.play();
    restMixer.setTime(0);
    sourceRoot.updateMatrixWorld(true);
  }

  const pairs: BonePair[] = [];
  for (const [srcName, tgtName] of Object.entries(boneMap)) {
    const srcNode = lookupBone(srcNodes, srcName);
    const tgtNode = lookupBone(tgtNodes, tgtName);
    if (!srcNode || !tgtNode) continue;
    pairs.push({
      srcName,
      tgtName,
      srcNode,
      tgtNode,
      srcRestWorldQ: srcNode.getWorldQuaternion(new THREE.Quaternion()),
      tgtRestWorldQ: tgtNode.getWorldQuaternion(new THREE.Quaternion()),
      tgtRestLocalQ: tgtNode.quaternion.clone(),
      tgtRestWorldPos: tgtNode.getWorldPosition(new THREE.Vector3()),
      tgtRestLocalPos: tgtNode.position.clone(),
    });
  }
  pairs.sort((a, b) => getDepth(a.tgtNode) - getDepth(b.tgtNode));

  // Snapshot source rest hip position for height-scaled hip translation
  const hipPair = pairs.find((p) => p.tgtName === 'Hips');
  const srcRestHipWorldPos = hipPair ? hipPair.srcNode.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3();
  const tgtRestHipWorldPos = hipPair ? hipPair.tgtNode.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3();
  const hipScale = srcRestHipWorldPos.y > 0.05 ? tgtRestHipWorldPos.y / srcRestHipWorldPos.y : 1;

  // Save target original transforms so we leave target clean after baking
  const savedTargetLocals = new Map<THREE.Object3D, { p: THREE.Vector3; q: THREE.Quaternion }>();
  targetRoot.traverse((o) => {
    savedTargetLocals.set(o, { p: o.position.clone(), q: o.quaternion.clone() });
  });

  const outClips: THREE.AnimationClip[] = [];

  for (const srcClip of sourceClips) {
    if (wanted && !wanted.has(srcClip.name)) continue;
    if (srcClip.name === 'A_TPose') continue;

    const duration = Math.max(0.05, srcClip.duration);
    const frameCount = Math.max(2, Math.min(96, Math.round(duration * sampleRate) + 1));
    const times = new Float32Array(frameCount);
    const quatBuffers = new Map<BonePair, Float32Array>();
    for (const p of pairs) quatBuffers.set(p, new Float32Array(frameCount * 4));
    const hipPosBuffer = hipPair ? new Float32Array(frameCount * 3) : null;

    restMixer.stopAllAction();
    const action = restMixer.clipAction(srcClip);
    action.reset().play();

    // Reset target pose before baking clip
    for (const [node, saved] of savedTargetLocals.entries()) {
      node.position.copy(saved.p);
      node.quaternion.copy(saved.q);
    }

    for (let f = 0; f < frameCount; f++) {
      const t = (f / (frameCount - 1)) * duration;
      times[f] = t;
      restMixer.setTime(t);
      sourceRoot.updateMatrixWorld(true);

      // Update target bones top-down
      const solvedWorldQ = new Map<THREE.Object3D, THREE.Quaternion>();

      for (const p of pairs) {
        p.srcNode.getWorldQuaternion(_q);
        _qInv.copy(p.srcRestWorldQ).invert();
        // D_world = S_anim_world * inv(S_rest_world)
        const dWorld = _q.clone().multiply(_qInv);
        // T_anim_world = D_world * T_rest_world
        const tAnimWorld = dWorld.multiply(p.tgtRestWorldQ);

        // Parent animated world quaternion
        let parentWorldQ: THREE.Quaternion;
        if (p.tgtNode.parent && solvedWorldQ.has(p.tgtNode.parent)) {
          parentWorldQ = solvedWorldQ.get(p.tgtNode.parent)!;
        } else if (p.tgtNode.parent) {
          parentWorldQ = p.tgtNode.parent.getWorldQuaternion(new THREE.Quaternion());
        } else {
          parentWorldQ = new THREE.Quaternion();
        }

        // T_local = inv(T_parent_world) * T_anim_world
        const tLocal = parentWorldQ.clone().invert().multiply(tAnimWorld).normalize();
        p.tgtNode.quaternion.copy(tLocal);
        solvedWorldQ.set(p.tgtNode, tAnimWorld);

        const buf = quatBuffers.get(p)!;
        buf[f * 4] = tLocal.x;
        buf[f * 4 + 1] = tLocal.y;
        buf[f * 4 + 2] = tLocal.z;
        buf[f * 4 + 3] = tLocal.w;
      }

      // Transfer scaled hip displacement (keep Y bob; optionally strip X/Z root motion)
      if (hipPair && hipPosBuffer) {
        hipPair.srcNode.getWorldPosition(_pWorld);
        const dx = keepRootXZ ? (_pWorld.x - srcRestHipWorldPos.x) * hipScale : 0;
        const dy = (_pWorld.y - srcRestHipWorldPos.y) * hipScale;
        const dz = keepRootXZ ? (_pWorld.z - srcRestHipWorldPos.z) * hipScale : 0;

        const targetWorldHip = new THREE.Vector3(
          tgtRestHipWorldPos.x + dx,
          tgtRestHipWorldPos.y + dy,
          tgtRestHipWorldPos.z + dz
        );
        targetRoot.updateMatrixWorld(true);
        if (hipPair.tgtNode.parent) {
          _pInvMat.copy(hipPair.tgtNode.parent.matrixWorld).invert();
          targetWorldHip.applyMatrix4(_pInvMat);
        }
        hipPosBuffer[f * 3] = targetWorldHip.x;
        hipPosBuffer[f * 3 + 1] = targetWorldHip.y;
        hipPosBuffer[f * 3 + 2] = targetWorldHip.z;
      }
    }

    const tracks: THREE.KeyframeTrack[] = [];
    for (const p of pairs) {
      const cleanName = p.tgtNode.name.replace(/\./g, '_');
      const qTrack = new THREE.QuaternionKeyframeTrack(
        `${cleanName}.quaternion`,
        Array.from(times),
        Array.from(quatBuffers.get(p)!)
      );
      tracks.push(qTrack);
    }
    if (hipPair && hipPosBuffer) {
      const cleanHip = hipPair.tgtNode.name.replace(/\./g, '_');
      tracks.push(
        new THREE.VectorKeyframeTrack(
          `${cleanHip}.position`,
          Array.from(times),
          Array.from(hipPosBuffer)
        )
      );
    }

    const clip = new THREE.AnimationClip(srcClip.name, duration, tracks);
    clip.optimize();
    outClips.push(clip);
  }

  // Restore target to its original clean bind pose
  for (const [node, saved] of savedTargetLocals.entries()) {
    node.position.copy(saved.p);
    node.quaternion.copy(saved.q);
  }
  targetRoot.updateMatrixWorld(true);

  return outClips;
}

import * as THREE from 'three';
import { assetLibrary } from './assetLoader';
import { ModelMaterials } from './models';

export type PlayerActionKind =
  | 'attack'
  | 'pickup'
  | 'interact'
  | 'craft'
  | 'hurt'
  | 'death'
  | 'jump_start'
  | 'jump_land';

export interface PlayerUpdateParams {
  dt: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  isMoving: boolean;
  isSprinting: boolean;
  isCrouching: boolean;
  isSwimming: boolean;
  isGrounded: boolean;
  isResting?: boolean;
  isDead?: boolean;
}

const TOOL_GLB_MAP: Record<string, { assetId: string; rot: [number, number, number]; pos: [number, number, number] }> = {
  stone_axe: { assetId: 'prop_axe', rot: [Math.PI * 0.45, 0, -Math.PI * 0.1], pos: [0, 0.04, 0.06] },
  improved_axe: { assetId: 'prop_axe', rot: [Math.PI * 0.45, 0, -Math.PI * 0.1], pos: [0, 0.04, 0.06] },
  basic_knife: { assetId: 'prop_knife', rot: [Math.PI * 0.4, 0, 0], pos: [0, 0.02, 0.04] },
  torch: { assetId: 'prop_torch', rot: [0.35, 0, 0], pos: [0, 0.06, 0.05] },
  fishing_rod: { assetId: 'prop_rod', rot: [Math.PI * 0.34, 0, 0], pos: [0, 0.05, 0.08] },
  deep_rod: { assetId: 'prop_rod', rot: [Math.PI * 0.34, 0, 0], pos: [0, 0.05, 0.08] },
};

const _boneWorldPos = new THREE.Vector3();
const _boneWorldQuat = new THREE.Quaternion();
const _rootInvQuat = new THREE.Quaternion();
const _rootInvMat = new THREE.Matrix4();
const _localPos = new THREE.Vector3();

/**
 * Rigged GLB survivor controller powered by Quaternius Adventurer (CC0-1.0)
 * and 22 world-space retargeted clips from Quaternius Universal Animation Library (CC0-1.0).
 * Zero primitive humanoid fallback — while the GLB streams locally (~0.5–1.5s),
 * only the soft contact shadow marks the spawn anchor.
 */
export class RiggedPlayerController {
  public readonly root = new THREE.Group();
  public readonly contactShadow: THREE.Mesh;
  public readonly handSlot = new THREE.Group();
  public readonly torchLight: THREE.PointLight;

  private mats: ModelMaterials;
  private castShadow: boolean;
  private model: THREE.Object3D | null = null;
  private wrapper: THREE.Group | null = null;
  private backpackObj: THREE.Object3D | null = null;
  private handBone: THREE.Object3D | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private actions = new Map<string, THREE.AnimationAction>();
  private activeAction: THREE.AnimationAction | null = null;
  private activeName = '';
  private oneShotTimer = 0;
  private oneShotPriority = false;
  private ready = false;
  private disposed = false;

  private currentTool: string | null = null;
  private backpackVisible = false;
  private toolToken = 0;
  private wasGrounded = true;
  private deadLocked = false;
  public readonly readyPromise: Promise<void>;

  constructor(mats: ModelMaterials, castShadow: boolean) {
    this.mats = mats;
    this.castShadow = castShadow;
    this.root.name = 'player';

    this.contactShadow = new THREE.Mesh(new THREE.CircleGeometry(0.68, 20), mats.contactShadow);
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.y = 0.03;
    this.root.add(this.contactShadow);

    this.handSlot.name = 'hand_slot';
    this.root.add(this.handSlot);

    this.torchLight = new THREE.PointLight('#ff9a3d', 0, 14, 1.5);
    this.torchLight.position.set(0, 0.55, 0.25);
    this.handSlot.add(this.torchLight);

    this.readyPromise = this.loadCharacter();
  }

  public isReady(): boolean {
    return this.ready;
  }

  public getActiveClip(): string {
    return this.activeName;
  }

  private async loadCharacter(): Promise<void> {
    try {
      const cached = await assetLibrary.load('player_adventurer');
      if (this.disposed) return;

      const clips = await assetLibrary.getRetargetedPlayerClips(cached);
      if (this.disposed) return;

      const inst = assetLibrary.instantiate(cached, this.castShadow);
      this.wrapper = inst.wrapper;
      this.model = inst.model;

      // Locate sculpted Backpack mesh & right-hand bone (supporting sanitized or raw names)
      this.backpackObj =
        this.model.getObjectByName('Backpack') ||
        this.findBySubstring(this.model, 'backpack');
      if (this.backpackObj) {
        this.backpackObj.visible = this.backpackVisible;
      }

      this.handBone =
        this.model.getObjectByName('Hand_R') ||
        this.model.getObjectByName('HandR') ||
        this.model.getObjectByName('Hand.R') ||
        null;

      this.root.add(this.wrapper);

      // Build AnimationMixer and cache every retargeted clip action
      this.mixer = new THREE.AnimationMixer(this.model);
      for (const clip of clips) {
        const act = this.mixer.clipAction(clip);
        this.actions.set(clip.name, act);
      }

      this.playStateClip('Idle_Loop', 0.01, true);
      this.ready = true;
      // Refresh tool if equipped before load resolved
      if (this.currentTool) {
        const tool = this.currentTool;
        this.currentTool = null;
        this.setTool(tool);
      }
    } catch (err) {
      console.error('Failed to load Adventurer GLB player character:', err);
    }
  }

  private findBySubstring(root: THREE.Object3D, key: string): THREE.Object3D | null {
    const low = key.toLowerCase();
    let found: THREE.Object3D | null = null;
    root.traverse((obj) => {
      if (!found && obj.name.toLowerCase().includes(low)) found = obj;
    });
    return found;
  }

  private playStateClip(name: string, fadeSec: number, loop: boolean, timeScale = 1.0): void {
    if (!this.mixer) return;
    const next = this.actions.get(name);
    if (!next) return;

    next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    next.clampWhenFinished = !loop;
    next.timeScale = timeScale;

    if (this.activeAction === next) return;

    next.reset().setEffectiveWeight(1).play();
    if (this.activeAction) {
      this.activeAction.crossFadeTo(next, fadeSec, false);
    } else {
      next.fadeIn(fadeSec);
    }
    this.activeAction = next;
    this.activeName = name;
  }

  public triggerAction(kind: PlayerActionKind): void {
    if (!this.ready || !this.mixer || this.deadLocked) return;

    switch (kind) {
      case 'death':
        this.deadLocked = true;
        this.oneShotTimer = 999;
        this.oneShotPriority = true;
        this.playStateClip('Death01', 0.14, false, 1.0);
        break;
      case 'hurt':
        this.oneShotTimer = 0.42;
        this.oneShotPriority = true;
        this.playStateClip('Hit_Chest', 0.08, false, 1.15);
        break;
      case 'attack':
        this.oneShotTimer = 0.48;
        this.oneShotPriority = false;
        this.playStateClip(
          this.currentTool ? 'Sword_Attack' : 'Punch_Cross',
          0.08,
          false,
          1.25
        );
        break;
      case 'pickup':
        this.oneShotTimer = 0.52;
        this.oneShotPriority = false;
        this.playStateClip('PickUp_Table', 0.1, false, 1.25);
        break;
      case 'interact':
        this.oneShotTimer = 0.55;
        this.oneShotPriority = false;
        this.playStateClip('Interact', 0.1, false, 1.2);
        break;
      case 'craft':
        this.oneShotTimer = 0.95;
        this.oneShotPriority = false;
        this.playStateClip('Fixing_Kneeling', 0.14, false, 1.05);
        break;
      case 'jump_start':
        this.oneShotTimer = 0.24;
        this.oneShotPriority = false;
        this.playStateClip('Jump_Start', 0.08, false, 1.2);
        break;
      case 'jump_land':
        this.oneShotTimer = 0.22;
        this.oneShotPriority = false;
        this.playStateClip('Jump_Land', 0.08, false, 1.25);
        break;
    }
  }

  public resetAlive(): void {
    this.deadLocked = false;
    this.oneShotTimer = 0;
    this.oneShotPriority = false;
    if (this.ready) {
      this.playStateClip('Idle_Loop', 0.12, true, 1.0);
    }
  }

  public setBackpackVisible(visible: boolean): void {
    this.backpackVisible = visible;
    if (this.backpackObj) {
      this.backpackObj.visible = visible;
    }
  }

  public setTool(toolId: string | null): void {
    if (toolId === this.currentTool) return;
    this.currentTool = toolId;
    const token = ++this.toolToken;

    // Clear previous tool mesh (keep torchLight at index 0)
    while (this.handSlot.children.length > 1) {
      this.handSlot.remove(this.handSlot.children[1]);
    }
    this.torchLight.intensity = 0;
    if (!toolId) return;

    const spec = TOOL_GLB_MAP[toolId];
    if (spec) {
      if (toolId === 'torch') {
        this.torchLight.intensity = 2.8;
      }
      assetLibrary
        .load(spec.assetId)
        .then((cached) => {
          if (this.disposed || token !== this.toolToken) return;
          const inst = assetLibrary.instantiate(cached, this.castShadow);
          inst.wrapper.rotation.set(spec.rot[0], spec.rot[1], spec.rot[2]);
          inst.wrapper.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
          this.handSlot.add(inst.wrapper);
        })
        .catch(() => {
          // Silently skip if prop fails to load
        });
      return;
    }

    // Minimal forged tool geometry only for tools without dedicated GLBs (pickaxe/spear)
    const tg = new THREE.Group();
    if (toolId === 'stone_pickaxe' || toolId === 'improved_pickaxe') {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.78, 6), this.mats.woodLight);
      handle.rotation.x = Math.PI / 2;
      handle.position.z = 0.22;
      tg.add(handle);
      const headMat = toolId === 'improved_pickaxe' ? this.mats.metal : this.mats.rock;
      const pick = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.075, 0.075), headMat);
      pick.position.set(0, 0.04, 0.56);
      tg.add(pick);
    } else if (toolId === 'wooden_spear') {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.025, 1.85, 6), this.mats.woodLight);
      shaft.rotation.x = Math.PI / 2;
      shaft.position.z = 0.48;
      tg.add(shaft);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.24, 5), this.mats.rockDark);
      tip.rotation.x = Math.PI / 2;
      tip.position.z = 1.46;
      tg.add(tip);
    }
    this.handSlot.add(tg);
  }

  public update(params: PlayerUpdateParams): void {
    this.root.position.set(params.x, params.y, params.z);
    this.root.rotation.y = params.yaw;
    this.contactShadow.visible = !params.isSwimming;
    this.contactShadow.position.y = 0.035;

    if (!this.mixer || !this.ready) return;

    if (params.isDead && !this.deadLocked) {
      this.triggerAction('death');
    }

    // Detect jump takeoff & landing transitions
    if (!params.isSwimming && !this.deadLocked) {
      if (this.wasGrounded && !params.isGrounded) {
        this.triggerAction('jump_start');
      } else if (!this.wasGrounded && params.isGrounded && !params.isMoving) {
        this.triggerAction('jump_land');
      }
    }
    this.wasGrounded = params.isGrounded;

    // One-shot countdown
    if (this.oneShotTimer > 0 && !this.deadLocked) {
      this.oneShotTimer -= params.dt;
      if (params.isMoving && !this.oneShotPriority && this.oneShotTimer < 0.22) {
        this.oneShotTimer = 0;
      }
    }

    // Choose locomotion / state clip when not locked by a one-shot
    if (!this.deadLocked && this.oneShotTimer <= 0) {
      if (params.isResting) {
        this.playStateClip('Sitting_Idle_Loop', 0.2, true, 1.0);
      } else if (params.isSwimming) {
        this.playStateClip(
          params.isMoving ? 'Swim_Fwd_Loop' : 'Swim_Idle_Loop',
          0.18,
          true,
          params.isMoving ? 1.05 : 1.0
        );
      } else if (!params.isGrounded) {
        this.playStateClip('Jump_Loop', 0.14, true, 1.0);
      } else if (params.isCrouching) {
        this.playStateClip(
          params.isMoving ? 'Crouch_Fwd_Loop' : 'Crouch_Idle_Loop',
          0.16,
          true,
          params.isMoving ? 1.0 : 1.0
        );
      } else if (params.isMoving) {
        if (params.isSprinting) {
          this.playStateClip('Sprint_Loop', 0.14, true, THREE.MathUtils.clamp(params.speed / 8.5, 0.9, 1.35));
        } else if (params.speed > 5.2) {
          this.playStateClip('Jog_Fwd_Loop', 0.14, true, THREE.MathUtils.clamp(params.speed / 6.0, 0.85, 1.25));
        } else {
          // Foot-matched walk cycle so feet plant naturally without skating
          this.playStateClip('Walk_Loop', 0.14, true, THREE.MathUtils.clamp(params.speed / 4.2, 0.82, 1.35));
        }
      } else {
        const idleClip = this.currentTool === 'torch' ? 'Idle_Torch_Loop' : 'Idle_Loop';
        this.playStateClip(idleClip, 0.18, true, 1.0);
      }
    }

    this.mixer.update(params.dt);

    // Anchor equipped tool slot to Hand_R bone in player-local meters (avoids bone scale distortion)
    if (this.handBone) {
      this.root.updateMatrixWorld(true);
      this.handBone.getWorldPosition(_boneWorldPos);
      this.handBone.getWorldQuaternion(_boneWorldQuat);

      _rootInvMat.copy(this.root.matrixWorld).invert();
      _localPos.copy(_boneWorldPos).applyMatrix4(_rootInvMat);
      this.handSlot.position.copy(_localPos);

      this.root.getWorldQuaternion(_rootInvQuat).invert();
      this.handSlot.quaternion.copy(_rootInvQuat).multiply(_boneWorldQuat);
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.mixer?.stopAllAction();
    this.actions.clear();
    if (this.wrapper) {
      this.root.remove(this.wrapper);
    }
  }
}

import * as THREE from "three";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { attachRedDot } from "./weapons/m4a1Optic";

export type Stance = "stand" | "crouch" | "prone";

export interface SoldierPose {
  speed: number;
  stance: Stance;
  lean: number;
  grounded: boolean;
  vaulting: boolean;
  sliding: boolean;
  sprinting: boolean;
  time: number;
  pitch: number;
  ads: boolean;
}

const ARM_BONES = [
  "RightShoulder",
  "RightArm",
  "RightForeArm",
  "RightHand",
  "LeftShoulder",
  "LeftArm",
  "LeftForeArm",
  "LeftHand",
  "Spine01",
  "Spine02",
] as const;

export class SoldierAvatar {
  readonly group = new THREE.Group();
  private mixer: THREE.AnimationMixer | null = null;
  private walk: THREE.AnimationAction | null = null;
  private run: THREE.AnimationAction | null = null;
  private current: THREE.AnimationAction | null = null;
  private readonly model = new THREE.Group();
  private readonly bones = new Map<string, THREE.Object3D>();
  private readonly rest = new Map<string, THREE.Quaternion>();
  private rifle: THREE.Object3D | null = null;
  private hips: THREE.Object3D | null = null;
  private head: THREE.Object3D | null = null;
  private proneBlend = 0;
  private crouchBlend = 0;

  constructor() {
    this.group.add(this.model);
  }

  async load(gltf: GLTF, rifleSource: THREE.Object3D): Promise<void> {
    const scene = gltf.scene;
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = false;
      }
      if (obj.name) {
        this.bones.set(obj.name, obj);
        this.rest.set(obj.name, obj.quaternion.clone());
      }
    });
    scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(scene);
    const height = Math.max(0.001, box.max.y - box.min.y);
    scene.scale.multiplyScalar(1.8 / height);
    scene.position.y -= box.min.y * (1.8 / height);
    this.model.add(scene);

    this.mixer = new THREE.AnimationMixer(scene);
    const walkClip = gltf.animations.find((item) => item.name === "walk") ?? gltf.animations[0];
    const runClip = gltf.animations.find((item) => item.name === "run") ?? walkClip;
    if (walkClip) this.walk = this.mixer.clipAction(walkClip);
    if (runClip) this.run = this.mixer.clipAction(runClip);

    this.hips = this.bone("Hips");
    this.head = this.bone("Head");

    this.rifle = rifleSource.clone(true);
    this.rifle.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.frustumCulled = false;
      }
    });
    this.rifle.rotation.y = Math.PI;
    this.rifle.updateMatrixWorld(true);
    const rifleBox = new THREE.Box3().setFromObject(this.rifle);
    const rifleSize = rifleBox.getSize(new THREE.Vector3());
    const rifleLen = Math.max(rifleSize.x, rifleSize.y, rifleSize.z, 0.001);
    this.rifle.scale.multiplyScalar(0.86 / rifleLen);
    attachRedDot(this.rifle);
    this.model.add(this.rifle);
  }

  setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  update(pose: SoldierPose, dt: number): void {
    const moving = pose.speed > 0.18 && pose.grounded && !pose.vaulting && pose.stance === "stand" && !pose.sliding;
    let next: THREE.AnimationAction | null = null;
    if (moving && (pose.sprinting || pose.speed > 4.6)) next = this.run ?? this.walk;
    else if (moving) next = this.walk;
    if (next !== this.current) {
      this.current?.fadeOut(0.18);
      if (next) next.reset().fadeIn(0.18).play();
      this.current = next;
    }
    if (!next) {
      this.mixer?.stopAllAction();
      this.current = null;
      this.restoreRestPose();
    }
    this.mixer?.update(dt);

    this.crouchBlend = THREE.MathUtils.damp(this.crouchBlend, pose.stance === "crouch" || pose.sliding ? 1 : 0, 8, dt);
    this.proneBlend = THREE.MathUtils.damp(this.proneBlend, pose.stance === "prone" ? 1 : 0, 7, dt);

    this.applyCrouch(this.crouchBlend * (1 - this.proneBlend));
    this.applyProne(this.proneBlend);
    this.applyRifleGrip(pose);

    this.model.rotation.z = THREE.MathUtils.damp(this.model.rotation.z, pose.lean * 0.12, 10, dt);
    this.model.position.y = THREE.MathUtils.damp(this.model.position.y, pose.vaulting ? 0.12 : 0, 10, dt);
    if (this.head) {
      this.head.rotation.x = THREE.MathUtils.damp(this.head.rotation.x, pose.pitch * 0.35, 8, dt);
    }
  }

  private applyCrouch(amount: number): void {
    if (amount <= 0.001) return;
    this.offset("LeftUpLeg", 0.95 * amount, 0, 0);
    this.offset("RightUpLeg", 0.95 * amount, 0, 0);
    this.offset("LeftLeg", -1.45 * amount, 0, 0);
    this.offset("RightLeg", -1.45 * amount, 0, 0);
    this.offset("Spine", 0.18 * amount, 0, 0);
    if (this.hips) this.hips.position.y -= 0.28 * amount;
  }

  private applyProne(amount: number): void {
    if (amount <= 0.001) return;
    if (this.hips) {
      this.hips.position.y = THREE.MathUtils.lerp(this.hips.position.y, 0.16, amount);
            this.offset("Hips", 1.45 * amount, 0, 0);
    }
    this.offset("Spine", -0.18 * amount, 0, 0);
    this.offset("Spine01", -0.12 * amount, 0, 0);
    this.offset("neck", -0.55 * amount, 0, 0);
    this.offset("Head", -0.35 * amount, 0, 0);
    this.offset("LeftUpLeg", -0.15 * amount, 0, 0.08 * amount);
    this.offset("RightUpLeg", -0.15 * amount, 0, -0.08 * amount);
    this.offset("LeftLeg", 0.08 * amount, 0, 0);
    this.offset("RightLeg", 0.08 * amount, 0, 0);
    this.offset("LeftFoot", 0.45 * amount, 0, 0);
    this.offset("RightFoot", 0.45 * amount, 0, 0);
  }

  private applyRifleGrip(pose: SoldierPose): void {
    if (!this.rifle) return;
    const sprint = pose.sprinting && pose.stance === "stand" && !pose.ads;
    const prone = this.proneBlend;
    const bob = sprint ? Math.sin(pose.time * 10) * 0.015 : Math.sin(pose.time * 2.2) * 0.004;

    const holdY = THREE.MathUtils.lerp(1.22, 0.34, prone) + (pose.stance === "crouch" ? -0.2 : 0) + bob;
    const holdZ = THREE.MathUtils.lerp(0.28, 0.55, prone);
    this.rifle.position.set(sprint ? 0.02 : 0.05, holdY, holdZ);
    this.rifle.rotation.set(
      sprint ? 0.15 : 0.02,
      Math.PI / 2 + (sprint ? 0.7 : 0),
      sprint ? -0.25 : 0,
    );

    if (prone < 0.5) {
      this.model.updateMatrixWorld(true);
      const grip = this.rifle.localToWorld(new THREE.Vector3(0.02, 0.0, -0.05));
      const guard = this.rifle.localToWorld(new THREE.Vector3(-0.02, 0.0, 0.18));
      this.aimArm("Right", grip);
      this.aimArm("Left", guard);
    }
  }

  private aimArm(side: "Left" | "Right", target: THREE.Vector3): void {
    const upper = this.bone(`${side}Arm`);
    const fore = this.bone(`${side}ForeArm`);
    const hand = this.bone(`${side}Hand`);
    if (!upper || !fore || !hand) return;
    upper.lookAt(target);
    upper.rotateX(Math.PI / 2);
    fore.lookAt(target);
    fore.rotateX(Math.PI / 2);
  }

  private restoreRestPose(): void {
    for (const [name, quat] of this.rest) {
      const bone = this.bones.get(name);
      if (bone) bone.quaternion.copy(quat);
    }
  }

  private offset(name: string, x: number, y: number, z: number): void {
    const bone = this.bone(name);
    if (!bone) return;
    bone.rotateX(x);
    bone.rotateY(y);
    bone.rotateZ(z);
  }

  private bone(name: string): THREE.Object3D | null {
    return this.bones.get(name) ?? null;
  }
}

void ARM_BONES;

import * as THREE from "three";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";

export type Stance = "stand" | "crouch" | "prone";

export interface SoldierPose {
  speed: number;
  stance: Stance;
  lean: number;
  grounded: boolean;
  vaulting: boolean;
  sliding: boolean;
  time: number;
  pitch: number;
  ads: boolean;
}

export class SoldierAvatar {
  readonly group = new THREE.Group();
  private mixer: THREE.AnimationMixer | null = null;
  private idle: THREE.AnimationAction | null = null;
  private walk: THREE.AnimationAction | null = null;
  private run: THREE.AnimationAction | null = null;
  private current: THREE.AnimationAction | null = null;
  private readonly model = new THREE.Group();
  private rifle: THREE.Object3D | null = null;
  private spine: THREE.Object3D | null = null;
  private head: THREE.Object3D | null = null;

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
    });
    scene.rotation.y = 0;
    this.model.add(scene);

    this.mixer = new THREE.AnimationMixer(scene);
    const clip = (name: string): THREE.AnimationClip | undefined =>
      gltf.animations.find((item) => item.name === name);
    const idleClip = clip("Idle") ?? gltf.animations[0];
    const walkClip = clip("Walk") ?? idleClip;
    const runClip = clip("Run") ?? walkClip;
    if (idleClip) {
      this.idle = this.mixer.clipAction(idleClip);
      this.idle.play();
      this.current = this.idle;
    }
    if (walkClip) this.walk = this.mixer.clipAction(walkClip);
    if (runClip) this.run = this.mixer.clipAction(runClip);

    this.spine = scene.getObjectByName("mixamorig:Spine1") ?? scene.getObjectByName("mixamorigSpine1") ?? null;
    this.head = scene.getObjectByName("mixamorig:Head") ?? scene.getObjectByName("mixamorigHead") ?? null;
    const hand =
      scene.getObjectByName("mixamorig:RightHand") ??
      scene.getObjectByName("mixamorigRightHand") ??
      null;
    if (hand) {
      this.rifle = rifleSource.clone(true);
      this.rifle.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.castShadow = true;
          obj.frustumCulled = false;
        }
      });
      this.rifle.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(this.rifle);
      const size = box.getSize(new THREE.Vector3());
      const longest = Math.max(size.x, size.y, size.z, 0.001);
      this.rifle.scale.multiplyScalar(0.78 / longest);
      if (size.x >= size.z) this.rifle.rotation.y = Math.PI / 2;
      this.rifle.position.set(0.05, 0.08, 0.02);
      hand.add(this.rifle);
      hand.updateWorldMatrix(true, false);
      const handScale = new THREE.Vector3();
      hand.getWorldScale(handScale);
      const inv = 1 / Math.max(handScale.x, 0.0001);
      this.rifle.scale.multiplyScalar(inv);
      this.rifle.position.multiplyScalar(inv);
    }
  }

  setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  update(pose: SoldierPose, dt: number): void {
    this.mixer?.update(dt);

    const moving = pose.speed > 0.18 && pose.grounded && !pose.vaulting;
    let next = this.idle;
    if (moving && pose.speed > 4.6) next = this.run ?? this.walk;
    else if (moving) next = this.walk ?? this.idle;
    if (next && next !== this.current) {
      next.reset().play();
      if (this.current) this.current.crossFadeTo(next, 0.22, false);
      this.current = next;
    }

    let y = 0;
    let pitch = 0;
    let scaleY = 1;
    if (pose.stance === "crouch") {
      y = -0.18;
      scaleY = 0.78;
      pitch = 0.12;
    } else if (pose.stance === "prone") {
      y = 0.02;
      scaleY = 0.42;
      pitch = 1.15;
    }
    if (pose.sliding) {
      y = -0.22;
      pitch = 0.48;
      scaleY = 0.7;
    }
    if (pose.vaulting) y = 0.18;
    if (!pose.grounded) y += 0.03;

    this.model.position.y = THREE.MathUtils.damp(this.model.position.y, y, 10, dt);
    this.model.scale.y = THREE.MathUtils.damp(this.model.scale.y, scaleY, 10, dt);
    this.group.rotation.x = THREE.MathUtils.damp(this.group.rotation.x, pitch, 8, dt);
    this.model.rotation.z = THREE.MathUtils.damp(this.model.rotation.z, pose.lean * 0.18, 10, dt);

    if (this.spine) {
      this.spine.rotation.x = THREE.MathUtils.damp(this.spine.rotation.x, pose.pitch * 0.35 + (pose.ads ? 0.08 : 0), 8, dt);
    }
    if (this.head) {
      this.head.rotation.x = THREE.MathUtils.damp(this.head.rotation.x, pose.pitch * 0.45, 8, dt);
    }
  }
}

import * as THREE from "three";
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

export interface SwatClips {
  idle: THREE.AnimationClip;
  walk: THREE.AnimationClip;
  run: THREE.AnimationClip;
  crouch: THREE.AnimationClip;
  prone: THREE.AnimationClip;
}

const STANCE_Y: Record<Stance, number> = {
  stand: 0,
  crouch: 0,
  prone: 0.02,
};

export class SoldierAvatar {
  readonly group = new THREE.Group();
  private mixer: THREE.AnimationMixer | null = null;
  private actions: Partial<Record<keyof SwatClips, THREE.AnimationAction>> = {};
  private current: THREE.AnimationAction | null = null;
  private readonly model = new THREE.Group();
  private rifle: THREE.Object3D | null = null;
  private mount: THREE.Group | null = null;
  private root: THREE.Object3D | null = null;
  private rightHand: THREE.Object3D | null = null;
  private leftHand: THREE.Object3D | null = null;
  private rightMiddle: THREE.Object3D | null = null;
  private stanceOffsets: Record<Stance, number> = { ...STANCE_Y };
  skipUpdates = false;
  firstPersonHold = false;
  adsHold = false;

  get heldRifle(): THREE.Object3D | null {
    return this.rifle;
  }

  get rootObject(): THREE.Object3D | null {
    return this.root;
  }

  constructor() {
    this.group.add(this.model);
  }

  async load(swat: THREE.Group, clips: SwatClips, rifleSource: THREE.Object3D, hostile = false): Promise<void> {
    swat.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = false;
        if (hostile) tintHostile(obj);
      }
    });
    swat.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(swat);
    const height = Math.max(0.001, box.max.y - box.min.y);
    if (height > 3 || height < 1.2) swat.scale.multiplyScalar(1.82 / height);
    this.root = swat;
    swat.rotation.y = Math.PI;
    this.model.add(swat);

    this.mixer = new THREE.AnimationMixer(swat);
    (Object.keys(clips) as Array<keyof SwatClips>).forEach((key) => {
      const action = this.mixer!.clipAction(clips[key]);
      action.enabled = true;
      this.actions[key] = action;
    });
    this.actions.idle?.play();
    this.current = this.actions.idle ?? null;
    this.mixer.update(0);
    swat.updateMatrixWorld(true);

    this.rightHand =
      swat.getObjectByName("mixamorigRightHand") ??
      swat.getObjectByName("mixamorig:RightHand") ??
      null;
    this.leftHand =
      swat.getObjectByName("mixamorigLeftHand") ??
      swat.getObjectByName("mixamorig:LeftHand") ??
      null;
    this.rightMiddle =
      swat.getObjectByName("mixamorigRightHandMiddle1") ??
      swat.getObjectByName("mixamorig:RightHandMiddle1") ??
      null;

    this.rifle = rifleSource.clone(true);
    this.rifle.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.frustumCulled = false;
      }
    });
    this.prepareRifle(this.rifle);
    attachRedDot(this.rifle);

    if (this.rightHand) {
      this.rightHand.updateWorldMatrix(true, false);
      const handScale = new THREE.Vector3();
      this.rightHand.getWorldScale(handScale);
      const mount = new THREE.Group();
      mount.name = "RifleMount";
      mount.scale.setScalar(1 / Math.max(handScale.x, 0.0001));
      this.rightHand.add(mount);
      mount.add(this.rifle);
      this.mount = mount;
      this.alignRifle();
    } else {
      this.model.add(this.rifle);
    }

    this.calibrateStanceOffsets();
  }

  probe(): Record<string, unknown> {
    const rifleBox = this.rifle ? new THREE.Box3().setFromObject(this.rifle) : null;
    const muzzle = this.rifle?.getObjectByName("muzzle");
    const trigger = this.rifle?.getObjectByName("trigger");
    const head = this.root?.getObjectByName("mixamorigHead") ?? this.root?.getObjectByName("mixamorig:Head");
    const muzzlePos = new THREE.Vector3();
    const triggerPos = new THREE.Vector3();
    const headPos = new THREE.Vector3();
    const handPos = new THREE.Vector3();
    muzzle?.getWorldPosition(muzzlePos);
    trigger?.getWorldPosition(triggerPos);
    head?.getWorldPosition(headPos);
    this.rightHand?.getWorldPosition(handPos);
    return {
      rifleParent: this.rifle?.parent?.name ?? null,
      rifleScale: this.rifle?.scale.toArray() ?? null,
      rifleBox: rifleBox ? { min: rifleBox.min.toArray(), max: rifleBox.max.toArray() } : null,
      modelY: this.model.position.y,
      stanceOffsets: this.stanceOffsets,
      muzzle: muzzle ? muzzlePos.toArray() : null,
      trigger: trigger ? triggerPos.toArray() : null,
      head: head ? headPos.toArray() : null,
      rightHand: this.rightHand ? handPos.toArray() : null,
      barrel: muzzle && trigger ? muzzlePos.clone().sub(triggerPos).normalize().toArray() : null,
      meshes: this.meshNames(),
      lowestY: this.lowestSkinnedY(),
      bodyBox: this.bodyBox(),
    };
  }

  private bodyBox(): { min: number[]; max: number[] } | null {
    const box = new THREE.Box3();
    let found = false;
    this.model.traverse((obj) => {
      if (!(obj instanceof THREE.SkinnedMesh)) return;
      obj.skeleton.update();
      const precise = new THREE.Box3().setFromObject(obj, true);
      box.union(precise);
      found = true;
    });
    return found ? { min: box.min.toArray(), max: box.max.toArray() } : null;
  }

  meshNames(): Array<{ name: string; visible: boolean }> {
    const names: Array<{ name: string; visible: boolean }> = [];
    this.root?.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.SkinnedMesh) {
        names.push({ name: obj.name, visible: obj.visible });
      }
    });
    return names;
  }

  setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  setHeadHidden(hidden: boolean): void {
    this.root?.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) && !(obj instanceof THREE.SkinnedMesh)) return;
      const name = obj.name.toLowerCase();
      if (/head|eye|visor|hat|helmet|hair/.test(name)) obj.visible = !hidden;
    });
  }

  setFirstPersonBody(hidden: boolean): void {
    this.root?.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) && !(obj instanceof THREE.SkinnedMesh)) return;
      obj.visible = true;
    });
    this.setHeadHidden(hidden);
  }

  getMagazine(): THREE.Object3D | null {
    return this.rifle?.getObjectByName("magazine") ?? this.rifle?.getObjectByName("Magazine") ?? null;
  }

  update(pose: SoldierPose, dt: number): void {
    if (this.skipUpdates) return;
    let next = this.actions.idle ?? null;
    if (pose.stance === "prone") next = this.actions.prone ?? next;
    else if (pose.stance === "crouch" || pose.sliding) next = this.actions.crouch ?? next;
    else if (pose.speed > 0.18 && pose.grounded && !pose.vaulting) {
      next = pose.sprinting || pose.speed > 4.6 ? (this.actions.run ?? this.actions.walk ?? next) : (this.actions.walk ?? next);
    }
    if (next && next !== this.current) {
      next.reset().play();
      if (this.current) this.current.crossFadeTo(next, 0.18, false);
      this.current = next;
    }
    this.mixer?.update(dt);
    this.alignRifle();
    this.model.rotation.z = THREE.MathUtils.damp(this.model.rotation.z, pose.lean * 0.08, 10, dt);
    this.model.position.y = this.stanceOffsets[pose.stance] ?? 0;
    if (pose.stance === "prone") {
      this.model.updateMatrixWorld(true);
      const lowest = this.lowestSkinnedY();
      if (Number.isFinite(lowest)) this.model.position.y -= lowest;
    }
  }

  playDeath(): void {
    this.model.rotation.x = -1.35;
    this.model.position.y = 0.18;
  }

  resetPose(): void {
    this.model.rotation.x = 0;
    this.model.position.y = this.stanceOffsets.stand;
  }

  private calibrateStanceOffsets(): void {
    (["stand", "crouch", "prone"] as Stance[]).forEach((stance) => {
      const action =
        stance === "prone" ? this.actions.prone : stance === "crouch" ? this.actions.crouch : this.actions.idle;
      this.actions.idle?.stop();
      this.actions.crouch?.stop();
      this.actions.prone?.stop();
      action?.reset().play();
      this.mixer?.update(0);
      this.model.position.y = 0;
      this.model.updateMatrixWorld(true);
      const lowest = this.lowestSkinnedY();
      this.stanceOffsets[stance] = Number.isFinite(lowest) ? (stance === "prone" ? 0.0 : 0.004) - lowest : STANCE_Y[stance];
    });
    this.actions.crouch?.stop();
    this.actions.prone?.stop();
    this.actions.idle?.reset().play();
    this.current = this.actions.idle ?? null;
    this.mixer?.update(0);
    this.model.position.y = this.stanceOffsets.stand;
  }

  private lowestSkinnedY(): number {
    let lowest = Infinity;
    const vertex = new THREE.Vector3();
    this.model.traverse((obj) => {
      if (!(obj instanceof THREE.SkinnedMesh)) return;
      obj.skeleton.update();
      obj.updateWorldMatrix(true, false);
      const count = obj.geometry.attributes.position.count;
      for (let i = 0; i < count; i += 1) {
        obj.getVertexPosition(i, vertex);
        obj.localToWorld(vertex);
        if (vertex.y < lowest) lowest = vertex.y;
      }
    });
    if (!Number.isFinite(lowest)) {
      const box = new THREE.Box3().setFromObject(this.model, true);
      lowest = box.min.y;
    }
    return lowest;
  }

  private prepareRifle(rifle: THREE.Object3D): void {
    rifle.position.set(0, 0, 0);
    rifle.rotation.set(0, 0, 0);
    rifle.updateMatrixWorld(true);
    const rifleBox = new THREE.Box3().setFromObject(rifle);
    const rifleSize = rifleBox.getSize(new THREE.Vector3());
    const rifleLen = Math.max(rifleSize.x, rifleSize.y, rifleSize.z, 0.001);
    rifle.scale.multiplyScalar(0.86 / rifleLen);
    rifle.updateMatrixWorld(true);

    const muzzle = rifle.getObjectByName("muzzle");
    const trigger = rifle.getObjectByName("trigger");
    if (muzzle && trigger) {
      const muzzlePos = new THREE.Vector3();
      const triggerPos = new THREE.Vector3();
      muzzle.getWorldPosition(muzzlePos);
      trigger.getWorldPosition(triggerPos);
      const barrel = muzzlePos.sub(triggerPos).normalize();
      const align = new THREE.Quaternion().setFromUnitVectors(barrel, new THREE.Vector3(0, 0, 1));
      rifle.quaternion.premultiply(align);
      rifle.updateMatrixWorld(true);
    }

    const grip = new THREE.Vector3();
    if (trigger) trigger.getWorldPosition(grip);
    grip.y -= 0.028;
    rifle.position.sub(grip);
  }

  private alignRifle(): void {
    if (!this.mount || !this.rightHand || !this.leftHand) return;
    this.rightHand.updateWorldMatrix(true, false);
    this.leftHand.updateWorldMatrix(true, false);

    const handPos = new THREE.Vector3();
    const leftPos = new THREE.Vector3();
    this.rightHand.getWorldPosition(handPos);
    this.leftHand.getWorldPosition(leftPos);

    const palm = handPos.clone();
    if (this.rightMiddle) {
      const middle = new THREE.Vector3();
      this.rightMiddle.getWorldPosition(middle);
      const finger = middle.sub(handPos);
      if (finger.lengthSq() > 1e-8) palm.addScaledVector(finger.normalize(), 0.038);
    }
    const basis = this.group.getWorldQuaternion(new THREE.Quaternion());
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(basis);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(basis);
    if (this.firstPersonHold) {
      palm.y += this.adsHold ? 0.28 : 0.1;
      palm.addScaledVector(forward, this.adsHold ? 0.08 : 0.06);
      palm.addScaledVector(right, this.adsHold ? -0.02 : 0.0);
    }

    const barrel = this.firstPersonHold ? forward.clone() : leftPos.sub(handPos);
    if (!this.firstPersonHold && barrel.lengthSq() < 0.0025) {
      barrel.copy(forward);
    }
    barrel.normalize();

    const upHint = Math.abs(barrel.y) > 0.92 ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 1, 0);
    const rightAxis = new THREE.Vector3().crossVectors(upHint, barrel);
    if (rightAxis.lengthSq() < 1e-8) rightAxis.set(1, 0, 0);
    rightAxis.normalize();
    const up = new THREE.Vector3().crossVectors(barrel, rightAxis).normalize();
    const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(rightAxis, up, barrel));

    const desired = new THREE.Matrix4().compose(palm, quat, new THREE.Vector3(1, 1, 1));
    const local = new THREE.Matrix4().copy(this.rightHand.matrixWorld).invert().multiply(desired);
    local.decompose(this.mount.position, this.mount.quaternion, this.mount.scale);
  }
}

function tintHostile(mesh: THREE.Mesh): void {
  const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  const tinted = materials.map((material) => {
    const clone = material.clone();
    if ("color" in clone && clone.color instanceof THREE.Color) {
      clone.color.setRGB(2.6, 2.15, 1.05);
    }
    if ("emissive" in clone && clone.emissive instanceof THREE.Color) {
      clone.emissive.set(0x6a5a28);
      if ("emissiveIntensity" in clone) clone.emissiveIntensity = 0.22;
    }
    return clone;
  });
  mesh.material = Array.isArray(mesh.material) ? tinted : tinted[0];
}

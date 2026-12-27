import * as THREE from "three";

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

  constructor() {
    this.group.add(this.model);
  }

  async load(swat: THREE.Group, clips: SwatClips, rifleSource: THREE.Object3D): Promise<void> {
    swat.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = false;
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
  }

  probe(): Record<string, unknown> {
    const rifleBox = this.rifle ? new THREE.Box3().setFromObject(this.rifle) : null;
    let skinnedMinY = Infinity;
    this.root?.traverse((obj) => {
      if (!(obj instanceof THREE.SkinnedMesh)) return;
      obj.skeleton.update();
      const position = obj.geometry.getAttribute("position");
      const vertex = new THREE.Vector3();
      for (let i = 0; i < position.count; i += 1) {
        obj.getVertexPosition(i, vertex);
        vertex.applyMatrix4(obj.matrixWorld);
        skinnedMinY = Math.min(skinnedMinY, vertex.y);
      }
    });
    const muzzle = this.rifle?.getObjectByName("muzzle");
    const trigger = this.rifle?.getObjectByName("trigger");
    const head = this.root?.getObjectByName("mixamorigHead");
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
      skinnedMinY,
      modelY: this.model.position.y,
      muzzle: muzzle ? muzzlePos.toArray() : null,
      trigger: trigger ? triggerPos.toArray() : null,
      head: head ? headPos.toArray() : null,
      rightHand: this.rightHand ? handPos.toArray() : null,
      barrel: muzzle && trigger ? muzzlePos.clone().sub(triggerPos).normalize().toArray() : null,
    };
  }

  setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  update(pose: SoldierPose, dt: number): void {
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
    this.keepAboveGround();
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

    const barrel = leftPos.sub(handPos);
    if (barrel.lengthSq() < 0.0025) {
      barrel.set(0, 0, -1).applyQuaternion(this.group.getWorldQuaternion(new THREE.Quaternion()));
    }
    barrel.normalize();

    const upHint = Math.abs(barrel.y) > 0.92 ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(upHint, barrel);
    if (right.lengthSq() < 1e-8) right.set(1, 0, 0);
    right.normalize();
    const up = new THREE.Vector3().crossVectors(barrel, right).normalize();
    const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, barrel));

    // Desired mount scale is 1 so the rifle stays in meters. The Mixamo hand
    // already carries the centimeter armature scale, so the local mount scale
    // becomes 1 / handScale after the world matrix is converted back to local.
    const desired = new THREE.Matrix4().compose(palm, quat, new THREE.Vector3(1, 1, 1));
    const local = new THREE.Matrix4().copy(this.rightHand.matrixWorld).invert().multiply(desired);
    local.decompose(this.mount.position, this.mount.quaternion, this.mount.scale);
  }

  private keepAboveGround(): void {
    if (!this.root) return;
    this.model.position.y = 0;
    this.model.updateMatrixWorld(true);
    let minY = Infinity;
    this.root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      let node: THREE.Object3D | null = obj;
      while (node) {
        if (node === this.rifle) return;
        node = node.parent;
      }
      if (obj instanceof THREE.SkinnedMesh) {
        obj.skeleton.update();
        const position = obj.geometry.getAttribute("position");
        const vertex = new THREE.Vector3();
        for (let i = 0; i < position.count; i += 1) {
          obj.getVertexPosition(i, vertex);
          vertex.applyMatrix4(obj.matrixWorld);
          minY = Math.min(minY, vertex.y);
        }
        return;
      }
      const box = new THREE.Box3().setFromObject(obj);
      minY = Math.min(minY, box.min.y);
    });
    if (!Number.isFinite(minY)) return;
    this.model.position.y += 0.012 - minY;
  }
}

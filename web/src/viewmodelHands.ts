import * as THREE from "three";

const GLOVE = new THREE.MeshStandardMaterial({
  color: 0x4e5652,
  roughness: 0.62,
  metalness: 0.04,
});
const KNUCKLE = new THREE.MeshStandardMaterial({
  color: 0x4a524c,
  roughness: 0.55,
  metalness: 0.06,
});
const SLEEVE = new THREE.MeshStandardMaterial({
  color: 0x1c261f,
  roughness: 0.92,
  metalness: 0.02,
});
const CUFF = new THREE.MeshStandardMaterial({
  color: 0x121814,
  roughness: 0.8,
  metalness: 0.04,
});

function mesh(geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh {
  const item = new THREE.Mesh(geometry, material);
  item.castShadow = false;
  item.frustumCulled = false;
  return item;
}

function finger(length: number, radius: number, curl: number): THREE.Group {
  const group = new THREE.Group();
  const proximal = mesh(new THREE.CapsuleGeometry(radius, length * 0.46, 5, 8), GLOVE);
  proximal.rotation.x = Math.PI / 2;
  proximal.position.z = -length * 0.3;
  group.add(proximal);

  const joint = mesh(new THREE.SphereGeometry(radius * 1.02, 8, 6), KNUCKLE);
  joint.position.z = -length * 0.56;
  group.add(joint);

  const distal = mesh(new THREE.CapsuleGeometry(radius * 0.86, length * 0.38, 5, 8), GLOVE);
  distal.rotation.x = Math.PI / 2 + curl;
  distal.position.set(0, -Math.sin(curl) * length * 0.24, -length * 0.74);
  group.add(distal);

  const tip = mesh(new THREE.SphereGeometry(radius * 0.82, 8, 6), GLOVE);
  tip.position.set(0, -Math.sin(curl) * length * 0.46, -length * 0.98);
  group.add(tip);
  return group;
}

function buildGlove(side: "left" | "right"): THREE.Group {
  const hand = new THREE.Group();
  const sign = side === "left" ? -1 : 1;

  const palm = mesh(new THREE.BoxGeometry(0.064, 0.026, 0.078), GLOVE);
  palm.position.set(0, 0, -0.006);
  hand.add(palm);

  const pad = mesh(new THREE.BoxGeometry(0.05, 0.01, 0.04), KNUCKLE);
  pad.position.set(0, -0.014, -0.01);
  hand.add(pad);

  const heel = mesh(new THREE.SphereGeometry(0.03, 10, 8), GLOVE);
  heel.scale.set(1.2, 0.62, 0.95);
  heel.position.set(0.002 * sign, -0.004, 0.034);
  hand.add(heel);

  const knuckle = mesh(new THREE.BoxGeometry(0.06, 0.016, 0.026), KNUCKLE);
  knuckle.position.set(0, 0.016, -0.04);
  hand.add(knuckle);

  const plate = mesh(new THREE.BoxGeometry(0.046, 0.008, 0.018), KNUCKLE);
  plate.position.set(0, 0.02, -0.028);
  hand.add(plate);

  const spreads = [-0.022, -0.007, 0.008, 0.022];
  const lengths = [0.058, 0.066, 0.062, 0.05];
  const curls = side === "left" ? [1.18, 1.28, 1.22, 1.1] : [1.05, 0.42, 1.16, 1.08];
  spreads.forEach((x, i) => {
    const digit = finger(lengths[i], 0.0086, curls[i]);
    digit.position.set(x * sign, -0.002, -0.042);
    digit.rotation.x = side === "left" ? 0.22 : 0.1;
    if (side === "right" && i === 1) digit.rotation.x = -0.18;
    hand.add(digit);
  });

  const thumb = finger(0.05, 0.0094, 0.62);
  thumb.position.set(0.03 * sign, 0.002, 0.006);
  thumb.rotation.set(0.18, 1.15 * sign, 0.35 * sign);
  hand.add(thumb);

  const wrist = mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.042, 12), CUFF);
  wrist.rotation.x = Math.PI / 2;
  wrist.position.set(0, -0.002, 0.058);
  hand.add(wrist);

  const strap = mesh(new THREE.TorusGeometry(0.032, 0.005, 6, 12), CUFF);
  strap.rotation.x = Math.PI / 2;
  strap.position.set(0, -0.002, 0.072);
  hand.add(strap);

  const sleeve = mesh(new THREE.CylinderGeometry(0.032, 0.042, 0.2, 12), SLEEVE);
  sleeve.rotation.x = Math.PI / 2.08;
  sleeve.position.set(0.008 * sign, -0.03, 0.16);
  hand.add(sleeve);

  const fold = mesh(new THREE.TorusGeometry(0.036, 0.006, 6, 12), SLEEVE);
  fold.rotation.x = Math.PI / 2.1;
  fold.position.set(0.008 * sign, -0.034, 0.2);
  hand.add(fold);

  const forearm = mesh(new THREE.CapsuleGeometry(0.036, 0.18, 6, 12), SLEEVE);
  forearm.rotation.x = Math.PI / 2.04;
  forearm.position.set(0.01 * sign, -0.078, 0.32);
  hand.add(forearm);

  return hand;
}

export class ViewmodelHands {
  readonly group = new THREE.Group();
  private readonly left = new THREE.Group();
  private readonly right = new THREE.Group();
  private readonly leftHome = new THREE.Vector3();
  private readonly leftHomeQuat = new THREE.Quaternion();
  private magazine: THREE.Object3D | null = null;
  private bound = false;

  constructor() {
    this.group.name = "ViewmodelHands";
    this.left.name = "ViewmodelLeftHand";
    this.right.name = "ViewmodelRightHand";
    this.left.add(buildGlove("left"));
    this.right.add(buildGlove("right"));
    this.group.add(this.left, this.right);
  }

  bind(rifleRoot: THREE.Object3D, magazine: THREE.Object3D | null): void {
    this.magazine = magazine;
    this.group.parent?.updateWorldMatrix(true, true);
    rifleRoot.updateWorldMatrix(true, true);
    const trigger = rifleRoot.getObjectByName("trigger");
    const offhand = rifleRoot.getObjectByName("grip_offhand");
    const muzzle = rifleRoot.getObjectByName("muzzle");
    const triggerPos = new THREE.Vector3(0.02, -0.08, 0.04);
    const offhandPos = new THREE.Vector3(-0.02, -0.02, -0.16);
    const barrel = new THREE.Vector3(0, 0, -1);
    if (trigger) trigger.getWorldPosition(triggerPos);
    if (offhand) offhand.getWorldPosition(offhandPos);
    if (muzzle && trigger) {
      const muzzlePos = new THREE.Vector3();
      muzzle.getWorldPosition(muzzlePos);
      barrel.copy(muzzlePos.sub(triggerPos)).normalize();
    }

    const parent = this.group.parent ?? rifleRoot;
    parent.worldToLocal(triggerPos);
    parent.worldToLocal(offhandPos);
    const localBarrel = barrel.clone();
    const parentQuat = parent.getWorldQuaternion(new THREE.Quaternion()).invert();
    localBarrel.applyQuaternion(parentQuat).normalize();

    this.right.position.copy(triggerPos).add(new THREE.Vector3(0.034, -0.034, 0.028));
    this.right.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), localBarrel);
    this.right.rotateZ(-0.55);
    this.right.rotateX(0.22);
    this.right.rotateY(-0.22);
    this.right.scale.setScalar(1.12);

    this.left.position.copy(offhandPos).add(new THREE.Vector3(-0.018, -0.03, 0.01));
    this.left.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), localBarrel);
    this.left.rotateZ(1.15);
    this.left.rotateX(0.16);
    this.left.rotateY(0.06);
    this.left.scale.setScalar(1.16);
    this.leftHome.copy(this.left.position);
    this.leftHomeQuat.copy(this.left.quaternion);
    this.bound = true;
  }

  updateReload(progress: number, reloading: boolean): void {
    if (!this.bound) return;
    this.left.position.copy(this.leftHome);
    this.left.quaternion.copy(this.leftHomeQuat);
    if (!reloading || !this.magazine) return;
    const magPos = new THREE.Vector3();
    this.magazine.getWorldPosition(magPos);
    const parent = this.group.parent;
    if (parent) parent.worldToLocal(magPos);
    const grab = THREE.MathUtils.smoothstep(progress, 0.08, 0.22);
    const release = 1 - THREE.MathUtils.smoothstep(progress, 0.78, 0.96);
    const weight = grab * release;
    this.left.position.lerp(magPos.add(new THREE.Vector3(-0.018, -0.028, 0.012)), weight);
    this.left.rotateX(weight * 0.35);
  }
}

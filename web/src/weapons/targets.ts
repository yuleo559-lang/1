import * as THREE from "three";
import { getBodyArmor, type SharedGameData } from "../data/sharedData";

export interface RangeTarget {
  mesh: THREE.Object3D;
  hitMesh: THREE.Mesh;
  root: THREE.Group;
  label: THREE.Sprite;
  feedback: THREE.Sprite;
  tier: number;
  hp: number;
  maxHp: number;
  armorDurability: number;
  maxArmor: number;
  tilt: number;
  spark: number;
}

export interface HitResult {
  target: RangeTarget;
  penetrated: boolean;
  damage: number;
  armorDamage: number;
}

const TIER_COLORS = [0x6d7268, 0x5d6b52, 0x4d6248, 0x8a7340, 0x8a5530, 0x7a3030];
const PLATE_METAL = [0.15, 0.22, 0.35, 0.48, 0.62, 0.78];

export class TrainingRange {
  readonly group = new THREE.Group();
  readonly targets: RangeTarget[] = [];

  constructor(scene: THREE.Scene, data: SharedGameData) {
    scene.add(this.group);
    for (let tier = 1; tier <= 6; tier += 1) {
      const armor = getBodyArmor(data, tier);
      const x = -10 + (tier - 1) * 4;
      const root = new THREE.Group();
      root.position.set(x, 0, 8.5);
      this.group.add(root);

      const standMat = new THREE.MeshStandardMaterial({ color: 0x3a3e3c, metalness: 0.7, roughness: 0.38 });
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.06, 16), standMat);
      base.position.y = 0.03;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.72, 10), standMat);
      post.position.y = 0.4;
      root.add(base, post);

      const cloth = new THREE.MeshStandardMaterial({ color: 0x2c332c, roughness: 0.86, metalness: 0.04 });
      const plateMat = new THREE.MeshStandardMaterial({
        color: TIER_COLORS[tier - 1],
        metalness: PLATE_METAL[tier - 1],
        roughness: 0.42,
      });
      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.38, 6, 12), cloth);
      torso.position.y = 1.16;
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.12), plateMat);
      plate.position.set(0, 1.2, 0.1);
      const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.08), plateMat);
      pouch.position.set(0, 0.98, 0.14);
      const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.28, 4, 8), cloth);
      armL.position.set(-0.24, 1.18, 0.02);
      armL.rotation.z = 0.35;
      const armR = armL.clone();
      armR.position.x = 0.24;
      armR.rotation.z = -0.35;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), cloth);
      head.position.y = 1.58;
      const helmet = new THREE.Mesh(
        new THREE.SphereGeometry(0.13, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
        plateMat,
      );
      helmet.position.y = 1.62;
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.025, 16), plateMat);
      brim.position.y = 1.56;
      root.add(torso, plate, pouch, armL, armR, head, helmet, brim);

      const hitMesh = plate;
      hitMesh.userData.rangeTarget = true;
      torso.userData.rangeTarget = true;
      head.userData.rangeTarget = true;
      helmet.userData.rangeTarget = true;

      const label = makeLabel(`T${tier}  ${armor.displayName}`);
      label.position.set(0, 2.12, 0);
      label.scale.set(1.5, 0.28, 1);
      root.add(label);
      const feedback = makeLabel("");
      feedback.position.set(0, 1.82, 0.2);
      feedback.visible = false;
      root.add(feedback);

      this.targets.push({
        mesh: root,
        hitMesh,
        root,
        label,
        feedback,
        tier,
        hp: 100,
        maxHp: 100,
        armorDurability: armor.maxDurability,
        maxArmor: armor.maxDurability,
        tilt: 0,
        spark: 0,
      });
    }

    const sign = makeLabel("TRAINING RANGE · ARMORED MANNEQUINS T1–T6");
    sign.position.set(0, 2.7, 8.5);
    sign.scale.set(4.6, 0.55, 1);
    this.group.add(sign);
  }

  raycast(raycaster: THREE.Raycaster): RangeTarget | null {
    const hits = raycaster.intersectObjects(this.group.children, true).filter((hit) => !(hit.object instanceof THREE.Sprite));
    for (const hit of hits) {
      const target = this.targets.find((item) => item.root === hit.object || item.root.children.includes(hit.object) || isDescendant(item.root, hit.object));
      if (target) return target;
    }
    return null;
  }

  applyHit(target: RangeTarget, penetration: number, damage: number, armorDamage: number, bluntRatio: number): HitResult {
    const penetrated = target.armorDurability <= 0.5 || penetration >= target.armorDurability * 0.55;
    target.armorDurability = Math.max(0, target.armorDurability - armorDamage);
    const applied = penetrated || target.armorDurability <= 0 ? damage : damage * bluntRatio;
    target.hp = Math.max(0, target.hp - applied);
    target.tilt = penetrated ? 0.28 : 0.16;
    target.spark = 1;
    setSpriteText(target.feedback, `${penetrated ? "PEN" : "BLUNT"} ${applied.toFixed(0)}`);
    target.feedback.visible = true;
    if (target.hp <= 0) {
      target.hp = target.maxHp;
      target.armorDurability = target.maxArmor;
    }
    return { target, penetrated, damage: applied, armorDamage };
  }

  update(dt: number): void {
    for (const target of this.targets) {
      target.tilt = THREE.MathUtils.damp(target.tilt, 0, 8, dt);
      target.root.rotation.x = -target.tilt;
      if (target.spark > 0) {
        target.spark = Math.max(0, target.spark - dt * 2.2);
        target.feedback.visible = target.spark > 0.05;
      }
    }
  }
}

function isDescendant(root: THREE.Object3D, node: THREE.Object3D): boolean {
  let current: THREE.Object3D | null = node;
  while (current) {
    if (current === root) return true;
    current = current.parent;
  }
  return false;
}

function makeLabel(text: string): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 96;
  const texture = new THREE.CanvasTexture(canvas);
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(2.2, 0.42, 1);
  sprite.userData.canvas = canvas;
  setSpriteText(sprite, text);
  return sprite;
}

function setSpriteText(sprite: THREE.Sprite, text: string): void {
  const canvas = sprite.userData.canvas as HTMLCanvasElement;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "rgba(11,16,12,0.78)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#f0e2b0";
  ctx.font = "bold 34px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  const material = sprite.material as THREE.SpriteMaterial;
  if (material.map) material.map.needsUpdate = true;
}

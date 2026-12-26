import * as THREE from "three";
import { getBodyArmor, type SharedGameData } from "../data/sharedData";

export interface RangeTarget {
  mesh: THREE.Mesh;
  label: THREE.Sprite;
  tier: number;
  hp: number;
  maxHp: number;
  armorDurability: number;
  maxArmor: number;
}

export interface HitResult {
  target: RangeTarget;
  penetrated: boolean;
  damage: number;
  armorDamage: number;
}

const TIER_COLORS = [0x8a8f86, 0x7d8b6a, 0x6d7f58, 0xc2a24a, 0xc47a3a, 0xb4453a];

export class TrainingRange {
  readonly group = new THREE.Group();
  readonly targets: RangeTarget[] = [];

  constructor(scene: THREE.Scene, data: SharedGameData) {
    scene.add(this.group);
    for (let tier = 1; tier <= 6; tier += 1) {
      const armor = getBodyArmor(data, tier);
      const x = -10 + (tier - 1) * 4;
      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 1.7, 0.08),
        new THREE.MeshStandardMaterial({
          color: TIER_COLORS[tier - 1],
          roughness: 0.62,
          metalness: 0.28,
        }),
      );
      plate.position.set(x, 1.15, 8.5);
      plate.castShadow = true;
      plate.receiveShadow = true;
      plate.userData.rangeTarget = true;
      plate.userData.tier = tier;
      this.group.add(plate);

      const stand = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 1.15, 0.12),
        new THREE.MeshStandardMaterial({ color: 0x4a4e48, roughness: 0.8, metalness: 0.2 }),
      );
      stand.position.set(x, 0.55, 8.5);
      this.group.add(stand);

      const label = makeLabel(`T${tier}  ${armor.displayName}`);
      label.position.set(x, 2.2, 8.5);
      this.group.add(label);

      this.targets.push({
        mesh: plate,
        label,
        tier,
        hp: 100,
        maxHp: 100,
        armorDurability: armor.maxDurability,
        maxArmor: armor.maxDurability,
      });
    }

    const sign = makeLabel("TRAINING RANGE · ARMOR T1–T6");
    sign.position.set(0, 3.15, 8.5);
    sign.scale.set(4.4, 0.7, 1);
    this.group.add(sign);
  }

  raycast(raycaster: THREE.Raycaster): RangeTarget | null {
    const hits = raycaster.intersectObjects(
      this.targets.map((target) => target.mesh),
      false,
    );
    if (hits.length === 0) return null;
    const mesh = hits[0].object as THREE.Mesh;
    return this.targets.find((target) => target.mesh === mesh) ?? null;
  }

  applyHit(target: RangeTarget, penetration: number, damage: number, armorDamage: number, bluntRatio: number): HitResult {
    const penetrated = target.armorDurability <= 0.5 || penetration >= target.armorDurability * 0.55;
    target.armorDurability = Math.max(0, target.armorDurability - armorDamage);
    const applied = penetrated || target.armorDurability <= 0 ? damage : damage * bluntRatio;
    target.hp = Math.max(0, target.hp - applied);
    const mat = target.mesh.material as THREE.MeshStandardMaterial;
    mat.emissive = new THREE.Color(penetrated ? 0x3d8f4a : 0x8f3d3d);
    mat.emissiveIntensity = 0.55;
    if (target.hp <= 0) {
      target.hp = target.maxHp;
      target.armorDurability = target.maxArmor;
    }
    return { target, penetrated, damage: applied, armorDamage };
  }

  update(dt: number): void {
    for (const target of this.targets) {
      const mat = target.mesh.material as THREE.MeshStandardMaterial;
      if (mat.emissiveIntensity > 0) {
        mat.emissiveIntensity = Math.max(0, mat.emissiveIntensity - dt * 2.4);
      }
    }
  }
}

function makeLabel(text: string): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "rgba(11,16,12,0.72)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#e8d7a2";
  ctx.font = "bold 36px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  const texture = new THREE.CanvasTexture(canvas);
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(2.4, 0.45, 1);
  return sprite;
}

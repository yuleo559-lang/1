import * as THREE from "three";
import { pbr, type TextureSet } from "./textures";

export type WeaponSlot = 1 | 2 | 3;
export type WeaponAction = "idle" | "reload" | "tacticalReload" | "inspect" | "fire";

interface WeaponSpec {
  name: string;
  length: number;
  magDepth: number;
  color: number;
}

const WEAPONS: Record<WeaponSlot, WeaponSpec> = {
  1: { name: "M4A1", length: 0.72, magDepth: 0.16, color: 0x3d4438 },
  2: { name: "MP5", length: 0.52, magDepth: 0.18, color: 0x2f3330 },
  3: { name: "M9", length: 0.28, magDepth: 0.12, color: 0x3a3a38 },
};

export class WeaponViewmodel {
  readonly group = new THREE.Group();
  slot: WeaponSlot = 1;
  action: WeaponAction = "idle";
  private actionTime = 0;
  private readonly rifle = new THREE.Group();
  private readonly mag: THREE.Mesh;
  private readonly muzzle: THREE.PointLight;
  private ads = 0;
  private bob = 0;

  constructor(textures: TextureSet) {
    const metal = pbr(textures.metal, 0x8a9184, 0.35, 0.72);
    const polymer = new THREE.MeshStandardMaterial({ color: 0x4a5046, roughness: 0.7, metalness: 0.15 });
    const glove = pbr(textures.camo, 0x6d735c, 0.85, 0.02);

    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.1, 0.42), metal);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.34, 10), metal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.z = -0.36;
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.22), polymer);
    handguard.position.z = -0.22;
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 0.2), polymer);
    stock.position.set(0, -0.01, 0.28);
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.08), metal);
    sight.position.set(0, 0.08, -0.04);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.12, 0.05), polymer);
    grip.position.set(0, -0.1, 0.08);
    this.mag = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.16, 0.07), polymer);
    this.mag.position.set(0, -0.12, -0.02);

    const handR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.12), glove);
    handR.position.set(0.02, -0.1, 0.1);
    const handL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.14), glove);
    handL.position.set(-0.02, -0.06, -0.18);

    this.rifle.add(receiver, barrel, handguard, stock, sight, grip, this.mag, handR, handL);
    this.group.add(this.rifle);

    this.muzzle = new THREE.PointLight(0xffc27a, 0, 4, 2);
    this.muzzle.position.set(0, 0.02, -0.55);
    this.group.add(this.muzzle);

    this.group.position.set(0.22, -0.22, -0.42);
    this.applyWeapon(1);
  }

  get weaponName(): string {
    return WEAPONS[this.slot].name;
  }

  applyWeapon(slot: WeaponSlot): void {
    this.slot = slot;
    const spec = WEAPONS[slot];
    this.rifle.scale.set(slot === 3 ? 0.7 : 1, 1, spec.length / 0.72);
    this.mag.scale.y = spec.magDepth / 0.16;
    this.rifle.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
        if (obj !== this.mag) {
          obj.material = obj.material.clone();
          obj.material.color.setHex(spec.color);
        }
      }
    });
  }

  play(action: WeaponAction): void {
    this.action = action;
    this.actionTime = 0;
  }

  setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  update(dt: number, moving: boolean, sprinting: boolean, adsHeld: boolean, speed: number): void {
    this.ads = THREE.MathUtils.damp(this.ads, adsHeld ? 1 : 0, 12, dt);
    this.bob += dt * (moving ? 8 + speed : 2);
    this.actionTime += dt;

    const restX = THREE.MathUtils.lerp(0.22, 0.0, this.ads);
    const restY = THREE.MathUtils.lerp(-0.22, -0.14, this.ads);
    const restZ = THREE.MathUtils.lerp(-0.42, -0.32, this.ads);
    const bobAmp = moving && this.ads < 0.5 ? 0.012 : 0.003;
    let x = restX + Math.sin(this.bob) * bobAmp;
    let y = restY + Math.abs(Math.cos(this.bob)) * bobAmp;
    let z = restZ;
    let rx = sprinting && this.ads < 0.2 ? 0.35 : 0.04;
    let ry = sprinting && this.ads < 0.2 ? 0.4 : 0.02;
    let rz = 0;

    if (this.action === "reload" || this.action === "tacticalReload") {
      const t = Math.min(1, this.actionTime / (this.action === "reload" ? 1.6 : 1.15));
      y -= Math.sin(t * Math.PI) * 0.12;
      rx += Math.sin(t * Math.PI) * 0.4;
      this.mag.position.y = -0.12 - Math.sin(t * Math.PI) * 0.18;
      if (t >= 1) {
        this.action = "idle";
        this.mag.position.y = -0.12;
      }
    } else if (this.action === "inspect") {
      const t = Math.min(1, this.actionTime / 1.8);
      ry += Math.sin(t * Math.PI) * 0.9;
      rz += Math.sin(t * Math.PI * 2) * 0.25;
      if (t >= 1) this.action = "idle";
    } else if (this.action === "fire") {
      const t = Math.min(1, this.actionTime / 0.12);
      z += (1 - t) * 0.04;
      rx -= (1 - t) * 0.08;
      this.muzzle.intensity = (1 - t) * 6;
      if (t >= 1) {
        this.action = "idle";
        this.muzzle.intensity = 0;
      }
    } else {
      this.muzzle.intensity = 0;
      this.mag.position.y = -0.12;
    }

    this.group.position.set(x, y, z);
    this.group.rotation.set(rx, ry, rz);
  }
}

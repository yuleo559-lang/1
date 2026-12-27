import * as THREE from "three";
import { attachRedDot } from "./weapons/m4a1Optic";

export type WeaponSlot = 1 | 2 | 3;
export type WeaponAction = "idle" | "reload" | "tacticalReload" | "inspect" | "fire";

interface WeaponSpec {
  name: string;
}

const WEAPONS: Record<WeaponSlot, WeaponSpec> = {
  1: { name: "M4A1" },
  2: { name: "MP5" },
  3: { name: "M9" },
};

function easeInOut(t: number): number {
  return t * t * (3 - 2 * t);
}

function sampleKeys(t: number, keys: Array<[number, number]>): number {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i += 1) {
    if (t <= keys[i][0]) {
      const [t0, v0] = keys[i - 1];
      const [t1, v1] = keys[i];
      const u = easeInOut((t - t0) / Math.max(0.0001, t1 - t0));
      return THREE.MathUtils.lerp(v0, v1, u);
    }
  }
  return keys[keys.length - 1][1];
}

export class WeaponViewmodel {
  readonly group = new THREE.Group();
  slot: WeaponSlot = 1;
  action: WeaponAction = "idle";
  private actionTime = 0;
  private readonly rifle = new THREE.Group();
  private readonly models: Partial<Record<WeaponSlot, THREE.Object3D>> = {};
  private readonly muzzle: THREE.PointLight;
  private readonly flash: THREE.Mesh;
  private ads = 0;
  private bob = 0;
  private recoil = 0;
  reloadDuration = 1.6;
  inspectDuration = 2.05;

  constructor() {
    this.group.add(this.rifle);
    this.muzzle = new THREE.PointLight(0xffc27a, 0, 4, 2);
    this.muzzle.position.set(0, 0.02, -0.55);
    this.group.add(this.muzzle);
    this.flash = new THREE.Mesh(
      new THREE.ConeGeometry(0.035, 0.12, 8),
      new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0 }),
    );
    this.flash.rotation.x = -Math.PI / 2;
    this.flash.position.set(0, 0.02, -0.58);
    this.group.add(this.flash);
    this.group.position.set(0.22, -0.22, -0.42);
  }

  attachModels(rifle: THREE.Object3D, smg: THREE.Object3D, pistol: THREE.Object3D): void {
    this.models[1] = this.prepare(rifle, 0.58, new THREE.Vector3(0.0, -0.02, -0.04), true);
    this.models[2] = this.prepare(smg, 0.48, new THREE.Vector3(0.02, -0.04, -0.06));
    this.models[3] = this.prepare(pistol, 0.28, new THREE.Vector3(0.02, -0.05, -0.04));
    this.applyWeapon(this.slot);
  }

  get inspecting(): boolean {
    return this.action === "inspect";
  }

  get weaponName(): string {
    return WEAPONS[this.slot].name;
  }

  applyWeapon(slot: WeaponSlot): void {
    this.slot = slot;
    this.rifle.clear();
    const model = this.models[slot];
    if (model) this.rifle.add(model);
  }

  play(action: WeaponAction, duration?: number): void {
    this.action = action;
    this.actionTime = 0;
    if (action === "reload" || action === "tacticalReload") {
      this.reloadDuration = duration ?? (action === "reload" ? 2.85 : 2.15);
    }
    if (action === "inspect") this.inspectDuration = duration ?? 2.05;
    if (action === "fire") this.recoil = 1;
  }

  kick(): void {
    this.recoil = 1;
    this.action = "fire";
    this.actionTime = 0;
  }

  cancelInspect(): void {
    if (this.action === "inspect") this.action = "idle";
  }

  setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  update(dt: number, moving: boolean, sprinting: boolean, adsHeld: boolean, speed: number): void {
    this.ads = THREE.MathUtils.damp(this.ads, adsHeld ? 1 : 0, 12, dt);
    this.bob += dt * (moving ? 8 + speed : 1.6);
    this.actionTime += dt;

    const restX = THREE.MathUtils.lerp(0.12, 0.0, this.ads);
    const restY = THREE.MathUtils.lerp(-0.18, 0.0, this.ads);
    const restZ = THREE.MathUtils.lerp(-0.42, -0.36, this.ads);
    const breath = Math.sin(this.bob * 0.35) * (this.ads > 0.6 ? 0.0006 : 0.004);
    const bobAmp = moving && this.ads < 0.5 ? 0.01 : 0.0012;
    let x = restX + Math.sin(this.bob) * bobAmp * (1 - this.ads);
    let y = restY + Math.abs(Math.cos(this.bob)) * bobAmp * (1 - this.ads) + breath;
    let z = restZ;
    let rx = THREE.MathUtils.lerp(sprinting && this.ads < 0.2 ? 0.42 : 0.03, 0, this.ads);
    let ry = THREE.MathUtils.lerp(sprinting && this.ads < 0.2 ? 0.38 : 0.015, 0, this.ads);
    let rz = Math.sin(this.bob * 0.5) * 0.01 * (1 - this.ads);

    this.recoil = THREE.MathUtils.damp(this.recoil, 0, 14, dt);
    z += this.recoil * 0.04;
    rx -= this.recoil * 0.08;

    if (this.action === "reload" || this.action === "tacticalReload") {
      const dur = this.reloadDuration;
      const t = Math.min(1, this.actionTime / dur);
      y -= sampleKeys(t, [[0, 0], [0.25, 0.08], [0.55, 0.14], [0.8, 0.06], [1, 0]]);
      rx += sampleKeys(t, [[0, 0], [0.3, 0.28], [0.6, 0.42], [1, 0]]);
      rz += sampleKeys(t, [[0, 0], [0.35, -0.18], [0.7, 0.12], [1, 0]]);
      if (t >= 1) this.action = "idle";
    } else if (this.action === "inspect") {
      const t = Math.min(1, this.actionTime / this.inspectDuration);
      ry += sampleKeys(t, [[0, 0], [0.18, 0.55], [0.42, 1.15], [0.68, 0.35], [0.86, -0.25], [1, 0]]);
      rx += sampleKeys(t, [[0, 0], [0.22, -0.18], [0.5, 0.22], [0.78, -0.08], [1, 0]]);
      rz += sampleKeys(t, [[0, 0], [0.3, 0.28], [0.62, -0.22], [1, 0]]);
      x += sampleKeys(t, [[0, 0], [0.25, -0.08], [0.55, -0.02], [1, 0]]);
      y += sampleKeys(t, [[0, 0], [0.2, 0.04], [0.5, 0.07], [1, 0]]);
      z += sampleKeys(t, [[0, 0], [0.3, 0.08], [0.6, 0.04], [1, 0]]);
      if (t >= 1) this.action = "idle";
    } else if (this.action === "fire") {
      const t = Math.min(1, this.actionTime / 0.12);
      z += (1 - t) * 0.035;
      rx -= (1 - t) * 0.07;
      this.muzzle.intensity = (1 - t) * 6;
      (this.flash.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.9;
      this.flash.scale.setScalar(0.8 + (1 - t) * 0.8);
      if (t >= 1) {
        this.action = "idle";
        this.muzzle.intensity = 0;
        (this.flash.material as THREE.MeshBasicMaterial).opacity = 0;
      }
    } else {
      this.muzzle.intensity = Math.max(this.muzzle.intensity, this.recoil * 4);
      (this.flash.material as THREE.MeshBasicMaterial).opacity = this.recoil * 0.7;
    }

    this.group.position.set(x, y, z);
    this.group.rotation.set(rx, ry, rz);
    if (this.ads > 0.92 && this.slot === 1) this.alignAdsOptic();
  }

  private alignAdsOptic(): void {
    const camera = this.group.parent;
    const reticle = this.group.getObjectByName("OpticCenter") ?? this.group.getObjectByName("RedReticle");
    if (!camera || !reticle) return;
    this.group.updateMatrixWorld(true);
    const world = new THREE.Vector3();
    reticle.getWorldPosition(world);
    const local = camera.worldToLocal(world);
    this.group.position.x -= local.x;
    this.group.position.y -= local.y;
  }

  private prepare(source: THREE.Object3D, length: number, offset: THREE.Vector3, m4 = false): THREE.Object3D {
    const clone = source.clone(true);
    clone.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = false;
        obj.frustumCulled = false;
        const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const material of materials) {
          if (material instanceof THREE.MeshStandardMaterial) {
            material.metalness = Math.min(material.metalness, 0.42);
            material.roughness = Math.max(material.roughness, 0.52);
            material.envMapIntensity = 0.35;
          }
        }
      }
    });
    clone.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(clone);
    const size = box.getSize(new THREE.Vector3());
    const longest = Math.max(size.x, size.y, size.z, 0.001);
    clone.scale.multiplyScalar(length / longest);
    // Tevy carbine faces +Z; camera looks down -Z. Quaternius guns are authored on X.
    if (m4) {
      clone.rotation.y = Math.PI;
      attachRedDot(clone);
    } else if (size.x >= size.z) {
      clone.rotation.y = Math.PI / 2;
    }
    clone.position.set(0, 0, 0);
    clone.updateMatrixWorld(true);
    if (m4) {
      const reticle = clone.getObjectByName("OpticCenter") ?? clone.getObjectByName("RedReticle");
      if (reticle) {
        const sightWorld = new THREE.Vector3();
        reticle.getWorldPosition(sightWorld);
        // The clone is still unparented, so the reticle world point is already in
        // the same space as clone.position. Subtracting it puts the optic on axis.
        clone.position.sub(sightWorld);
      }
    } else {
      const fitted = new THREE.Box3().setFromObject(clone);
      const center = fitted.getCenter(new THREE.Vector3());
      clone.position.sub(center).add(offset);
    }
    return clone;
  }
}

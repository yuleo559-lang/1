import * as THREE from "three";
import { ViewmodelHands } from "./viewmodelHands";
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

function inspectPose(style: string, t: number): { x: number; y: number; z: number; rx: number; ry: number; rz: number; magDrop: number; magTilt: number } {
  if (style === "sniper_bolt") {
    return {
      x: sampleKeys(t, [[0, 0], [0.3, 0.04], [0.7, 0.02], [1, 0]]),
      y: sampleKeys(t, [[0, 0], [0.25, 0.06], [0.55, 0.02], [1, 0]]),
      z: sampleKeys(t, [[0, 0], [0.2, 0.1], [0.5, 0.16], [0.8, 0.06], [1, 0]]),
      rx: sampleKeys(t, [[0, 0], [0.28, -0.32], [0.62, 0.18], [1, 0]]),
      ry: sampleKeys(t, [[0, 0], [0.2, 0.2], [0.55, -0.45], [1, 0]]),
      rz: sampleKeys(t, [[0, 0], [0.35, 0.55], [0.7, -0.2], [1, 0]]),
      magDrop: 0, magTilt: 0,
    };
  }
  if (style === "shotgun_pump") {
    return {
      x: sampleKeys(t, [[0, 0], [0.4, -0.03], [1, 0]]),
      y: sampleKeys(t, [[0, 0], [0.22, -0.05], [0.5, 0.03], [1, 0]]),
      z: sampleKeys(t, [[0, 0], [0.18, 0.12], [0.42, -0.04], [0.7, 0.1], [1, 0]]),
      rx: sampleKeys(t, [[0, 0], [0.3, 0.4], [0.65, -0.15], [1, 0]]),
      ry: sampleKeys(t, [[0, 0], [0.25, -0.35], [0.6, 0.5], [1, 0]]),
      rz: sampleKeys(t, [[0, 0], [0.2, 0.7], [0.55, -0.45], [1, 0]]),
      magDrop: 0, magTilt: 0,
    };
  }
  if (style === "pistol_slide") {
    return {
      x: sampleKeys(t, [[0, 0], [0.3, 0.05], [1, 0]]),
      y: sampleKeys(t, [[0, 0], [0.25, 0.08], [1, 0]]),
      z: sampleKeys(t, [[0, 0], [0.35, 0.06], [1, 0]]),
      rx: sampleKeys(t, [[0, 0], [0.3, -0.55], [0.7, 0.2], [1, 0]]),
      ry: sampleKeys(t, [[0, 0], [0.22, 0.85], [0.6, 0.2], [1, 0]]),
      rz: sampleKeys(t, [[0, 0], [0.4, -0.35], [1, 0]]),
      magDrop: sampleKeys(t, [[0, 0], [0.35, 0.08], [0.7, 0], [1, 0]]), magTilt: 0,
    };
  }
  if (style === "knife_flip") {
    return {
      x: sampleKeys(t, [[0, 0], [0.25, -0.06], [0.6, 0.04], [1, 0]]),
      y: sampleKeys(t, [[0, 0], [0.2, 0.1], [0.55, 0.02], [1, 0]]),
      z: sampleKeys(t, [[0, 0], [0.3, 0.05], [1, 0]]),
      rx: sampleKeys(t, [[0, 0], [0.5, Math.PI], [1, Math.PI * 2]]),
      ry: sampleKeys(t, [[0, 0], [0.35, 0.6], [0.75, -0.4], [1, 0]]),
      rz: sampleKeys(t, [[0, 0], [0.28, 1.2], [0.66, -0.8], [1, 0]]),
      magDrop: 0, magTilt: 0,
    };
  }
  if (style === "smg_mag_tilt") {
    return {
      x: sampleKeys(t, [[0, 0], [0.3, -0.05], [1, 0]]),
      y: sampleKeys(t, [[0, 0], [0.25, 0.05], [1, 0]]),
      z: sampleKeys(t, [[0, 0], [0.4, 0.07], [1, 0]]),
      rx: sampleKeys(t, [[0, 0], [0.28, 0.18], [0.62, -0.22], [1, 0]]),
      ry: sampleKeys(t, [[0, 0], [0.2, 0.4], [0.55, 0.9], [1, 0]]),
      rz: sampleKeys(t, [[0, 0], [0.33, -0.3], [1, 0]]),
      magDrop: sampleKeys(t, [[0, 0], [0.3, 0.12], [0.65, 0.02], [1, 0]]),
      magTilt: sampleKeys(t, [[0, 0], [0.35, 0.45], [0.7, 0], [1, 0]]),
    };
  }
  return {
    x: sampleKeys(t, [[0, 0], [0.25, -0.08], [0.55, -0.02], [1, 0]]),
    y: sampleKeys(t, [[0, 0], [0.2, 0.04], [0.5, 0.07], [1, 0]]),
    z: sampleKeys(t, [[0, 0], [0.3, 0.08], [0.6, 0.04], [1, 0]]),
    rx: sampleKeys(t, [[0, 0], [0.22, -0.18], [0.5, 0.22], [0.78, -0.08], [1, 0]]),
    ry: sampleKeys(t, [[0, 0], [0.18, 0.55], [0.42, 1.15], [0.68, 0.35], [0.86, -0.25], [1, 0]]),
    rz: sampleKeys(t, [[0, 0], [0.3, 0.28], [0.62, -0.22], [1, 0]]),
    magDrop: sampleKeys(t, [[0, 0], [0.28, 0.14], [0.58, 0.04], [1, 0]]),
    magTilt: sampleKeys(t, [[0, 0], [0.32, 0.55], [0.7, 0.1], [1, 0]]),
  };
}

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
  private magazine: THREE.Object3D | null = null;
  private magHome = new THREE.Vector3();
  private readonly hands = new ViewmodelHands();
  private ads = 0;
  private bob = 0;
  private recoil = 0;
  private worldWeapon = false;
  reloadDuration = 1.6;
  inspectDuration = 2.05;
  inspectStyle = "ar_mag_chamber";
  weaponId = "m4a1";
  skinId = "skin_standard";

  constructor() {
    this.group.add(this.rifle);
    this.rifle.add(this.hands.group);
    this.muzzle = new THREE.PointLight(0xffc27a, 0, 4, 2);
    this.muzzle.position.set(0.08, -0.12, -0.55);
    this.group.add(this.muzzle);
    this.flash = new THREE.Mesh(
      new THREE.ConeGeometry(0.035, 0.12, 8),
      new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0, depthWrite: false }),
    );
    this.flash.rotation.x = -Math.PI / 2;
    this.flash.position.set(0.08, -0.12, -0.58);
    this.group.add(this.flash);
  }

  useWorldWeapon(enabled: boolean): void {
    this.worldWeapon = enabled;
    this.rifle.visible = !enabled;
  }

  attachModels(rifle: THREE.Object3D, smg: THREE.Object3D, pistol: THREE.Object3D): void {
    this.models[1] = this.prepare(rifle, 0.74, new THREE.Vector3(0.0, -0.02, -0.04), true);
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
    this.rifle.add(this.hands.group);
    this.magazine = model?.getObjectByName("magazine") ?? model?.getObjectByName("Magazine") ?? null;
    if (this.magazine) this.magHome.copy(this.magazine.position);
    if (model) this.hands.bind(model, this.magazine);
    this.rifle.visible = !this.worldWeapon || slot !== 1;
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

  setInspectStyle(style: string, weaponId: string): void {
    this.inspectStyle = style;
    this.weaponId = weaponId;
  }

  applySkin(skin: { color: number; metalness: number; roughness: number; emissive: number }): void {
    this.rifle.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const material = Array.isArray(obj.material) ? obj.material[0] : obj.material;
      if (!material || !("color" in material)) return;
      const std = material as THREE.MeshStandardMaterial;
      std.color.setHex(skin.color);
      if ("metalness" in std) std.metalness = skin.metalness;
      if ("roughness" in std) std.roughness = skin.roughness;
      if ("emissive" in std) std.emissive.setHex(skin.emissive);
    });
  }

  inspectSignature(): string {
    return `${this.weaponId}:${this.inspectStyle}:${this.action}:${this.actionProgress().toFixed(2)}`;
  }

  applyWeaponId(weaponId: string): void {
    this.weaponId = weaponId;
    const slot: WeaponSlot = weaponId === "mp5" || weaponId === "vector" ? 2 : weaponId === "g17" || weaponId === "m9" || weaponId === "combat_knife" ? 3 : 1;
    this.applyWeapon(slot);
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

  actionProgress(): number {
    if (this.action === "reload" || this.action === "tacticalReload") {
      return Math.min(1, this.actionTime / this.reloadDuration);
    }
    if (this.action === "inspect") return Math.min(1, this.actionTime / this.inspectDuration);
    if (this.action === "fire") return Math.min(1, this.actionTime / 0.12);
    return 0;
  }

  update(dt: number, moving: boolean, sprinting: boolean, adsHeld: boolean, speed: number): void {
    this.ads = THREE.MathUtils.damp(this.ads, adsHeld ? 1 : 0, 12, dt);
    this.bob += dt * (moving ? 8 + speed : 1.6);
    this.actionTime += dt;

    const restX = THREE.MathUtils.lerp(0.12, 0.0, this.ads);
    const restY = THREE.MathUtils.lerp(-0.12, 0.0, this.ads);
    const restZ = THREE.MathUtils.lerp(-0.28, -0.26, this.ads);
    const breath = Math.sin(this.bob * 0.35) * (this.ads > 0.6 ? 0.0006 : 0.004);
    const bobAmp = moving && this.ads < 0.5 ? 0.01 : 0.0012;
    let x = restX + Math.sin(this.bob) * bobAmp * (1 - this.ads);
    let y = restY + Math.abs(Math.cos(this.bob)) * bobAmp * (1 - this.ads) + breath;
    let z = restZ;
    let rx = THREE.MathUtils.lerp(sprinting && this.ads < 0.2 ? 0.42 : 0.04, 0, this.ads);
    let ry = THREE.MathUtils.lerp(sprinting && this.ads < 0.2 ? 0.38 : 0.2, 0, this.ads);
    let rz = THREE.MathUtils.lerp(-0.16, 0, this.ads) + Math.sin(this.bob * 0.5) * 0.01 * (1 - this.ads);

    this.recoil = THREE.MathUtils.damp(this.recoil, 0, 14, dt);
    z += this.recoil * 0.04;
    rx -= this.recoil * 0.08;

    if (this.magazine) {
      this.magazine.position.copy(this.magHome);
      this.magazine.visible = true;
    }

    if (this.action === "reload" || this.action === "tacticalReload") {
      const dur = this.reloadDuration;
      const t = Math.min(1, this.actionTime / dur);
      y -= sampleKeys(t, [[0, 0], [0.25, 0.08], [0.55, 0.14], [0.8, 0.06], [1, 0]]);
      rx += sampleKeys(t, [[0, 0], [0.3, 0.28], [0.6, 0.42], [1, 0]]);
      rz += sampleKeys(t, [[0, 0], [0.35, -0.18], [0.7, 0.12], [1, 0]]);
      if (this.magazine) {
        const drop = sampleKeys(t, [[0, 0], [0.18, 0.16], [0.38, 0.28], [0.55, 0.02], [0.78, 0], [1, 0]]);
        this.magazine.position.y = this.magHome.y - drop;
        this.magazine.visible = t < 0.42 || t > 0.58;
      }
      this.hands.updateReload(t, true);
      if (t >= 1) this.action = "idle";
    } else if (this.action === "inspect") {
      const t = Math.min(1, this.actionTime / this.inspectDuration);
      const pose = inspectPose(this.inspectStyle, t);
      ry += pose.ry; rx += pose.rx; rz += pose.rz; x += pose.x; y += pose.y; z += pose.z;
      if (this.magazine && (this.inspectStyle === "ar_mag_chamber" || this.inspectStyle === "smg_mag_tilt")) {
        this.magazine.position.y = this.magHome.y - pose.magDrop;
        this.magazine.rotation.z = pose.magTilt;
      }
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
      this.hands.updateReload(0, false);
    }

    if (this.action !== "reload" && this.action !== "tacticalReload") {
      this.hands.updateReload(0, false);
    }

    this.hands.group.visible = this.ads < 0.78;
    if (!this.worldWeapon) {
      this.group.position.set(x, y, z);
      this.group.rotation.set(rx, ry, rz);
      if (this.ads > 0.92 && this.slot === 1) this.alignAdsOptic();
    } else {
      this.group.position.set(0, 0, 0);
      this.group.rotation.set(0, 0, 0);
    }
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
      }
    });
    clone.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(clone);
    const size = box.getSize(new THREE.Vector3());
    const longest = Math.max(size.x, size.y, size.z, 0.001);
    clone.scale.multiplyScalar(length / longest);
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

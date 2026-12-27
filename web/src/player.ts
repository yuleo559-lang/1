import * as THREE from "three";
import {
  ceilingHeight,
  findVaultTarget,
  groundHeight,
  raycastAabb,
  resolveCapsule,
  type AABB,
} from "./collision";
import type { Stance } from "./soldier";

export type WeaponHook = "none" | "switch" | "reload" | "tacticalReload" | "inspect" | "fire";

export interface PlayerIntent {
  moveX: number;
  moveY: number;
  sprint: boolean;
  jump: boolean;
  crouchToggle: boolean;
  proneToggle: boolean;
  leanLeft: boolean;
  leanRight: boolean;
  yaw: number;
}

const STAND_HEIGHT = 1.82;
const CROUCH_HEIGHT = 1.18;
const PRONE_HEIGHT = 0.52;
const RADIUS = 0.34;

export class PlayerController {
  readonly position = new THREE.Vector3(0.2, 0, 20.5);
  yaw = 0;
  pitch = 0;
  stance: Stance = "stand";
  height = STAND_HEIGHT;
  stamina = 1;
  grounded = true;
  sliding = false;
  vaulting = false;
  lean = 0;
  speed = 0;
  ads = false;
  weaponHook: WeaponHook = "none";
  weaponSlot: 1 | 2 | 3 = 1;
  speedMul = 1;

  private vy = 0;
  private slideTimer = 0;
  private vaultT = 0;
  private vaultFrom = new THREE.Vector3();
  private vaultTo = new THREE.Vector3();
  private targetHeight = STAND_HEIGHT;
  private coyote = 0;

  eyeHeight(): number {
    if (this.stance === "prone") return 0.32;
    if (this.stance === "crouch") return 0.92;
    return 1.62;
  }

  requestWeaponHook(hook: WeaponHook, slot?: 1 | 2 | 3): void {
    this.weaponHook = hook;
    if (slot) this.weaponSlot = slot;
  }

  update(dt: number, intent: PlayerIntent, colliders: AABB[]): void {
    this.yaw = intent.yaw;

    if (this.vaulting) {
      this.vaultT += dt / 0.42;
      const t = Math.min(1, this.vaultT);
      const smooth = t * t * (3 - 2 * t);
      this.position.lerpVectors(this.vaultFrom, this.vaultTo, smooth);
      this.position.y += Math.sin(t * Math.PI) * 0.55;
      this.speed = 3.4;
      if (t >= 1) {
        this.vaulting = false;
        this.position.copy(this.vaultTo);
        this.vy = 0;
      }
      this.lean = THREE.MathUtils.damp(this.lean, 0, 10, dt);
      return;
    }

    if (intent.proneToggle) {
      this.stance = this.stance === "prone" ? "stand" : "prone";
      this.sliding = false;
    } else if (intent.crouchToggle) {
      if (intent.sprint && this.stance === "stand" && this.grounded && this.stamina > 0.12) {
        this.sliding = true;
        this.slideTimer = 0.62;
        this.stance = "crouch";
        this.stamina = Math.max(0, this.stamina - 0.18);
      } else {
        this.stance = this.stance === "crouch" ? "stand" : "crouch";
        this.sliding = false;
      }
    }

    this.targetHeight =
      this.stance === "prone" ? PRONE_HEIGHT : this.stance === "crouch" ? CROUCH_HEIGHT : STAND_HEIGHT;
    const ceiling = ceilingHeight(
      colliders,
      this.position.x,
      this.position.z,
      RADIUS,
      this.position.y,
      this.position.y + this.height,
    );
    if (ceiling - this.position.y < this.targetHeight + 0.05) {
      this.targetHeight = Math.max(PRONE_HEIGHT, ceiling - this.position.y - 0.06);
      if (this.targetHeight < CROUCH_HEIGHT + 0.05) this.stance = this.stance === "prone" ? "prone" : "crouch";
    }
    this.height = THREE.MathUtils.damp(this.height, this.targetHeight, 12, dt);

    const wishLen = Math.hypot(intent.moveX, intent.moveY);
    const sprinting =
      intent.sprint &&
      wishLen > 0.2 &&
      this.stance === "stand" &&
      this.stamina > 0.02 &&
      !this.ads &&
      this.grounded;
    if (sprinting) this.stamina = Math.max(0, this.stamina - dt * 0.28);
    else this.stamina = Math.min(1, this.stamina + dt * 0.18);

    let maxSpeed = 3.35;
    if (this.stance === "crouch") maxSpeed = 1.7;
    if (this.stance === "prone") maxSpeed = 0.85;
    if (sprinting) maxSpeed = 6.15;
    if (this.sliding) maxSpeed = 7.2;
    if (this.ads) maxSpeed *= 0.62;
    maxSpeed *= this.speedMul;

    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    let vx = 0;
    let vz = 0;
    if (this.sliding) {
      this.slideTimer -= dt;
      const slideSpeed = 7.2 * Math.max(0, this.slideTimer / 0.62);
      vx = -sin * slideSpeed;
      vz = -cos * slideSpeed;
      if (this.slideTimer <= 0) this.sliding = false;
    } else if (wishLen > 0.01) {
      const nx = intent.moveX / Math.max(1, wishLen);
      const ny = intent.moveY / Math.max(1, wishLen);
      vx = (nx * cos + ny * -sin) * maxSpeed * Math.min(1, wishLen);
      vz = (nx * -sin + ny * -cos) * maxSpeed * Math.min(1, wishLen);
    }

    this.speed = Math.hypot(vx, vz);

    if (this.grounded) this.coyote = 0.1;
    else this.coyote = Math.max(0, this.coyote - dt);

    if (intent.jump && this.coyote > 0 && this.stance !== "prone") {
      const dirX = wishLen > 0.1 ? vx : -sin;
      const dirZ = wishLen > 0.1 ? vz : -cos;
      const vault = findVaultTarget(
        colliders,
        this.position.x,
        this.position.y,
        this.position.z,
        dirX,
        dirZ,
        RADIUS,
      );
      if (vault && this.stance !== "crouch") {
        this.vaulting = true;
        this.vaultT = 0;
        this.vaultFrom.copy(this.position);
        this.vaultTo.set(vault.x, vault.y, vault.z);
        this.stance = "stand";
        return;
      }
      if (this.stance === "crouch") this.stance = "stand";
      this.vy = 5.4;
      this.grounded = false;
      this.coyote = 0;
    }

    this.vy -= 18 * dt;
    let nextX = this.position.x + vx * dt;
    let nextZ = this.position.z + vz * dt;
    const resolved = resolveCapsule(colliders, nextX, this.position.y, nextZ, RADIUS, this.height);
    nextX = resolved.x;
    nextZ = resolved.z;

    let nextY = this.position.y + this.vy * dt;
    const ground = groundHeight(colliders, nextX, nextZ, RADIUS, this.position.y);
    if (nextY <= ground) {
      nextY = ground;
      this.vy = 0;
      this.grounded = true;
    } else {
      this.grounded = false;
    }

    const ceil = ceilingHeight(colliders, nextX, nextZ, RADIUS, nextY, nextY + this.height);
    if (nextY + this.height > ceil) {
      nextY = ceil - this.height;
      this.vy = Math.min(0, this.vy);
    }

    this.position.set(nextX, nextY, nextZ);

    let leanTarget = 0;
    if (intent.leanLeft) leanTarget -= 1;
    if (intent.leanRight) leanTarget += 1;
    if (leanTarget !== 0) {
      const side = leanTarget;
      const blocked = raycastAabb(
        colliders,
        this.position.x,
        this.position.y + this.eyeHeight(),
        this.position.z,
        Math.cos(this.yaw) * side,
        0,
        Math.sin(this.yaw) * side,
        0.6,
      );
      if (blocked) leanTarget *= 0.25;
    }
    this.lean = THREE.MathUtils.damp(this.lean, leanTarget, 10, dt);
  }
}

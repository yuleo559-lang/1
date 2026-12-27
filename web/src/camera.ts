import * as THREE from "three";
import { raycastAabb, type AABB } from "./collision";
import type { PlayerController } from "./player";

export class PerspectiveCameraRig {
  readonly camera: THREE.PerspectiveCamera;
  firstPerson = true;
  sideView = false;
  frontView = false;
  private blend = 0;
  private readonly desired = new THREE.Vector3();
  private readonly lookAt = new THREE.Vector3();
  private readonly pivot = new THREE.Vector3();
  ads = 0;
  recoilPitch = 0;
  recoilYaw = 0;
  adsFov = 52;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(72, aspect, 0.02, 280);
  }

  toggle(): void {
    this.firstPerson = !this.firstPerson;
  }

  get blendAmount(): number {
    return this.blend;
  }

  addRecoil(pitchDeg: number, yawDeg: number): void {
    this.recoilPitch += THREE.MathUtils.degToRad(pitchDeg);
    this.recoilYaw += THREE.MathUtils.degToRad(yawDeg);
  }

  recoverRecoil(dt: number, rate: number): void {
    this.recoilPitch = THREE.MathUtils.damp(this.recoilPitch, 0, rate, dt);
    this.recoilYaw = THREE.MathUtils.damp(this.recoilYaw, 0, rate, dt);
  }

  resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  update(dt: number, player: PlayerController, colliders: AABB[], adsHeld: boolean, forceFirstPerson = false): void {
    this.ads = THREE.MathUtils.damp(this.ads, adsHeld ? 1 : 0, 10, dt);
    const targetBlend = this.firstPerson || forceFirstPerson ? 0 : 1;
    this.blend = THREE.MathUtils.damp(this.blend, targetBlend, 8, dt);

    const eye = player.eyeHeight();
    const leanX = Math.cos(player.yaw) * player.lean * 0.38;
    const leanZ = Math.sin(player.yaw) * player.lean * 0.38;
    const head = new THREE.Vector3(
      player.position.x + leanX,
      player.position.y + eye,
      player.position.z + leanZ,
    );

    const pitch = player.pitch + this.recoilPitch;
    const yaw = player.yaw + this.recoilYaw;
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const sy = Math.sin(yaw);
    const cy = Math.cos(yaw);
    const forward = new THREE.Vector3(-sy * cp, sp, -cy * cp).normalize();
    const right = new THREE.Vector3(cy, 0, -sy).normalize();

    const fpPos = head.clone().addScaledVector(forward, 0.06);
    const fpLook = fpPos.clone().add(forward);

    this.pivot.copy(head).addScaledVector(right, 0.42).add(new THREE.Vector3(0, 0.08, 0));
    const arm = THREE.MathUtils.lerp(2.55, 1.85, this.ads);
    if (this.sideView) this.desired.copy(this.pivot).addScaledVector(right, arm).addScaledVector(forward, -0.2);
    else if (this.frontView) this.desired.copy(this.pivot).addScaledVector(forward, arm).addScaledVector(right, 0.12);
    else this.desired.copy(this.pivot).addScaledVector(forward, -arm).addScaledVector(right, 0.18);
    this.desired.y += this.sideView ? 0.02 : 0.18;

    const toCam = this.desired.clone().sub(this.pivot);
    const dist = toCam.length();
    const dir = toCam.multiplyScalar(1 / Math.max(dist, 0.0001));
    const hit = raycastAabb(colliders, this.pivot.x, this.pivot.y, this.pivot.z, dir.x, dir.y, dir.z, dist);
    if (hit) {
      this.desired.copy(this.pivot).addScaledVector(dir, Math.max(0.35, hit.dist - 0.18));
    }

    this.lookAt.copy(this.pivot).addScaledVector(forward, this.sideView || this.frontView ? 0.2 : 6);

    this.camera.position.lerpVectors(fpPos, this.desired, this.blend);
    const look = new THREE.Vector3().lerpVectors(fpLook, this.lookAt, this.blend);
    this.camera.up.set(Math.sin(player.lean * 0.18 * (1 - this.blend * 0.3)), 1, 0).normalize();
    this.camera.lookAt(look);
    this.camera.rotateZ(-player.lean * 0.12);

    const fov = THREE.MathUtils.lerp(72, this.adsFov, this.ads) + (player.sliding ? 4 : 0);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, fov, 10, dt);
    this.camera.updateProjectionMatrix();
  }
}

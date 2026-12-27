import * as THREE from "three";
import { raycastAabb, type AABB } from "../collision";
import type { AiEnemyDefinition } from "./types";

export function hasLineOfSight(
  from: THREE.Vector3,
  to: THREE.Vector3,
  colliders: AABB[],
): boolean {
  const delta = to.clone().sub(from);
  const dist = delta.length();
  if (dist < 0.05) return true;
  delta.multiplyScalar(1 / dist);
  const hit = raycastAabb(colliders, from.x, from.y, from.z, delta.x, delta.y, delta.z, dist - 0.12);
  return hit === null;
}

export function canSeeTarget(
  eye: THREE.Vector3,
  forwardYaw: number,
  target: THREE.Vector3,
  def: AiEnemyDefinition,
  colliders: AABB[],
  crouched: boolean,
): { seen: boolean; dist: number; inFov: boolean } {
  const to = target.clone().sub(eye);
  const dist = to.length();
  const range = def.visionRangeM * (crouched ? 0.78 : 1);
  if (dist > range) return { seen: false, dist, inFov: false };
  const flat = new THREE.Vector3(to.x, 0, to.z);
  if (flat.lengthSq() < 1e-6) return { seen: true, dist, inFov: true };
  flat.normalize();
  const forward = new THREE.Vector3(Math.sin(forwardYaw), 0, Math.cos(forwardYaw));
  const fovCos = Math.cos(THREE.MathUtils.degToRad(def.visionFovDeg * 0.5));
  const inFov = dist < 4.5 || forward.dot(flat) >= fovCos;
  if (!inFov) return { seen: false, dist, inFov: false };
  const seen = hasLineOfSight(eye, target, colliders);
  return { seen, dist, inFov };
}

export function heardNoise(
  listener: THREE.Vector3,
  source: THREE.Vector3,
  radius: number,
  loudness = 1,
): boolean {
  return listener.distanceTo(source) <= radius * loudness;
}

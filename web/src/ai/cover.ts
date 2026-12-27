import * as THREE from "three";
import type { AABB } from "../collision";
import { hasLineOfSight } from "./perception";
import type { CoverPoint } from "./types";

export const MAP_COVER_POINTS: Array<{ id: string; x: number; z: number; peekX: number; peekZ: number }> = [
  { id: "hesco_w1", x: -6.4, z: 11.2, peekX: -5.4, peekZ: 12.3 },
  { id: "hesco_w2", x: -4.7, z: 11.4, peekX: -3.7, peekZ: 12.4 },
  { id: "hesco_e1", x: 4.8, z: 11.3, peekX: 3.8, peekZ: 12.3 },
  { id: "hesco_e2", x: 6.5, z: 11.1, peekX: 5.5, peekZ: 12.2 },
  { id: "hesco_nw", x: -7.6, z: 14.6, peekX: -6.4, peekZ: 15.4 },
  { id: "hesco_ne", x: 7.7, z: 14.4, peekX: 6.5, peekZ: 15.2 },
  { id: "hesco_s1", x: -2.2, z: 16.8, peekX: -1.4, peekZ: 17.6 },
  { id: "hesco_s2", x: 2.4, z: 16.6, peekX: 1.6, peekZ: 17.5 },
  { id: "sand_mid", x: -1.1, z: 13.6, peekX: -0.2, peekZ: 14.7 },
  { id: "sand_east", x: 8.4, z: 8.6, peekX: 7.2, peekZ: 9.4 },
  { id: "bldg_nw", x: -5.2, z: 8.6, peekX: -4.2, peekZ: 9.6 },
  { id: "bldg_ne", x: 5.2, z: 8.6, peekX: 4.2, peekZ: 9.6 },
  { id: "bldg_door_l", x: -2.4, z: 10.2, peekX: -1.4, peekZ: 11.1 },
  { id: "bldg_door_r", x: 2.4, z: 10.2, peekX: 1.4, peekZ: 11.1 },
];

export function buildCoverPoints(): CoverPoint[] {
  return MAP_COVER_POINTS.map((row) => ({
    id: row.id,
    position: new THREE.Vector3(row.x, 0, row.z),
    peek: new THREE.Vector3(row.peekX, 0, row.peekZ),
  }));
}

export function pickCover(
  from: THREE.Vector3,
  threat: THREE.Vector3,
  covers: CoverPoint[],
  colliders: AABB[],
  preference: number,
): CoverPoint | null {
  let best: CoverPoint | null = null;
  let bestScore = -Infinity;
  const threatEye = threat.clone().add(new THREE.Vector3(0, 1.45, 0));
  for (const cover of covers) {
    const distSelf = from.distanceTo(cover.position);
    if (distSelf > 18) continue;
    const distThreat = threat.distanceTo(cover.position);
    const coverEye = cover.position.clone().add(new THREE.Vector3(0, 1.05, 0));
    const blocked = !hasLineOfSight(coverEye, threatEye, colliders);
    const score =
      (blocked ? 8 : 1.5) * preference +
      (distThreat > 6 ? 2 : 0) -
      distSelf * 0.35 -
      (distThreat < 3.5 ? 4 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = cover;
    }
  }
  return best;
}

export function flankPoint(cover: CoverPoint, threat: THREE.Vector3, side: number): THREE.Vector3 {
  const toThreat = threat.clone().sub(cover.position);
  toThreat.y = 0;
  if (toThreat.lengthSq() < 1e-4) toThreat.set(0, 0, 1);
  toThreat.normalize();
  const lateral = new THREE.Vector3(-toThreat.z, 0, toThreat.x).multiplyScalar(side * 3.4);
  return cover.position.clone().add(lateral).addScaledVector(toThreat, 1.6);
}

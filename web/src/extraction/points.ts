import * as THREE from "three";
import type { ExtractPoint } from "./types";

export async function loadExtractPoints(): Promise<ExtractPoint[]> {
  const response = await fetch("./data/extraction_rules.json");
  if (!response.ok) throw new Error(`extraction_rules.json HTTP ${response.status}`);
  const raw = await response.json() as { extractionPoints?: ExtractPoint[] };
  return raw.extractionPoints ?? [];
}

export function spawnExtractBeacons(scene: THREE.Scene, points: ExtractPoint[]): THREE.Group {
  const group = new THREE.Group();
  group.name = "extract-beacons";
  for (const point of points) {
    const beacon = new THREE.Group();
    beacon.position.set(point.x, 0, point.z);
    const smoke = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.42, 3.4, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x4dff88, transparent: true, opacity: 0.28, side: THREE.DoubleSide }),
    );
    smoke.position.y = 1.8;
    const flare = new THREE.PointLight(0x66ff99, 2.4, 12, 2);
    flare.position.y = 2.2;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(point.radiusM - 0.15, point.radiusM, 32),
      new THREE.MeshBasicMaterial({ color: 0x59e08a, transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    beacon.add(smoke, flare, ring);
    group.add(beacon);
  }
  scene.add(group);
  return group;
}

export function pointOpen(point: ExtractPoint, raidTime: number, switchOn: boolean): boolean {
  if (point.kind !== "conditional") return true;
  return raidTime >= point.opensAfterSec || switchOn;
}

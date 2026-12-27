import * as THREE from "three";
import { cloneProp, type ArtAssets } from "../assets";
import type { ContainerLootTable } from "./lootTables";
import { rollContainerLoot } from "./lootTables";
import type { CatalogItem } from "./types";
import { GridInventory } from "./grid";

export type ContainerKind =
  | "wooden_crate"
  | "military_supply"
  | "weapon_box"
  | "medkit"
  | "ammo_box"
  | "safe"
  | "locker"
  | "enemy_corpse"
  | "rare_supply";

export interface WorldContainer {
  id: string;
  kind: ContainerKind;
  label: string;
  position: THREE.Vector3;
  mesh: THREE.Object3D;
  grid: GridInventory;
  searched: boolean;
  searchSec: number;
}

const PLACEMENTS: Array<{ kind: ContainerKind; label: string; x: number; z: number; table: string; searchSec: number }> = [
  { kind: "wooden_crate", label: "木箱", x: -4.55, z: 10.85, table: "wooden_crate", searchSec: 1.1 },
  { kind: "military_supply", label: "军用物资箱", x: 4.65, z: 10.8, table: "military_supply", searchSec: 1.4 },
  { kind: "weapon_box", label: "武器箱", x: 8.55, z: 16.55, table: "weapon_box", searchSec: 1.6 },
  { kind: "medkit", label: "医疗箱", x: -3.8, z: 17.6, table: "medkit_box", searchSec: 1.2 },
  { kind: "ammo_box", label: "弹药箱", x: -5.85, z: 9.55, table: "ammo_box", searchSec: 1.2 },
  { kind: "safe", label: "保险箱", x: 1.6, z: 6.4, table: "safe", searchSec: 2.2 },
  { kind: "locker", label: "储物柜", x: -1.8, z: 5.8, table: "locker", searchSec: 1.5 },
  { kind: "rare_supply", label: "稀有物资箱", x: 6.8, z: 17.2, table: "rare_supply", searchSec: 2.0 },
  { kind: "weapon_box", label: "室内武器柜", x: 3.15, z: -1.55, table: "weapon_box", searchSec: 1.6 },
  { kind: "ammo_box", label: "室内弹药箱", x: -3.35, z: -2.15, table: "ammo_box", searchSec: 1.2 },
  { kind: "medkit", label: "室内医疗箱", x: 0.15, z: -6.35, table: "medkit_box", searchSec: 1.2 },
  { kind: "military_supply", label: "瞭望台补给", x: 12.05, z: 22.1, table: "military_supply", searchSec: 1.4 },
];

export function spawnWorldContainers(
  scene: THREE.Scene,
  art: ArtAssets,
  catalog: Map<string, CatalogItem>,
  tables: ContainerLootTable[],
  difficulty: string,
  placements: Array<{ kind: ContainerKind; label: string; x: number; z: number; table: string; searchSec: number }> = PLACEMENTS,
): WorldContainer[] {
  const containers: WorldContainer[] = [];
  for (const place of placements) {
    const mesh = makeContainerMesh(art, place.kind);
    mesh.position.set(place.x, 0, place.z);
    scene.add(mesh);
    const grid = new GridInventory(6, 5, catalog);
    const table = tables.find((row) => row.id === place.table);
    for (const drop of rollContainerLoot(table, difficulty, catalog)) {
      grid.tryAdd(drop.itemId, drop.count);
    }
    containers.push({
      id: containers.some((row) => row.kind === place.kind)
        ? `box_${place.kind}_${place.x}_${place.z}`
        : `box_${place.kind}`,
      kind: place.kind,
      label: place.label,
      position: mesh.position.clone(),
      mesh,
      grid,
      searched: false,
      searchSec: place.searchSec,
    });
  }
  return containers;
}

export function corpseToContainer(
  catalog: Map<string, CatalogItem>,
  id: string,
  position: THREE.Vector3,
  items: Array<{ itemId: string; count: number }>,
  mesh: THREE.Object3D,
): WorldContainer {
  const grid = new GridInventory(5, 4, catalog);
  for (const drop of items) grid.tryAdd(drop.itemId, drop.count);
  return {
    id,
    kind: "enemy_corpse",
    label: "阵亡士兵",
    position: position.clone(),
    mesh,
    grid,
    searched: false,
    searchSec: 1.3,
  };
}

function makeContainerMesh(art: ArtAssets, kind: ContainerKind): THREE.Object3D {
  if (kind === "locker") {
    const door = cloneProp(art.shutter, 0.55);
    door.rotation.y = Math.PI;
    return door;
  }
  if (kind === "ammo_box") {
    const barrel = cloneProp(art.barrel, 1.05);
    tint(barrel, 0.45, 0.55, 0.32);
    return barrel;
  }
  if (kind === "medkit") {
    const bag = cloneProp(art.cement, 1.15);
    tint(bag, 1.4, 1.4, 1.45);
    return bag;
  }
  if (kind === "safe") {
    const crate = cloneProp(art.crate, 0.92);
    applyMetal(crate, art);
    return crate;
  }
  if (kind === "weapon_box") {
    const crate = cloneProp(art.crate, 1.18);
    crate.scale.x *= 1.25;
    tint(crate, 0.55, 0.58, 0.42);
    return crate;
  }
  if (kind === "military_supply") {
    const crate = cloneProp(art.crate, 1.12);
    tint(crate, 0.62, 0.7, 0.4);
    return crate;
  }
  if (kind === "rare_supply") {
    const crate = cloneProp(art.crate, 1.08);
    tint(crate, 1.25, 1.05, 0.45);
    return crate;
  }
  return cloneProp(art.crate, 1.02);
}

function tint(root: THREE.Object3D, r: number, g: number, b: number): void {
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
    const next = materials.map((material) => {
      const clone = material.clone();
      if ("color" in clone && clone.color instanceof THREE.Color) clone.color.setRGB(r, g, b);
      return clone;
    });
    obj.material = Array.isArray(obj.material) ? next : next[0];
  });
}

function applyMetal(root: THREE.Object3D, art: ArtAssets): void {
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    obj.material = new THREE.MeshStandardMaterial({
      map: art.metal.map,
      normalMap: art.metal.normalMap,
      roughnessMap: art.metal.roughnessMap,
      metalness: 0.72,
      roughness: 0.38,
      color: 0x8a9094,
    });
  });
}

import * as THREE from "three";
import { cloneProp, pbrFromMaps, type ArtAssets } from "../assets";
import { aabb, type AABB } from "../collision";
import type { WorldBuild } from "../world";
import { applyArtToWorld } from "../world";
import type { MapDefinition, MapPlacement } from "./types";

let dressArt: ArtAssets | null = null;

function surfaceMat(color: number, kind: "concrete" | "metal" | "road" = "concrete"): THREE.MeshStandardMaterial {
  if (!dressArt) return new THREE.MeshStandardMaterial({ color, roughness: 0.86, metalness: 0.08 });
  const maps = kind === "metal" ? dressArt.metal : kind === "road" ? dressArt.road : dressArt.concrete;
  return pbrFromMaps(maps, color, kind === "metal" ? 0.42 : 0.04, 0.9);
}

function box(group: THREE.Group, colliders: AABB[], x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number, vaultable = false): void {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), surfaceMat(color));
  mesh.name = "EZ_MapSolid";
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  colliders.push(aabb(x, y, z, sx, sy, sz, vaultable));
}

function hollowBuilding(
  group: THREE.Group,
  colliders: AABB[],
  x: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
  color: number,
): void {
  const hx = sx * 0.5;
  const hz = sz * 0.5;
  box(group, colliders, x, sy * 0.5, z - hz, sx, sy, 0.42, color);
  box(group, colliders, x - hx, sy * 0.5, z, 0.42, sy, sz, color);
  box(group, colliders, x + hx, sy * 0.5, z, 0.42, sy, sz, color);
  box(group, colliders, x - hx * 0.48, sy * 0.5, z + hz, sx * 0.36, sy, 0.42, color);
  box(group, colliders, x + hx * 0.48, sy * 0.5, z + hz, sx * 0.36, sy, 0.42, color);
  box(group, colliders, x, sy - 0.28, z + hz, Math.max(1.8, sx * 0.22), 0.56, 0.42, color);
  box(group, colliders, x, sy + 0.08, z, sx, 0.22, sz, color);
}

function ground(group: THREE.Group, color: number, size = 180): void {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), surfaceMat(color, "road"));
  mesh.name = "EZ_MapGround";
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  group.add(mesh);
}

export function applyMapLighting(world: WorldBuild, scene: THREE.Scene, renderer: THREE.WebGLRenderer, map: MapDefinition): void {
  const light = map.lighting;
  world.fog.color.setHex(light.fogColor);
  world.fog.density = light.fogDensity;
  scene.fog = world.fog;
  scene.background = new THREE.Color(light.fogColor);
  world.sun.color.setHex(light.sun);
  world.hemi.color.setHex(light.hemiSky);
  world.hemi.intensity = light.ambient;
  renderer.toneMappingExposure = light.exposure;
  if (map.id === "underground_facility") {
    scene.background = new THREE.Color(0x07090c);
    world.sun.intensity = 0.15;
    world.interiorLights[0].intensity = 9;
    world.interiorLights[0].color.setHex(0x88c8ff);
    world.interiorLights[1].intensity = 6;
    world.interiorLights[1].color.setHex(0xffb060);
  } else {
    world.sun.intensity = 2.15;
  }
}

export function dressMap(world: WorldBuild, scene: THREE.Scene, renderer: THREE.WebGLRenderer, art: ArtAssets, map: MapDefinition): void {
  world.group.clear();
  world.colliders.length = 0;
  dressArt = art;
  applyMapLighting(world, scene, renderer, map);
  if (map.id === "forest_outskirts") {
    applyArtToWorld(world, scene, renderer, art);
    applyMapLighting(world, scene, renderer, map);
    return;
  }
  if (map.id === "abandoned_industrial") dressIndustrial(world, art);
  else if (map.id === "military_base") dressMilitary(world, art);
  else if (map.id === "ruined_town") dressTown(world, art);
  else dressBunker(world);
}

function dressIndustrial(world: WorldBuild, art: ArtAssets): void {
  ground(world.group, 0x3a3d3c);
  const yard = new THREE.Mesh(new THREE.PlaneGeometry(70, 54), new THREE.MeshStandardMaterial({ color: 0x4a4e4c, roughness: 0.9 }));
  yard.rotation.x = -Math.PI / 2;
  yard.position.set(0, 0.01, 4);
  world.group.add(yard);
  hollowBuilding(world.group, world.colliders, -10, -6, 18, 8, 14, 0x5a5348);
  hollowBuilding(world.group, world.colliders, 12, -4, 14, 6.8, 12, 0x4e5558);
  const containers: Array<[number, number, number, number]> = [
    [-16, 8, 0.2, 0x8a3b2a],
    [-16, 12.4, 0.2, 0x2f5d86],
    [16, 10, -0.1, 0x3f6b3a],
    [16, 14.2, -0.1, 0x8a6a2a],
    [2, 16, 1.57, 0x6a3030],
    [-4, -16, 0, 0x34506a],
  ];
  for (const [x, z, rot, color] of containers) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(6.2, 2.6, 2.4), surfaceMat(color, "metal"));
    mesh.name = "EZ_CargoContainer";
    mesh.position.set(x, 1.3, z);
    mesh.rotation.y = rot;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    world.group.add(mesh);
    world.colliders.push(aabb(x, 1.3, z, 6.2, 2.6, 2.4, true));
  }
  for (const [x, z] of [[-6, 10], [7, 9], [0, 18]] as Array<[number, number]>) {
    const barrel = cloneProp(art.barrel, 1.05);
    barrel.position.set(x, 0, z);
    world.group.add(barrel);
    world.colliders.push(aabb(x, 0.5, z, 0.8, 1, 0.8, true));
  }
}

function dressMilitary(world: WorldBuild, art: ArtAssets): void {
  ground(world.group, 0x4a4c3a);
  hollowBuilding(world.group, world.colliders, 0, -10, 16, 6.4, 10, 0x5b5e52);
  hollowBuilding(world.group, world.colliders, -12, 2, 8, 5.2, 8, 0x54584c);
  hollowBuilding(world.group, world.colliders, 12, 2, 8, 5.2, 8, 0x54584c);
  const ring: Array<[number, number]> = [];
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2;
    ring.push([Math.cos(a) * 22, Math.sin(a) * 18 + 4]);
  }
  for (const [x, z] of ring) {
    const hesco = cloneProp(art.hesco, 0.02);
    hesco.position.set(x, 0, z);
    world.group.add(hesco);
    world.colliders.push(aabb(x, 0.7, z, 1.6, 1.4, 1.6, true));
  }
  box(world.group, world.colliders, 0, 0.55, 14, 10, 1.1, 2.2, 0x6a6248, true);
  box(world.group, world.colliders, 18, 0.08, -16, 10, 0.16, 10, 0x3a3d38);
}

function dressTown(world: WorldBuild, art: ArtAssets): void {
  ground(world.group, 0x3f3a34);
  const roadH = new THREE.Mesh(new THREE.PlaneGeometry(70, 8), new THREE.MeshStandardMaterial({ color: 0x2a2c2b, roughness: 0.95 }));
  roadH.rotation.x = -Math.PI / 2;
  roadH.position.y = 0.02;
  world.group.add(roadH);
  const roadV = new THREE.Mesh(new THREE.PlaneGeometry(8, 70), new THREE.MeshStandardMaterial({ color: 0x2a2c2b, roughness: 0.95 }));
  roadV.rotation.x = -Math.PI / 2;
  roadV.position.y = 0.021;
  world.group.add(roadV);
  const blocks: Array<[number, number, number, number, number]> = [
    [-12, 6, -12, 10, 8],
    [12, 6.5, -12, 11, 9],
    [-13, 5.5, 12, 12, 8],
    [12, 7, 13, 10, 10],
    [-12, 4.5, 0, 8, 6],
    [13, 5, 0, 8, 6],
  ];
  for (const [x, h, z, sx, sz] of blocks) {
    hollowBuilding(world.group, world.colliders, x, z, sx, h, sz, 0x6a5a4c);
  }
  for (const [x, z] of [[-4, 6], [5, -5], [-6, -8], [7, 8]] as Array<[number, number]>) {
    const rubble = cloneProp(art.cement, 1.1);
    rubble.position.set(x, 0, z);
    world.group.add(rubble);
    world.colliders.push(aabb(x, 0.45, z, 1.1, 0.9, 1.1, true));
  }
}

function dressBunker(world: WorldBuild): void {
  ground(world.group, 0x14181c, 90);
  box(world.group, world.colliders, 0, 2.4, 0, 28, 4.8, 0.6, 0x2a3138);
  box(world.group, world.colliders, 0, 2.4, 22, 28, 4.8, 0.6, 0x2a3138);
  box(world.group, world.colliders, -14, 2.4, 11, 0.6, 4.8, 22, 0x2a3138);
  box(world.group, world.colliders, 14, 2.4, 11, 0.6, 4.8, 22, 0x2a3138);
  box(world.group, world.colliders, -6, 2.2, 8, 0.5, 4.4, 10, 0x323a42);
  box(world.group, world.colliders, 6, 2.2, 8, 0.5, 4.4, 10, 0x323a42);
  box(world.group, world.colliders, 0, 2.2, -8, 12, 4.4, 0.5, 0x3a3328);
  box(world.group, world.colliders, -8, 1.2, -16, 4, 2.4, 4, 0x4a4030);
  box(world.group, world.colliders, 8, 1.2, -16, 4, 2.4, 4, 0x4a4030);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(30, 48), new THREE.MeshStandardMaterial({ color: 0x101418, roughness: 1 }));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, 4.8, 0);
  world.group.add(ceil);
  const lampA = new THREE.PointLight(0x79d0ff, 8, 18, 2);
  lampA.position.set(-4, 3.6, 10);
  const lampB = new THREE.PointLight(0xffb060, 7, 16, 2);
  lampB.position.set(5, 3.4, -10);
  world.group.add(lampA, lampB);
}

export function placementsFor(mapId: string): MapPlacement[] | undefined {
  if (mapId === "forest_outskirts") return undefined;
  if (mapId === "abandoned_industrial") {
    return [
      { kind: "wooden_crate", label: "货箱", x: -16, z: 8, table: "wooden_crate", searchSec: 1.1 },
      { kind: "military_supply", label: "工业补给", x: 16, z: 10, table: "military_supply", searchSec: 1.4 },
      { kind: "weapon_box", label: "武器箱", x: 12, z: -4, table: "weapon_box", searchSec: 1.6 },
      { kind: "medkit", label: "医疗箱", x: -10, z: -2, table: "medkit_box", searchSec: 1.2 },
      { kind: "ammo_box", label: "弹药箱", x: 2, z: 16, table: "ammo_box", searchSec: 1.2 },
      { kind: "safe", label: "办公室保险柜", x: 6, z: 4, table: "safe", searchSec: 2.2 },
      { kind: "locker", label: "更衣室柜", x: -8, z: 2, table: "locker", searchSec: 1.5 },
      { kind: "rare_supply", label: "封存货柜", x: -4, z: -16, table: "rare_supply", searchSec: 2.0 },
    ];
  }
  if (mapId === "military_base") {
    return [
      { kind: "wooden_crate", label: "营房木箱", x: -12, z: 2, table: "wooden_crate", searchSec: 1.1 },
      { kind: "military_supply", label: "军需库", x: 12, z: 2, table: "military_supply", searchSec: 1.4 },
      { kind: "weapon_box", label: "武器库", x: 0, z: -10, table: "weapon_box", searchSec: 1.6 },
      { kind: "locker", label: "室内装备柜", x: -2.4, z: -11.2, table: "locker", searchSec: 1.5 },
      { kind: "ammo_box", label: "室内弹药箱", x: 2.6, z: -8.6, table: "ammo_box", searchSec: 1.2 },
      { kind: "medkit", label: "野战医疗", x: -6, z: 8, table: "medkit_box", searchSec: 1.2 },
      { kind: "ammo_box", label: "弹药堆", x: 6, z: 8, table: "ammo_box", searchSec: 1.2 },
      { kind: "safe", label: "指挥保险柜", x: 0, z: -6, table: "safe", searchSec: 2.2 },
      { kind: "locker", label: "装备柜", x: -10, z: -4, table: "locker", searchSec: 1.5 },
      { kind: "rare_supply", label: "加密补给", x: 18, z: -16, table: "rare_supply", searchSec: 2.0 },
    ];
  }
  if (mapId === "ruined_town") {
    return [
      { kind: "wooden_crate", label: "民居箱", x: -12, z: 12, table: "wooden_crate", searchSec: 1.1 },
      { kind: "military_supply", label: "遗弃补给", x: 12, z: 13, table: "military_supply", searchSec: 1.4 },
      { kind: "weapon_box", label: "武器箱", x: 13, z: 0, table: "weapon_box", searchSec: 1.6 },
      { kind: "medkit", label: "诊所药箱", x: -13, z: 0, table: "medkit_box", searchSec: 1.2 },
      { kind: "ammo_box", label: "弹药箱", x: -4, z: 6, table: "ammo_box", searchSec: 1.2 },
      { kind: "safe", label: "当铺保险柜", x: 0, z: 0, table: "safe", searchSec: 2.2 },
      { kind: "locker", label: "公寓柜", x: 12, z: -12, table: "locker", searchSec: 1.5 },
      { kind: "rare_supply", label: "教堂密藏", x: 4, z: -22, table: "rare_supply", searchSec: 2.0 },
    ];
  }
  return [
    { kind: "wooden_crate", label: "补给箱", x: -8, z: 14, table: "wooden_crate", searchSec: 1.1 },
    { kind: "military_supply", label: "军用箱", x: 8, z: 14, table: "military_supply", searchSec: 1.4 },
    { kind: "weapon_box", label: "武器库", x: -8, z: 4, table: "weapon_box", searchSec: 1.6 },
    { kind: "medkit", label: "医疗站", x: 8, z: 4, table: "medkit_box", searchSec: 1.2 },
    { kind: "ammo_box", label: "弹药库", x: 0, z: 10, table: "ammo_box", searchSec: 1.2 },
    { kind: "safe", label: "金库", x: 0, z: -8, table: "safe", searchSec: 2.2 },
    { kind: "locker", label: "档案柜", x: -8, z: -16, table: "locker", searchSec: 1.5 },
    { kind: "rare_supply", label: "高价值库", x: 8, z: -16, table: "rare_supply", searchSec: 2.0 },
  ];
}

export function enemyHomes(map: MapDefinition): Array<{ home: THREE.Vector3; cover: THREE.Vector3; peek: THREE.Vector3 }> {
  const spots: Array<{ home: THREE.Vector3; cover: THREE.Vector3; peek: THREE.Vector3 }> = [];
  for (let i = 0; i < map.enemyCount; i += 1) {
    const angle = (i / Math.max(1, map.enemyCount)) * Math.PI * 2;
    const radius = map.id === "underground_facility" ? 8 : map.id === "ruined_town" ? 10 : 11;
    const cx = map.spawn.x * 0.15;
    const cz = map.id === "forest_outskirts" ? 12 : map.spawn.z * 0.2;
    const home = new THREE.Vector3(cx + Math.cos(angle) * radius, 0, cz + Math.sin(angle) * radius * 0.7);
    spots.push({ home, cover: home.clone(), peek: home.clone().add(new THREE.Vector3(0.8, 0, 0.4)) });
  }
  return spots;
}

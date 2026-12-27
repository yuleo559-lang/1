import * as THREE from "three";
import { cloneProp, pbrFromMaps, type ArtAssets, type PbrMaps } from "./assets";
import { aabb, type AABB } from "./collision";
import type { QualityConfig } from "./settings";

export interface WorldBuild {
  group: THREE.Group;
  colliders: AABB[];
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  interiorLights: THREE.PointLight[];
  fog: THREE.FogExp2;
}

const BUILDING_SCALE = 1.0;
const BUILDING_WRAP: [number, number, number] = [0.00028, 0.09369, -1.48204];
const HESCO_SCALE = 0.02;
const HESCO_WRAP: [number, number, number] = [0.03453, 0.01945, 0.1021];
const SAND_SCALE = 1.0;
const SAND_WRAP: [number, number, number] = [0.48907, 0.00862, 0.11524];
const PINE_SCALE = 0.02;
const PINE_WRAP: [number, number, number] = [-0.94048, 0.04986, 5.00454];

function placeWrapped(
  group: THREE.Group,
  source: THREE.Object3D,
  scale: number,
  wrap: [number, number, number],
  x: number,
  z: number,
  rotY = 0,
): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.position.set(x, 0, z);
  wrapper.rotation.y = rotY;
  const model = cloneProp(source, scale);
  model.position.set(wrap[0], wrap[1], wrap[2]);
  wrapper.add(model);
  group.add(wrapper);
  return wrapper;
}

function addCollider(colliders: AABB[], x: number, y: number, z: number, sx: number, sy: number, sz: number, vaultable = false): void {
  colliders.push(aabb(x, y, z, sx, sy, sz, vaultable));
}

function setRepeat(maps: PbrMaps, repeat: number): void {
  maps.map.repeat.set(repeat, repeat);
  maps.normalMap.repeat.set(repeat, repeat);
  maps.roughnessMap.repeat.set(repeat, repeat);
}

export function buildWorld(scene: THREE.Scene, quality: QualityConfig): WorldBuild {
  const group = new THREE.Group();
  const colliders: AABB[] = [];
  scene.add(group);

  const hemi = new THREE.HemisphereLight(0xc9d3dc, 0x5c5848, 0.72);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xe8eef2, 2.15);
  sun.position.set(22, 36, 14);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 70;
  sun.shadow.camera.left = -25;
  sun.shadow.camera.right = 25;
  sun.shadow.camera.top = 25;
  sun.shadow.camera.bottom = -25;
  sun.shadow.bias = -0.00025;
  sun.shadow.radius = 1.4;
  scene.add(sun);
  scene.add(sun.target);

  const interiorLights = [
    new THREE.PointLight(0xffe2b8, 6, 16, 2),
    new THREE.PointLight(0xd5e4ff, 3.2, 12, 2),
  ];
  interiorLights[0].position.set(0, 3.4, 0);
  interiorLights[1].position.set(0, 2.6, 12);
  for (const light of interiorLights) scene.add(light);

  const fog = new THREE.FogExp2(0x8d9690, quality.fogDensity * 0.85);
  scene.fog = fog;
  scene.background = new THREE.Color(0x8d9690);

  return { group, colliders, sun, hemi, interiorLights, fog };
}

export function applyArtToWorld(world: WorldBuild, scene: THREE.Scene, renderer: THREE.WebGLRenderer, art: ArtAssets): void {
  setRepeat(art.road, 16);
  setRepeat(art.concrete, 16);
  const roadMat = pbrFromMaps(art.road, 0xffffff, 0.04, 0.92);
  const dirtMaps: PbrMaps = {
    map: art.road.map.clone(),
    normalMap: art.road.normalMap.clone(),
    roughnessMap: art.road.roughnessMap.clone(),
  };
  setRepeat(dirtMaps, 48);
  dirtMaps.map.needsUpdate = true;
  dirtMaps.normalMap.needsUpdate = true;
  dirtMaps.roughnessMap.needsUpdate = true;
  const dirtMat = pbrFromMaps(dirtMaps, 0xffffff, 0.04, 0.92);
  const concreteMat = pbrFromMaps(art.concrete, 0x5c605a, 0.02, 0.96);
  concreteMat.envMapIntensity = 0.08;

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), dirtMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  world.group.add(ground);

  const courtyard = new THREE.Mesh(new THREE.PlaneGeometry(36, 28), concreteMat);
  courtyard.rotation.x = -Math.PI / 2;
  courtyard.position.set(0, 0.008, 13.2);
  courtyard.receiveShadow = true;
  world.group.add(courtyard);

  const road = new THREE.Mesh(new THREE.PlaneGeometry(10, 46), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.02, 22);
  road.receiveShadow = true;
  world.group.add(road);

  placeWrapped(world.group, art.building, BUILDING_SCALE, BUILDING_WRAP, 0, 0, 0);
  addCollider(world.colliders, 0, 2.95, -9.55, 11.6, 5.9, 0.42);
  addCollider(world.colliders, -5.7, 2.95, 0, 0.42, 5.9, 19.2);
  addCollider(world.colliders, 5.7, 2.95, 0, 0.42, 5.9, 19.2);
  addCollider(world.colliders, -3.55, 2.95, 9.55, 4.4, 5.9, 0.42);
  addCollider(world.colliders, 3.55, 2.95, 9.55, 4.4, 5.9, 0.42);
  addCollider(world.colliders, 0, 5.55, 9.55, 2.6, 0.7, 0.42);

  const hescoSpots: Array<[number, number, number]> = [
    [-6.4, 11.2, 0.2],
    [-4.7, 11.4, 0.15],
    [4.8, 11.3, -0.18],
    [6.5, 11.1, -0.22],
    [-7.6, 14.6, 1.35],
    [7.7, 14.4, -1.32],
    [-2.2, 16.8, 0.05],
    [2.4, 16.6, -0.08],
  ];
  for (const [x, z, rot] of hescoSpots) {
    placeWrapped(world.group, art.hesco, HESCO_SCALE, HESCO_WRAP, x, z, rot);
    addCollider(world.colliders, x, 0.66, z, 1.45, 1.32, 1.45, true);
  }

  placeWrapped(world.group, art.sandbags, SAND_SCALE, SAND_WRAP, -1.1, 13.6, 0.04);
  addCollider(world.colliders, -1.1, 0.5, 13.6, 6.3, 1.0, 2.4, true);
  placeWrapped(world.group, art.sandbags, SAND_SCALE, SAND_WRAP, 8.4, 8.6, Math.PI / 2);
  addCollider(world.colliders, 8.4, 0.5, 8.6, 2.5, 1.0, 6.3, true);

  const props: Array<[THREE.Object3D, number, number, number, number]> = [
    [art.crate, 1.08, -4.55, 10.85, 0.18],
    [art.crate, 0.98, -4.35, 11.7, -0.22],
    [art.crate, 1.08, 4.65, 10.8, -0.16],
    [art.crate, 0.94, 8.55, 16.55, 0.42],
    [art.barrel, 1.05, -5.85, 9.55, 0.35],
    [art.barrel, 1.05, 5.95, 9.5, 0.2],
    [art.barrel, 1.0, -7.35, 12.55, 0.55],
    [art.barrel, 1.0, 7.45, 12.35, -0.28],
    [art.tyre, 1.0, 3.6, 18.4, 0.7],
    [art.tyre, 1.0, 4.4, 18.7, 1.4],
    [art.cement, 1.0, -3.8, 17.6, 0.2],
    [art.cement, 1.0, -3.1, 17.9, 0.8],
    [art.cement, 1.0, 6.8, 17.2, -0.3],
  ];
  for (const [src, scale, x, z, rot] of props) {
    const prop = cloneProp(src, scale);
    prop.position.set(x, 0, z);
    prop.rotation.y = rot;
    world.group.add(prop);
    addCollider(world.colliders, x, 0.45, z, 0.9, 0.9, 0.9, true);
  }

  const pines: Array<[number, number, number]> = [
    [-18, -8, 0.2],
    [-20, 6, 1.1],
    [-17, 18, 2.0],
    [18, -10, 0.6],
    [21, 4, 1.7],
    [19, 16, 2.4],
    [-12, 26, 0.9],
    [13, 27, 1.8],
  ];
  for (const [x, z, rot] of pines) {
    placeWrapped(world.group, art.pine, PINE_SCALE, PINE_WRAP, x, z, rot);
    addCollider(world.colliders, x, 1.4, z, 0.7, 2.8, 0.7);
  }

  const shrubs: Array<[number, number, number, number]> = [
    [-14, 12, 0.9, 0.2],
    [-15, 20, 0.85, 1.1],
    [14.5, 11, 0.88, 0.6],
    [15.2, 21, 0.82, 1.8],
    [-10, 24, 0.8, 2.2],
    [11, 23.5, 0.84, 0.4],
  ];
  for (const [x, z, scale, rot] of shrubs) {
    const shrub = cloneProp(art.shrub, scale);
    shrub.position.set(x, 0, z);
    shrub.rotation.y = rot;
    world.group.add(shrub);
  }
  const ferns: Array<[number, number, number]> = [
    [-13.2, 8.5, 1.0],
    [13.4, 8.2, 0.95],
    [-16, 15, 1.05],
    [16.2, 14.4, 0.98],
    [-8.5, 22, 0.9],
    [9.2, 22.4, 0.92],
  ];
  for (const [x, z, scale] of ferns) {
    const fern = cloneProp(art.fern, scale);
    fern.position.set(x, 0, z);
    world.group.add(fern);
  }

  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(art.hdri).texture;
  scene.environment = env;
  scene.background = art.hdri;
  scene.backgroundBlurriness = 0.04;
  scene.backgroundIntensity = 0.92;
  world.fog.density *= 0.7;
  world.hemi.intensity = 0.48;
  pmrem.dispose();
}

export function applyWorldQuality(world: WorldBuild, quality: QualityConfig, renderer: THREE.WebGLRenderer): void {
  renderer.setPixelRatio(quality.pixelRatio);
  renderer.shadowMap.enabled = quality.shadowMapSize > 0;
  renderer.shadowMap.type = quality.shadowMapSize >= 2048 ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  if (world.sun.shadow.map) {
    world.sun.shadow.map.dispose();
    world.sun.shadow.map = null;
  }
  world.sun.shadow.mapSize.set(quality.shadowMapSize, quality.shadowMapSize);
  world.sun.shadow.camera.far = quality.shadowDistance;
  const extent = Math.max(18, quality.shadowDistance * 0.42);
  world.sun.shadow.camera.left = -extent;
  world.sun.shadow.camera.right = extent;
  world.sun.shadow.camera.top = extent;
  world.sun.shadow.camera.bottom = -extent;
  world.sun.shadow.camera.updateProjectionMatrix();
  world.fog.density = quality.fogDensity;
  world.interiorLights.forEach((light, index) => {
    light.visible = index < quality.dynamicLights;
    light.castShadow = quality.postProcessing && index === 0;
  });
}

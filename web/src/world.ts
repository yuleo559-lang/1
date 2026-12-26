import * as THREE from "three";
import { cloneProp, pbrFromMaps, type ArtAssets } from "./assets";
import { aabb, type AABB } from "./collision";
import { createTextureSet, pbr, type TextureSet } from "./textures";
import type { QualityConfig } from "./settings";

export interface WorldBuild {
  group: THREE.Group;
  colliders: AABB[];
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  interiorLights: THREE.PointLight[];
  fog: THREE.FogExp2;
  textures: TextureSet;
}

interface Mats {
  concrete: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  camo: THREE.MeshStandardMaterial;
  asphalt: THREE.MeshStandardMaterial;
  foliage: THREE.MeshStandardMaterial;
  dirt: THREE.MeshStandardMaterial;
  sandbag: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  crate: THREE.MeshStandardMaterial;
}

function mesh(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  cast = true,
  receive = true,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  if (!geo.getAttribute("uv2") && geo.getAttribute("uv")) {
    geo.setAttribute("uv2", geo.getAttribute("uv"));
  }
  return m;
}

function addBox(
  group: THREE.Group,
  colliders: AABB[],
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
  collide = true,
  vaultable = false,
): THREE.Mesh {
  const m = mesh(new THREE.BoxGeometry(sx, sy, sz), mat, x, y, z);
  group.add(m);
  if (collide) {
    colliders.push(aabb(x, y, z, sx, sy, sz, vaultable));
  }
  return m;
}

function addWallRun(
  group: THREE.Group,
  colliders: AABB[],
  mat: THREE.Material,
  x: number,
  z: number,
  sx: number,
  sz: number,
  height: number,
  yBase = 0,
): void {
  addBox(group, colliders, mat, x, yBase + height * 0.5, z, sx, height, sz);
}

function addBuildingShell(
  group: THREE.Group,
  colliders: AABB[],
  mats: Mats,
  cx: number,
  cz: number,
  width: number,
  depth: number,
  height: number,
  door: "south" | "north" | "east" | "west",
  doorWidth: number,
): void {
  const t = 0.38;
  const hw = width * 0.5;
  const hd = depth * 0.5;
  const y = height * 0.5;

  const addSide = (
    axis: "x" | "z",
    sign: number,
    hasDoor: boolean,
  ): void => {
    if (axis === "z") {
      const z = cz + sign * (hd - t * 0.5);
      if (!hasDoor) {
        addBox(group, colliders, mats.concrete, cx, y, z, width, height, t);
        return;
      }
      const side = (width - doorWidth) * 0.5;
      addBox(group, colliders, mats.concrete, cx - (doorWidth + side) * 0.5, y, z, side, height, t);
      addBox(group, colliders, mats.concrete, cx + (doorWidth + side) * 0.5, y, z, side, height, t);
      addBox(group, colliders, mats.concrete, cx, height - 0.35, z, doorWidth, 0.7, t, false);
    } else {
      const x = cx + sign * (hw - t * 0.5);
      if (!hasDoor) {
        addBox(group, colliders, mats.concrete, x, y, cz, t, height, depth);
        return;
      }
      const side = (depth - doorWidth) * 0.5;
      addBox(group, colliders, mats.concrete, x, y, cz - (doorWidth + side) * 0.5, t, height, side);
      addBox(group, colliders, mats.concrete, x, y, cz + (doorWidth + side) * 0.5, t, height, side);
      addBox(group, colliders, mats.concrete, x, height - 0.35, cz, t, 0.7, doorWidth, false);
    }
  };

  addSide("z", -1, door === "south");
  addSide("z", 1, door === "north");
  addSide("x", -1, door === "west");
  addSide("x", 1, door === "east");

  addBox(group, colliders, mats.concrete, cx, height + 0.12, cz, width + 0.3, 0.24, depth + 0.3);
  addBox(group, colliders, mats.asphalt, cx, 0.04, cz, width - 0.5, 0.08, depth - 0.5, false);
}

function addSandbags(
  group: THREE.Group,
  colliders: AABB[],
  mat: THREE.Material,
  x: number,
  z: number,
  count: number,
  alongX: boolean,
): void {
  for (let i = 0; i < count; i += 1) {
    const ox = alongX ? (i - (count - 1) * 0.5) * 0.72 : 0;
    const oz = alongX ? 0 : (i - (count - 1) * 0.5) * 0.72;
    addBox(group, colliders, mat, x + ox, 0.28, z + oz, alongX ? 0.7 : 0.42, 0.56, alongX ? 0.42 : 0.7, true, true);
    addBox(group, colliders, mat, x + ox, 0.78, z + oz, alongX ? 0.66 : 0.4, 0.42, alongX ? 0.4 : 0.66, true, true);
  }
}

function addTree(group: THREE.Group, mats: Mats, x: number, z: number, scale: number): void {
  const trunk = mesh(new THREE.CylinderGeometry(0.16 * scale, 0.22 * scale, 2.2 * scale, 7), mats.wood, x, 1.1 * scale, z);
  const crown = mesh(new THREE.ConeGeometry(1.35 * scale, 3.2 * scale, 8), mats.foliage, x, 3.1 * scale, z);
  const crown2 = mesh(new THREE.ConeGeometry(1.05 * scale, 2.4 * scale, 8), mats.foliage, x, 4.3 * scale, z);
  group.add(trunk, crown, crown2);
}

export function buildWorld(scene: THREE.Scene, quality: QualityConfig): WorldBuild {
  const textures = createTextureSet(quality.anisotropy);
  const mats: Mats = {
    concrete: pbr(textures.concrete, 0xb7b3a8, 0.92, 0.04),
    metal: pbr(textures.metal, 0x8d9498, 0.38, 0.78),
    camo: pbr(textures.camo, 0xffffff, 0.86, 0.02),
    asphalt: pbr(textures.asphalt, 0xc4c0b4, 0.92, 0.02),
    foliage: pbr(textures.foliage, 0xffffff, 0.9, 0),
    dirt: pbr(textures.dirt, 0xd8c8a4, 0.96, 0),
    sandbag: pbr(textures.sandbag, 0xffffff, 0.93, 0),
    wood: pbr(textures.wood, 0xffffff, 0.84, 0.02),
    crate: pbr(textures.crate, 0xffffff, 0.8, 0.04),
  };

  const group = new THREE.Group();
  const colliders: AABB[] = [];

  const ground = mesh(new THREE.PlaneGeometry(220, 220), mats.dirt, 0, 0, 0, false, true);
  ground.rotation.x = -Math.PI / 2;
  group.add(ground);

  const pad = mesh(new THREE.PlaneGeometry(78, 78), mats.asphalt, 0, 0.01, 0, false, true);
  pad.rotation.x = -Math.PI / 2;
  group.add(pad);

  addWallRun(group, colliders, mats.concrete, 0, -38, 78, 0.7, 2.6);
  addWallRun(group, colliders, mats.concrete, 0, 38, 78, 0.7, 2.6);
  addWallRun(group, colliders, mats.concrete, -38, 0, 0.7, 78, 2.6);
  addWallRun(group, colliders, mats.concrete, 38, 0, 0.7, 78, 2.6);

  addBuildingShell(group, colliders, mats, -14, -8, 16, 12, 4.2, "south", 2.2);
  addBox(group, colliders, mats.concrete, -14, 2.1, -8, 0.28, 4.2, 7.2);
  addBox(group, colliders, mats.concrete, -17.4, 2.1, -8, 6.4, 4.2, 0.28);
  addBox(group, colliders, mats.crate, -18.5, 0.55, -11.4, 1.1, 1.1, 1.1, true, true);
  addBox(group, colliders, mats.crate, -17.2, 0.4, -11.5, 0.8, 0.8, 0.8, true, true);
  addBox(group, colliders, mats.metal, -10.2, 0.7, -11.6, 1.8, 1.4, 0.7);
  addBox(group, colliders, mats.wood, -10.4, 0.45, -5.2, 2.2, 0.9, 0.8, true, true);

  addBuildingShell(group, colliders, mats, 15, 8, 18, 13, 5.1, "west", 3.4);
  addBox(group, colliders, mats.metal, 18.5, 1.1, 11.4, 3.4, 2.2, 1.2);
  addBox(group, colliders, mats.crate, 12.2, 0.6, 11.6, 1.2, 1.2, 1.2, true, true);
  addBox(group, colliders, mats.crate, 13.5, 0.6, 11.6, 1.2, 1.2, 1.2, true, true);
  addBox(group, colliders, mats.crate, 12.8, 1.8, 11.6, 1.2, 1.2, 1.2, true, false);
  addBox(group, colliders, mats.wood, 20.4, 0.5, 4.2, 2.6, 1.0, 1.1, true, true);

  const towerX = 24;
  const towerZ = -20;
  addBox(group, colliders, mats.metal, towerX - 1.3, 3.2, towerZ - 1.3, 0.22, 6.4, 0.22);
  addBox(group, colliders, mats.metal, towerX + 1.3, 3.2, towerZ - 1.3, 0.22, 6.4, 0.22);
  addBox(group, colliders, mats.metal, towerX - 1.3, 3.2, towerZ + 1.3, 0.22, 6.4, 0.22);
  addBox(group, colliders, mats.metal, towerX + 1.3, 3.2, towerZ + 1.3, 0.22, 6.4, 0.22);
  addBox(group, colliders, mats.wood, towerX, 6.45, towerZ, 3.4, 0.18, 3.4, true, false);
  addBox(group, colliders, mats.metal, towerX, 7.15, towerZ - 1.55, 3.2, 1.1, 0.12, false);
  addBox(group, colliders, mats.metal, towerX, 7.15, towerZ + 1.55, 3.2, 1.1, 0.12, false);
  addBox(group, colliders, mats.metal, towerX - 1.55, 7.15, towerZ, 0.12, 1.1, 3.2, false);
  addBox(group, colliders, mats.camo, towerX, 8.05, towerZ, 3.8, 0.12, 3.8, false);
  for (let i = 0; i < 10; i += 1) {
    addBox(group, colliders, mats.wood, towerX - 2.3, 0.28 + i * 0.62, towerZ + 1.7 - i * 0.08, 0.9, 0.12, 0.42, true, false);
  }

  addSandbags(group, colliders, mats.sandbag, -4, 10, 6, true);
  addSandbags(group, colliders, mats.sandbag, 6, -2, 5, false);
  addSandbags(group, colliders, mats.sandbag, -22, 12, 4, true);

  addBox(group, colliders, mats.concrete, 0, 0.55, 4, 3.4, 1.1, 0.55, true, true);
  addBox(group, colliders, mats.concrete, 4.2, 0.5, -14, 0.55, 1.0, 3.2, true, true);
  addBox(group, colliders, mats.metal, -6, 0.48, -18, 2.8, 0.96, 0.7, true, true);
  addBox(group, colliders, mats.concrete, 8, 0.7, 16, 4.6, 1.4, 0.5, true, false);
  addBox(group, colliders, mats.crate, -2, 0.55, -2, 1.1, 1.1, 1.1, true, true);
  addBox(group, colliders, mats.crate, -0.7, 0.55, -2.1, 1.1, 1.1, 1.1, true, true);
  addBox(group, colliders, mats.crate, -1.3, 1.65, -2, 1.1, 1.1, 1.1, true, false);

  const lampMat = mats.metal;
  for (const [lx, lz] of [
    [-8, 18],
    [10, 18],
    [-26, -2],
    [26, 4],
  ] as Array<[number, number]>) {
    addBox(group, colliders, lampMat, lx, 2.3, lz, 0.16, 4.6, 0.16, false);
    const bulb = mesh(new THREE.SphereGeometry(0.16, 10, 10), new THREE.MeshStandardMaterial({
      color: 0xffe2a8,
      emissive: 0xffc56a,
      emissiveIntensity: 1.4,
      roughness: 0.3,
    }), lx, 4.6, lz, false, false);
    group.add(bulb);
  }

  const rng = (n: number): number => {
    const x = Math.sin(n * 12.9898) * 43758.5453;
    return x - Math.floor(x);
  };
  for (let i = 0; i < quality.foliageCount; i += 1) {
    const ang = rng(i + 1) * Math.PI * 2;
    const rad = 44 + rng(i + 9) * 28;
    addTree(group, mats, Math.cos(ang) * rad, Math.sin(ang) * rad, 0.8 + rng(i + 3) * 0.7);
  }
  for (let i = 0; i < 18; i += 1) {
    addTree(group, mats, -46 + rng(i + 21) * 10, -30 + i * 3.2, 1 + rng(i) * 0.4);
  }

  scene.add(group);

  const hemi = new THREE.HemisphereLight(0xd7e2f0, 0x6a7058, 1.15);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffe6c2, 2.8);
  sun.position.set(28, 42, 16);
  sun.castShadow = true;
  sun.shadow.mapSize.set(quality.shadowMapSize, quality.shadowMapSize);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = quality.shadowDistance + 30;
  const extent = quality.shadowDistance;
  sun.shadow.camera.left = -extent;
  sun.shadow.camera.right = extent;
  sun.shadow.camera.top = extent;
  sun.shadow.camera.bottom = -extent;
  sun.shadow.bias = -0.00025;
  scene.add(sun);
  scene.add(sun.target);

  const interiorLights = [
    new THREE.PointLight(0xffd7a0, 8, 14, 2),
    new THREE.PointLight(0xffd7a0, 7, 16, 2),
    new THREE.PointLight(0xb9d2ff, 4, 10, 2),
  ];
  interiorLights[0].position.set(-14, 3.4, -8);
  interiorLights[1].position.set(15, 3.8, 8);
  interiorLights[2].position.set(24, 7.2, -20);
  for (const light of interiorLights) {
    scene.add(light);
  }

  const fog = new THREE.FogExp2(0x9aa38c, quality.fogDensity * 0.72);
  scene.fog = fog;
  scene.background = new THREE.Color(0x9aa38c);

  return { group, colliders, sun, hemi, interiorLights, fog, textures };
}

function hideMesh(mesh: THREE.Object3D): void {
  mesh.visible = false;
}

function placeProp(group: THREE.Group, source: THREE.Object3D, x: number, y: number, z: number, scale: number, rotY = 0): void {
  const prop = cloneProp(source, scale);
  prop.position.set(x, y, z);
  prop.rotation.y = rotY;
  group.add(prop);
}

export function applyArtToWorld(world: WorldBuild, scene: THREE.Scene, renderer: THREE.WebGLRenderer, art: ArtAssets): void {
  const mats = {
    concrete: pbrFromMaps(art.concrete, 0xffffff, 0.04, 1),
    metal: pbrFromMaps(art.metal, 0xffffff, 0.72, 0.55),
    dirt: pbrFromMaps(art.ground, 0xffffff, 0.02, 1),
    asphalt: pbrFromMaps(art.asphalt, 0xffffff, 0.04, 1),
    wood: pbrFromMaps(art.wood, 0xffffff, 0.04, 1),
    crate: pbrFromMaps(art.wood, 0xffffff, 0.04, 1),
    sandbag: pbrFromMaps(art.fabric, 0xcbb892, 0.02, 1),
    camo: pbrFromMaps(art.fabric, 0x8d9478, 0.04, 1),
  };

  world.group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !(obj.material instanceof THREE.MeshStandardMaterial)) return;
    const current = obj.material;
    if (current.map === world.textures.concrete) obj.material = mats.concrete;
    else if (current.map === world.textures.metal) obj.material = mats.metal;
    else if (current.map === world.textures.dirt) obj.material = mats.dirt;
    else if (current.map === world.textures.asphalt) obj.material = mats.asphalt;
    else if (current.map === world.textures.wood) obj.material = mats.wood;
    else if (current.map === world.textures.crate) obj.material = mats.crate;
    else if (current.map === world.textures.sandbag) obj.material = mats.sandbag;
    else if (current.map === world.textures.camo) obj.material = mats.camo;
    if (obj.geometry && !obj.geometry.getAttribute("uv2") && obj.geometry.getAttribute("uv")) {
      obj.geometry.setAttribute("uv2", obj.geometry.getAttribute("uv"));
    }
  });

  const crateMeshes: THREE.Mesh[] = [];
  world.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material === mats.crate) crateMeshes.push(obj);
  });
  for (const mesh of crateMeshes) {
    hideMesh(mesh);
    placeProp(world.group, art.crate, mesh.position.x, mesh.position.y - 0.55, mesh.position.z, 0.95, mesh.rotation.y);
  }

  const barrierSpecs: Array<[number, number, number, number]> = [
    [0, 0, 4, 0],
    [4.2, 0, -14, Math.PI / 2],
    [8, 0, 16, 0],
  ];
  for (const [x, y, z, rot] of barrierSpecs) {
    placeProp(world.group, art.barrier, x, y, z, 0.85, rot);
  }
  world.group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const p = obj.position;
    if (
      (Math.abs(p.x - 0) < 0.05 && Math.abs(p.z - 4) < 0.05 && Math.abs(p.y - 0.55) < 0.05) ||
      (Math.abs(p.x - 4.2) < 0.05 && Math.abs(p.z + 14) < 0.05) ||
      (Math.abs(p.x - 8) < 0.05 && Math.abs(p.z - 16) < 0.05)
    ) {
      hideMesh(obj);
    }
  });

  placeProp(world.group, art.barrel, -5.2, 0, -17.4, 1.05, 0.3);
  placeProp(world.group, art.barrel, -4.4, 0, -18.3, 1.0, 1.1);
  placeProp(world.group, art.ammo, -10.6, 0, -10.8, 1.15, 0.4);
  placeProp(world.group, art.boulder, 11.5, 0, -8.5, 0.55, 0.7);
  placeProp(world.group, art.boulder, -9.2, 0, 14.2, 0.42, 1.8);
  placeProp(world.group, art.shrub, -30, 0, 8, 0.55, 0.2);
  placeProp(world.group, art.shrub, 29, 0, -6, 0.5, 1.4);
  placeProp(world.group, art.shrub, 6, 0, 28, 0.48, 2.2);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(art.hdri).texture;
  scene.environment = env;
  scene.background = art.hdri;
  scene.backgroundBlurriness = 0.02;
  scene.backgroundIntensity = 1.05;
  world.fog.density *= 0.45;
  world.hemi.intensity = 0.55;
  pmrem.dispose();
}

export function applyWorldQuality(world: WorldBuild, quality: QualityConfig, renderer: THREE.WebGLRenderer): void {
  renderer.setPixelRatio(quality.pixelRatio);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = quality.shadowMapSize >= 2048 ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  world.sun.shadow.mapSize.set(quality.shadowMapSize, quality.shadowMapSize);
  world.sun.shadow.camera.far = quality.shadowDistance + 30;
  const extent = quality.shadowDistance;
  world.sun.shadow.camera.left = -extent;
  world.sun.shadow.camera.right = extent;
  world.sun.shadow.camera.top = extent;
  world.sun.shadow.camera.bottom = -extent;
  world.sun.shadow.camera.updateProjectionMatrix();
  world.fog.density = quality.fogDensity;
}

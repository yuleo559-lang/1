import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import type { SwatClips } from "./soldier";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

export interface PbrMaps {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  armMap: THREE.Texture;
}

export interface ArtAssets {
  concrete: PbrMaps;
  metal: PbrMaps;
  ground: PbrMaps;
  wood: PbrMaps;
  fabric: PbrMaps;
  asphalt: PbrMaps;
  hdri: THREE.DataTexture;
  soldier: THREE.Group;
  swatClips: SwatClips;
  rifle: THREE.Object3D;
  smg: THREE.Object3D;
  pistol: THREE.Object3D;
  crate: THREE.Object3D;
  barrel: THREE.Object3D;
  boulder: THREE.Object3D;
  barrier: THREE.Object3D;
  ammo: THREE.Object3D;
  shrub: THREE.Object3D;
}

const ROOT = "./assets";

function assetUrl(path: string): string {
  return `${ROOT}/${path}`;
}

function prep(tex: THREE.Texture, anisotropy: number, color: boolean, repeat: number): THREE.Texture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = anisotropy;
  tex.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

async function loadPbr(loader: THREE.TextureLoader, id: string, anisotropy: number, repeat: number): Promise<PbrMaps> {
  const [map, normalMap, armMap] = await Promise.all([
    loader.loadAsync(assetUrl(`textures/${id}/${id}_diff_1k.jpg`)),
    loader.loadAsync(assetUrl(`textures/${id}/${id}_nor_gl_1k.jpg`)),
    loader.loadAsync(assetUrl(`textures/${id}/${id}_arm_1k.jpg`)),
  ]);
  return {
    map: prep(map, anisotropy, true, repeat),
    normalMap: prep(normalMap, anisotropy, false, repeat),
    armMap: prep(armMap, anisotropy, false, repeat),
  };
}

async function loadModel(loader: GLTFLoader, path: string): Promise<THREE.Object3D> {
  const gltf = await loader.loadAsync(assetUrl(path));
  const root = gltf.scene;
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  return root;
}

export async function loadArtAssets(anisotropy: number): Promise<ArtAssets> {
  const textures = new THREE.TextureLoader();
  const gltf = new GLTFLoader();
  gltf.setMeshoptDecoder(MeshoptDecoder);
  const fbx = new FBXLoader();
  const rgbe = new RGBELoader();

  const [concrete, metal, ground, wood, fabric, asphalt, hdri, soldier, idleFbx, walkFbx, runFbx, crouchFbx, proneFbx, rifle, smg, pistol, crate, barrel, boulder, barrier, ammo, shrub] =
    await Promise.all([
      loadPbr(textures, "concrete_wall_007", anisotropy, 2.4),
      loadPbr(textures, "painted_metal_shutter", anisotropy, 1.6),
      loadPbr(textures, "forest_ground_04", anisotropy, 18),
      loadPbr(textures, "brown_planks_03", anisotropy, 1.8),
      loadPbr(textures, "hessian_380", anisotropy, 2.2),
      loadPbr(textures, "asphalt_02", anisotropy, 10),
      rgbe.loadAsync(assetUrl("hdris/ahornsteig_1k.hdr")),
      fbx.loadAsync(assetUrl("models/mixamo/Swat.fbx")),
      fbx.loadAsync(assetUrl("models/mixamo/Rifle_Idle.fbx")),
      fbx.loadAsync(assetUrl("models/mixamo/Rifle_Walk.fbx")),
      fbx.loadAsync(assetUrl("models/mixamo/Rifle_Run.fbx")),
      fbx.loadAsync(assetUrl("models/mixamo/Rifle_Crouch.fbx")),
      fbx.loadAsync(assetUrl("models/mixamo/Prone_Idle.fbx")),
      loadModel(gltf, "models/m4a1_carbine.glb"),
      loadModel(gltf, "models/submachine_gun_1.glb"),
      loadModel(gltf, "models/pistol_1.glb"),
      loadModel(gltf, "models/wooden_military_crate/wooden_military_crate_1k.gltf"),
      loadModel(gltf, "models/Barrel_01/Barrel_01_1k.gltf"),
      loadModel(gltf, "models/boulder_01/boulder_01_1k.gltf"),
      loadModel(gltf, "models/concrete_road_barrier/concrete_road_barrier_1k.gltf"),
      loadModel(gltf, "models/ammo_box/ammo_box_1k.gltf"),
      loadModel(gltf, "models/shrub_01/shrub_01_1k.gltf"),
    ]);

  hdri.mapping = THREE.EquirectangularReflectionMapping;
  const clip = (group: THREE.Group, name: string): THREE.AnimationClip => {
    const found = group.animations[0];
    if (!found) throw new Error(`Missing Mixamo clip ${name}`);
    found.name = name;
    return found;
  };
  return {
    concrete, metal, ground, wood, fabric, asphalt, hdri, soldier,
    swatClips: {
      idle: clip(idleFbx, "Rifle_Idle"),
      walk: clip(walkFbx, "Rifle_Walk"),
      run: clip(runFbx, "Rifle_Run"),
      crouch: clip(crouchFbx, "Rifle_Crouch"),
      prone: clip(proneFbx, "Prone_Idle"),
    },
    rifle, smg, pistol, crate, barrel, boulder, barrier, ammo, shrub,
  };
}

export function pbrFromMaps(maps: PbrMaps, color = 0xffffff, metalness = 0, roughness = 1): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: maps.map,
    normalMap: maps.normalMap,
    roughnessMap: maps.armMap,
    metalnessMap: maps.armMap,
    aoMap: maps.armMap,
    color,
    metalness,
    roughness,
  });
}

export function cloneProp(source: THREE.Object3D, scale: number): THREE.Object3D {
  const clone = source.clone(true);
  clone.scale.setScalar(scale);
  clone.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  return clone;
}

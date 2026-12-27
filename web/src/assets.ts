import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone as cloneSkeleton } from "three/addons/utils/SkeletonUtils.js";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import type { SwatClips } from "./soldier";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

export interface PbrMaps {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
}

export interface ArtAssets {
  road: PbrMaps;
  concrete: PbrMaps;
  metal: PbrMaps;
  hdri: THREE.DataTexture;
  soldier: THREE.Group;
  swatClips: SwatClips;
  rifle: THREE.Object3D;
  smg: THREE.Object3D;
  pistol: THREE.Object3D;
  building: THREE.Object3D;
  hesco: THREE.Object3D;
  sandbags: THREE.Object3D;
  pine: THREE.Object3D;
  hostileSoldier: THREE.Object3D;
  crate: THREE.Object3D;
  barrel: THREE.Object3D;
  tyre: THREE.Object3D;
  cement: THREE.Object3D;
  shutter: THREE.Object3D;
  shrub: THREE.Object3D;
  fern: THREE.Object3D;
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

async function loadPbr(loader: THREE.TextureLoader, folder: string, id: string, anisotropy: number, repeat: number): Promise<PbrMaps> {
  const [map, normalMap, roughnessMap] = await Promise.all([
    loader.loadAsync(assetUrl(`${folder}/${id}/${id}_diff_1k.jpg`)),
    loader.loadAsync(assetUrl(`${folder}/${id}/${id}_nor_gl_1k.jpg`)),
    loader.loadAsync(assetUrl(`${folder}/${id}/${id}_rough_1k.jpg`)),
  ]);
  return {
    map: prep(map, anisotropy, true, repeat),
    normalMap: prep(normalMap, anisotropy, false, repeat),
    roughnessMap: prep(roughnessMap, anisotropy, false, repeat),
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

  const [
    road, concrete, metal, hdri, soldier, idleFbx, walkFbx, runFbx, crouchFbx, proneFbx,
    rifle, smg, pistol, building, hesco, sandbags, pine, hostileSoldier,
    crate, barrel, tyre, cement, shutter, shrub, fern,
  ] = await Promise.all([
    loadPbr(textures, "slice/polyhaven/textures", "road_damaged", anisotropy, 16),
    loadPbr(textures, "slice/polyhaven/textures", "cracked_concrete_wall", anisotropy, 16),
    loadPbr(textures, "slice/polyhaven/textures", "rusty_metal_04", anisotropy, 2.2),
    rgbe.loadAsync(assetUrl("slice/polyhaven/hdris/abandoned_waterworks/abandoned_waterworks_1k.hdr")),
    fbx.loadAsync(assetUrl("models/mixamo/Swat.fbx")),
    fbx.loadAsync(assetUrl("models/mixamo/Rifle_Idle.fbx")),
    fbx.loadAsync(assetUrl("models/mixamo/Rifle_Walk.fbx")),
    fbx.loadAsync(assetUrl("models/mixamo/Rifle_Run.fbx")),
    fbx.loadAsync(assetUrl("models/mixamo/Rifle_Crouch.fbx")),
    fbx.loadAsync(assetUrl("models/mixamo/Prone_Idle.fbx")),
    loadModel(gltf, "models/m4a1_carbine.glb"),
    loadModel(gltf, "models/submachine_gun_1.glb"),
    loadModel(gltf, "models/pistol_1.glb"),
    loadModel(gltf, "slice/military_style_building_with_animations.glb"),
    loadModel(gltf, "slice/hesco_barrier_pbr.glb"),
    loadModel(gltf, "slice/sandbags_pro.glb"),
    loadModel(gltf, "slice/pine_tree.glb"),
    loadModel(gltf, "slice/soldier.glb"),
    loadModel(gltf, "slice/polyhaven/models/old_military_crate/old_military_crate_1k.gltf"),
    loadModel(gltf, "slice/polyhaven/models/barrel_03/barrel_03_1k.gltf"),
    loadModel(gltf, "slice/polyhaven/models/old_tyre/old_tyre_1k.gltf"),
    loadModel(gltf, "slice/polyhaven/models/cement_bag/cement_bag_1k.gltf"),
    loadModel(gltf, "slice/polyhaven/models/rollershutter_door/rollershutter_door_1k.gltf"),
    loadModel(gltf, "slice/polyhaven/models/shrub_03/shrub_03_1k.gltf"),
    loadModel(gltf, "slice/polyhaven/models/fern_02/fern_02_1k.gltf"),
  ]);

  hdri.mapping = THREE.EquirectangularReflectionMapping;
  const clip = (group: THREE.Group, name: string): THREE.AnimationClip => {
    const found = group.animations[0];
    if (!found) throw new Error(`Missing Mixamo clip ${name}`);
    found.name = name;
    return found;
  };
  return {
    road, concrete, metal, hdri, soldier,
    swatClips: {
      idle: clip(idleFbx, "Rifle_Idle"),
      walk: clip(walkFbx, "Rifle_Walk"),
      run: clip(runFbx, "Rifle_Run"),
      crouch: clip(crouchFbx, "Rifle_Crouch"),
      prone: clip(proneFbx, "Prone_Idle"),
    },
    rifle, smg, pistol, building, hesco, sandbags, pine, hostileSoldier,
    crate, barrel, tyre, cement, shutter, shrub, fern,
  };
}

export function pbrFromMaps(maps: PbrMaps, color = 0xffffff, metalness = 0, roughness = 1): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: maps.map,
    normalMap: maps.normalMap,
    roughnessMap: maps.roughnessMap,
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

export function cloneSkinned(source: THREE.Object3D): THREE.Object3D {
  const clone = cloneSkeleton(source);
  clone.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      obj.frustumCulled = false;
    }
  });
  return clone;
}

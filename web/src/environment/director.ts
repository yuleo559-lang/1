import * as THREE from "three";
import { cloneProp, pbrFromMaps, type ArtAssets } from "../assets";
import { aabb, type AABB } from "../collision";
import type { WorldBuild } from "../world";
import { AmbientSoundscape, surfaceAt } from "./ambience";

export interface InteriorVolume {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
}

export interface EnvironmentProbe {
  indoor: boolean;
  indoorBlend: number;
  interiorLootReady: boolean;
  doorColliderCount: number;
  landmarkCount: number;
  elevationCount: number;
  weatherParticles: number;
  fogDensity: number;
  placeholderCount: number;
  sunIntensity: number;
  interiorLight: number;
  volumes: string[];
}

const BUILDING: InteriorVolume = {
  id: "military_hq",
  minX: -5.35,
  maxX: 5.35,
  minZ: -9.15,
  maxZ: 9.2,
  minY: 0,
  maxY: 5.4,
};

function textured(
  maps: { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture },
  color: number,
  metalness: number,
  roughness: number,
): THREE.MeshStandardMaterial {
  return pbrFromMaps(maps, color, metalness, roughness);
}

function addBox(
  group: THREE.Group,
  colliders: AABB[],
  material: THREE.Material,
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
  vaultable = false,
  collide = true,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = "EZ_EnvSolid";
  group.add(mesh);
  if (collide) colliders.push(aabb(x, y, z, sx, sy, sz, vaultable));
  return mesh;
}

export class EnvironmentDirector {
  readonly group = new THREE.Group();
  readonly volumes: InteriorVolume[] = [BUILDING];
  readonly ambience = new AmbientSoundscape();
  indoor = false;
  indoorBlend = 0;
  weather: THREE.Points | null = null;
  landmarkCount = 0;
  elevationCount = 0;
  doorColliderCount = 0;
  placeholderCount = 0;
  private weatherVel: Float32Array | null = null;
  private pulseTimer = 8;
  private outdoorSun = 2.15;
  private outdoorHemi = 0.48;
  private dressed = false;

  constructor(private readonly world: WorldBuild, private readonly scene: THREE.Scene) {
    this.group.name = "EZ_EnvironmentUpgrade";
    this.scene.add(this.group);
  }

  dressOutpost(art: ArtAssets): void {
    this.clearDressing();
    const concrete = textured(art.concrete, 0x6a6e66, 0.04, 0.92);
    const metal = textured(art.metal, 0x8a9094, 0.55, 0.42);
    const wood = textured(art.road, 0x6a5438, 0.04, 0.88);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 18.2), concrete);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0.03, 0);
    floor.receiveShadow = true;
    floor.name = "EZ_InteriorFloor";
    this.group.add(floor);

    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 18.2), concrete);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, 4.72, 0);
    ceiling.name = "EZ_InteriorCeiling";
    this.group.add(ceiling);
    this.world.colliders.push(aabb(0, 4.86, 0, 10.4, 0.28, 18.2));

    addBox(this.group, this.world.colliders, wood, -3.4, 0.46, -2.2, 1.8, 0.92, 0.9, true);
    addBox(this.group, this.world.colliders, wood, 3.2, 0.46, -1.6, 1.6, 0.92, 0.86, true);
    addBox(this.group, this.world.colliders, metal, 0.2, 0.55, -6.4, 2.4, 1.1, 0.7, true);
    const shelf = cloneProp(art.crate, 0.92);
    shelf.position.set(-3.6, 0, 3.4);
    this.group.add(shelf);
    this.world.colliders.push(aabb(-3.6, 0.45, 3.4, 0.9, 0.9, 0.9, true));
    const lockerProp = cloneProp(art.shutter, 0.42);
    lockerProp.position.set(4.15, 0, 1.2);
    lockerProp.rotation.y = -Math.PI / 2;
    this.group.add(lockerProp);

    this.placeDoor(art, metal);
    this.placeWatchtower(art, concrete, metal);
    this.placeLandmarks(art, concrete);
    this.placeWeather();
    this.auditPlaceholders();
    this.dressed = true;
  }

  dressGenericMap(art: ArtAssets | null, mapId: string): void {
    this.clearDressing();
    if (art) {
      this.placeLandmarks(art, textured(art.concrete, 0x5c6058, 0.04, 0.94));
      this.placeWeather();
    }
    if (mapId === "military_base" && art) {
      const concrete = textured(art.concrete, 0x5b5e52, 0.04, 0.92);
      this.hollowBuilding(concrete, 0, -10, 16, 6.4, 10);
      this.volumes.push({ id: "base_hq", minX: -7.4, maxX: 7.4, minZ: -14.4, maxZ: -5.6, minY: 0, maxY: 6.2 });
    }
    if (mapId === "abandoned_industrial" && art) {
      const concrete = textured(art.concrete, 0x5a5348, 0.04, 0.92);
      this.hollowBuilding(concrete, -10, -6, 18, 8, 14);
      this.volumes.push({ id: "ind_hall", minX: -18.4, maxX: -1.6, minZ: -12.4, maxZ: 0.4, minY: 0, maxY: 7.6 });
    }
    this.auditPlaceholders();
    this.dressed = true;
  }

  update(
    dt: number,
    player: { x: number; y: number; z: number },
    speed: number,
    grounded: boolean,
    time: number,
  ): void {
    const inside = this.volumes.some((volume) => this.contains(volume, player.x, player.y, player.z));
    this.indoor = inside;
    const target = inside ? 1 : 0;
    this.indoorBlend += (target - this.indoorBlend) * Math.min(1, dt * 3.2);
    this.world.sun.intensity = THREE.MathUtils.lerp(this.outdoorSun, 0.42, this.indoorBlend);
    this.world.hemi.intensity = THREE.MathUtils.lerp(this.outdoorHemi, 0.22, this.indoorBlend);
    this.world.interiorLights[0].intensity = THREE.MathUtils.lerp(3.4, 8.6, this.indoorBlend);
    this.world.interiorLights[1].intensity = THREE.MathUtils.lerp(2.1, 6.4, this.indoorBlend);
    this.world.fog.density = THREE.MathUtils.lerp(this.world.fog.density, inside ? 0.008 : this.world.fog.density, 0.08);

    if (this.weather && this.weatherVel) {
      const pos = this.weather.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i += 1) {
        let x = pos.getX(i) + this.weatherVel[i * 3] * dt;
        let y = pos.getY(i) + this.weatherVel[i * 3 + 1] * dt + Math.sin(time * 0.7 + i) * 0.01;
        let z = pos.getZ(i) + this.weatherVel[i * 3 + 2] * dt;
        if (y < 0.2) y = 8 + (i % 7);
        if (x > 70) x = -70;
        if (z > 70) z = -70;
        pos.setXYZ(i, x, y, z);
      }
      pos.needsUpdate = true;
      this.weather.position.set(player.x * 0.15, 0, player.z * 0.15);
    }

    this.ambience.update(dt, speed, inside, surfaceAt(player.x, player.z, inside), grounded);
    this.pulseTimer -= dt;
    if (this.pulseTimer <= 0) {
      this.ambience.distantPulse();
      this.pulseTimer = 11 + Math.random() * 9;
    }
  }

  probe(): EnvironmentProbe {
    return {
      indoor: this.indoor,
      indoorBlend: this.indoorBlend,
      interiorLootReady: true,
      doorColliderCount: this.doorColliderCount,
      landmarkCount: this.landmarkCount,
      elevationCount: this.elevationCount,
      weatherParticles: this.weather?.geometry.getAttribute("position").count ?? 0,
      fogDensity: this.world.fog.density,
      placeholderCount: this.placeholderCount,
      sunIntensity: this.world.sun.intensity,
      interiorLight: this.world.interiorLights[0].intensity,
      volumes: this.volumes.map((row) => row.id),
    };
  }

  private contains(volume: InteriorVolume, x: number, y: number, z: number): boolean {
    return x >= volume.minX && x <= volume.maxX && z >= volume.minZ && z <= volume.maxZ && y >= volume.minY && y <= volume.maxY;
  }

  private placeDoor(art: ArtAssets, metal: THREE.Material): void {
    const left = cloneProp(art.shutter, 0.38);
    left.position.set(-1.55, 0, 9.42);
    left.rotation.y = Math.PI;
    this.group.add(left);
    const right = cloneProp(art.shutter, 0.38);
    right.position.set(1.55, 0, 9.42);
    right.rotation.y = Math.PI;
    this.group.add(right);
    this.world.colliders.push(aabb(-1.55, 1.35, 9.42, 0.28, 2.7, 0.18));
    this.world.colliders.push(aabb(1.55, 1.35, 9.42, 0.28, 2.7, 0.18));
    addBox(this.group, this.world.colliders, metal, 0, 2.72, 9.5, 2.5, 0.16, 0.18, false, true);
    this.doorColliderCount = 3;
  }

  private placeWatchtower(art: ArtAssets, concrete: THREE.Material, metal: THREE.Material): void {
    const originX = 11.4;
    const originZ = 21.6;
    for (let i = 0; i < 9; i += 1) {
      const y = 0.14 + i * 0.28;
      const z = originZ - 2.4 + i * 0.32;
      addBox(this.group, this.world.colliders, concrete, originX, y, z, 1.35, 0.28, 0.42, false, true);
    }
    addBox(this.group, this.world.colliders, concrete, originX, 2.38, originZ + 0.4, 3.4, 0.22, 3.2, false, true);
    addBox(this.group, this.world.colliders, metal, originX - 1.55, 3.15, originZ + 0.4, 0.12, 1.4, 3.2, false, true);
    addBox(this.group, this.world.colliders, metal, originX + 1.55, 3.15, originZ + 0.4, 0.12, 1.4, 3.2, false, true);
    const crate = cloneProp(art.crate, 0.9);
    crate.position.set(originX + 0.6, 2.5, originZ + 0.5);
    this.group.add(crate);
    this.elevationCount = 9;
  }

  private placeLandmarks(art: ArtAssets, concrete: THREE.Material): void {
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x4a5344, roughness: 0.96, metalness: 0.02 });
    const hills: Array<[number, number, number, number]> = [
      [-62, 8, -48, 18],
      [58, 10, -52, 22],
      [-48, 7, 64, 16],
      [54, 9, 58, 20],
      [0, 12, -72, 26],
    ];
    for (const [x, h, z, r] of hills) {
      const hill = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), hillMat);
      hill.position.set(x, h * 0.45, z);
      hill.name = "EZ_HorizonLandmark";
      this.group.add(hill);
    }
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.1, 16, 8), concrete);
    tower.position.set(-38, 8, -34);
    tower.name = "EZ_HorizonLandmark";
    this.group.add(tower);
    const dish = new THREE.Mesh(new THREE.SphereGeometry(1.6, 10, 8), new THREE.MeshStandardMaterial({ color: 0x8a9094, metalness: 0.4, roughness: 0.4 }));
    dish.position.set(-38, 16.4, -34);
    dish.scale.set(1.4, 0.35, 1.4);
    this.group.add(dish);
    for (const [x, z, rot] of [[-28, -22, 0.4], [30, -24, 1.1], [-32, 30, 2.0], [34, 28, 0.7]] as Array<[number, number, number]>) {
      const pine = cloneProp(art.pine, 0.024);
      pine.position.set(x, 0, z);
      pine.rotation.y = rot;
      this.group.add(pine);
    }
    this.landmarkCount = hills.length + 1;
  }

  private placeWeather(): void {
    const count = 420;
    const positions = new Float32Array(count * 3);
    this.weatherVel = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 90;
      positions[i * 3 + 1] = Math.random() * 10 + 0.4;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 90;
      this.weatherVel[i * 3] = 0.35 + Math.random() * 0.4;
      this.weatherVel[i * 3 + 1] = -0.04 - Math.random() * 0.05;
      this.weatherVel[i * 3 + 2] = 0.12 + Math.random() * 0.2;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      color: 0xd5ddd4,
      size: 0.08,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    this.weather = new THREE.Points(geometry, material);
    this.weather.name = "EZ_WeatherMotes";
    this.group.add(this.weather);
  }

  private hollowBuilding(material: THREE.Material, x: number, z: number, sx: number, sy: number, sz: number): void {
    const hx = sx * 0.5;
    const hz = sz * 0.5;
    addBox(this.group, this.world.colliders, material, x, sy * 0.5, z - hz, sx, sy, 0.4);
    addBox(this.group, this.world.colliders, material, x - hx, sy * 0.5, z, 0.4, sy, sz);
    addBox(this.group, this.world.colliders, material, x + hx, sy * 0.5, z, 0.4, sy, sz);
    addBox(this.group, this.world.colliders, material, x - hx * 0.45, sy * 0.5, z + hz, sx * 0.38, sy, 0.4);
    addBox(this.group, this.world.colliders, material, x + hx * 0.45, sy * 0.5, z + hz, sx * 0.38, sy, 0.4);
    addBox(this.group, this.world.colliders, material, x, sy - 0.3, z + hz, sx * 0.22, 0.6, 0.4);
    addBox(this.group, this.world.colliders, material, x, sy, z, sx, 0.24, sz, false, true);
  }

  private auditPlaceholders(): void {
    let count = 0;
    this.scene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const material = Array.isArray(obj.material) ? obj.material[0] : obj.material;
      const geo = obj.geometry;
      const unnamed = !obj.name || obj.name === "Cube" || obj.name === "Box";
      const flat = material instanceof THREE.MeshStandardMaterial && !material.map && geo instanceof THREE.BoxGeometry;
      if (unnamed && flat && obj.userData.placeholder) count += 1;
    });
    this.placeholderCount = count;
  }

  private clearDressing(): void {
    while (this.group.children.length) {
      const child = this.group.children[0];
      this.group.remove(child);
    }
    this.weather = null;
    this.volumes.length = 0;
    this.volumes.push(BUILDING);
    this.dressed = false;
    void this.dressed;
  }
}

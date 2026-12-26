import * as THREE from "three";
import { pbr, type TextureSet } from "./textures";

export type Stance = "stand" | "crouch" | "prone";

export interface SoldierPose {
  speed: number;
  stance: Stance;
  lean: number;
  grounded: boolean;
  vaulting: boolean;
  sliding: boolean;
  time: number;
}

interface Limb {
  root: THREE.Group;
  mesh: THREE.Mesh;
}

function limb(
  mat: THREE.Material,
  w: number,
  h: number,
  d: number,
): Limb {
  const root = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.position.y = -h * 0.5;
  root.add(mesh);
  return { root, mesh };
}

export class SoldierAvatar {
  readonly group = new THREE.Group();
  private readonly pelvis = new THREE.Group();
  private readonly torso = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly lArm: Limb;
  private readonly rArm: Limb;
  private readonly lFore: Limb;
  private readonly rFore: Limb;
  private readonly lThigh: Limb;
  private readonly rThigh: Limb;
  private readonly lShin: Limb;
  private readonly rShin: Limb;
  private walkPhase = 0;

  constructor(textures: TextureSet) {
    const camo = pbr(textures.camo, 0xffffff, 0.82, 0.04);
    const gear = pbr(textures.metal, 0x4d5644, 0.55, 0.35);
    const skin = new THREE.MeshStandardMaterial({ color: 0xc2a07a, roughness: 0.7, metalness: 0 });
    const boot = new THREE.MeshStandardMaterial({ color: 0x1c1a16, roughness: 0.8, metalness: 0.05 });
    const helmet = pbr(textures.camo, 0x8a9078, 0.6, 0.12);

    this.group.add(this.pelvis);
    this.pelvis.position.y = 0.95;
    this.pelvis.add(this.torso);
    this.torso.position.y = 0.18;

    const hips = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.2, 0.24), camo);
    hips.castShadow = true;
    this.pelvis.add(hips);

    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.26), camo);
    chest.position.y = 0.28;
    chest.castShadow = true;
    this.torso.add(chest);

    const vest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.38, 0.3), gear);
    vest.position.y = 0.26;
    vest.castShadow = true;
    this.torso.add(vest);

    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.16), gear);
    pack.position.set(0, 0.28, -0.22);
    pack.castShadow = true;
    this.torso.add(pack);

    this.head.position.y = 0.62;
    this.torso.add(this.head);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 12), skin);
    skull.castShadow = true;
    this.head.add(skull);
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), helmet);
    helm.position.y = 0.03;
    helm.castShadow = true;
    this.head.add(helm);

    this.lArm = limb(camo, 0.12, 0.3, 0.12);
    this.rArm = limb(camo, 0.12, 0.3, 0.12);
    this.lFore = limb(camo, 0.1, 0.28, 0.1);
    this.rFore = limb(camo, 0.1, 0.28, 0.1);
    this.lArm.root.position.set(-0.28, 0.48, 0);
    this.rArm.root.position.set(0.28, 0.48, 0);
    this.lFore.root.position.y = -0.3;
    this.rFore.root.position.y = -0.3;
    this.lArm.root.add(this.lFore.root);
    this.rArm.root.add(this.rFore.root);
    this.torso.add(this.lArm.root, this.rArm.root);

    this.lThigh = limb(camo, 0.15, 0.4, 0.16);
    this.rThigh = limb(camo, 0.15, 0.4, 0.16);
    this.lShin = limb(boot, 0.13, 0.4, 0.14);
    this.rShin = limb(boot, 0.13, 0.4, 0.14);
    this.lThigh.root.position.set(-0.12, -0.08, 0);
    this.rThigh.root.position.set(0.12, -0.08, 0);
    this.lShin.root.position.y = -0.4;
    this.rShin.root.position.y = -0.4;
    this.lThigh.root.add(this.lShin.root);
    this.rThigh.root.add(this.rShin.root);
    this.pelvis.add(this.lThigh.root, this.rThigh.root);

    const rifle = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.62), gear);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.38, 8), gear);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.z = 0.46;
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.08), gear);
    mag.position.set(0, -0.12, 0.04);
    rifle.add(body, barrel, mag);
    rifle.position.set(0.18, 0.18, 0.28);
    rifle.rotation.y = 0.15;
    this.torso.add(rifle);
  }

  setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  update(pose: SoldierPose, dt: number): void {
    const moving = pose.speed > 0.15 && pose.grounded && !pose.vaulting;
    this.walkPhase += dt * (pose.speed > 5.2 ? 11 : 7.2) * (moving ? 1 : 0);
    const swing = moving ? Math.sin(this.walkPhase) : 0;
    const swing2 = moving ? Math.sin(this.walkPhase + Math.PI) : 0;

    let pelvisY = 0.95;
    let torsoPitch = 0.04;
    let bodyPitch = 0;
    if (pose.stance === "crouch") {
      pelvisY = 0.62;
      torsoPitch = 0.18;
    } else if (pose.stance === "prone") {
      pelvisY = 0.28;
      bodyPitch = 1.22;
      torsoPitch = 0.1;
    }
    if (pose.sliding) {
      pelvisY = 0.42;
      bodyPitch = 0.55;
    }
    if (pose.vaulting) {
      pelvisY = 1.15;
      torsoPitch = 0.4;
    }
    if (!pose.grounded) {
      pelvisY += 0.04;
    }

    this.pelvis.position.y = pelvisY;
    this.group.rotation.x = bodyPitch;
    this.torso.rotation.x = torsoPitch;
    this.torso.rotation.z = pose.lean * 0.28;
    this.head.rotation.z = pose.lean * 0.12;

    const crouchBend = pose.stance === "crouch" ? 0.7 : pose.stance === "prone" ? 0.2 : 0.08;
    this.lThigh.root.rotation.x = swing * 0.7 + crouchBend;
    this.rThigh.root.rotation.x = swing2 * 0.7 + crouchBend;
    this.lShin.root.rotation.x = Math.max(0, -swing) * 0.8 + crouchBend * 0.6;
    this.rShin.root.rotation.x = Math.max(0, -swing2) * 0.8 + crouchBend * 0.6;

    this.lArm.root.rotation.x = swing2 * 0.45 - 0.35;
    this.rArm.root.rotation.x = swing * 0.45 - 0.55;
    this.lFore.root.rotation.x = 0.35;
    this.rFore.root.rotation.x = 0.55;
    this.rArm.root.rotation.z = -0.25;
  }
}

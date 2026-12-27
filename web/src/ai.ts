import * as THREE from "three";
import { SoldierAvatar, type SwatClips } from "./soldier";
import { cloneSkinned } from "./assets";

export interface HostileSoldier {
  avatar: SoldierAvatar;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnAt: number;
  fireCooldown: number;
  home: THREE.Vector3;
  cover: THREE.Vector3;
  peek: THREE.Vector3;
  patrolT: number;
  healthBar: THREE.Sprite;
}

export class CombatAiDirector {
  readonly enemies: HostileSoldier[] = [];
  private readonly tracers: Array<{ mesh: THREE.Mesh; life: number; vel: THREE.Vector3 }> = [];
  private readonly flash: THREE.PointLight;
  playerHp = 100;
  playerArmor = 50;
  lastHitEnemy: HostileSoldier | null = null;
  lastHeadshot = false;
  lastKill = false;

  constructor(private readonly scene: THREE.Scene) {
    this.flash = new THREE.PointLight(0xffc27a, 0, 6, 2);
    this.scene.add(this.flash);
  }

  async spawn(
    swat: THREE.Group,
    clips: SwatClips,
    rifle: THREE.Object3D,
    spots: Array<{ home: THREE.Vector3; cover: THREE.Vector3; peek: THREE.Vector3 }>,
  ): Promise<void> {
    for (const spot of spots) {
      const avatar = new SoldierAvatar();
      await avatar.load(cloneSkinned(swat) as THREE.Group, cloneClips(clips), rifle, true);
      avatar.group.position.copy(spot.home);
      this.scene.add(avatar.group);
      const healthBar = makeHealthBar();
      avatar.group.add(healthBar);
      this.enemies.push({
        avatar,
        hp: 100,
        maxHp: 100,
        alive: true,
        respawnAt: 0,
        fireCooldown: 0.6 + Math.random(),
        home: spot.home.clone(),
        cover: spot.cover.clone(),
        peek: spot.peek.clone(),
        patrolT: Math.random() * 4,
        healthBar,
      });
    }
  }

  update(dt: number, playerPos: THREE.Vector3, playerAlive: boolean, now: number): { playerDamage: number; firedFrom: THREE.Vector3 | null } {
    let playerDamage = 0;
    let firedFrom: THREE.Vector3 | null = null;
    for (const enemy of this.enemies) {
      if (!enemy.alive) {
        if (now >= enemy.respawnAt) this.respawn(enemy);
        continue;
      }
      const pos = enemy.avatar.group.position;
      const toPlayer = playerPos.clone().sub(pos);
      const dist = toPlayer.length();
      const sees = playerAlive && dist < 36;
      enemy.patrolT += dt;
      let target = enemy.cover;
      let speed = 1.4;
      if (sees && dist < 28) {
        target = enemy.peek;
        speed = 0.4;
        enemy.avatar.group.rotation.y = Math.atan2(toPlayer.x, toPlayer.z);
        enemy.fireCooldown -= dt;
        if (enemy.fireCooldown <= 0 && dist < 32) {
          enemy.fireCooldown = 0.22 + Math.random() * 0.18;
          this.fireTracer(pos.clone().add(new THREE.Vector3(0, 1.35, 0)), playerPos.clone().add(new THREE.Vector3(0, 1.3, 0)));
          firedFrom = pos.clone();
          if (dist < 26 && Math.random() < 0.42) playerDamage += 7;
        }
      } else {
        const wobble = Math.sin(enemy.patrolT * 0.6) * 1.4;
        target = enemy.home.clone().add(new THREE.Vector3(wobble, 0, Math.cos(enemy.patrolT * 0.5)));
      }
      const delta = target.clone().sub(pos);
      delta.y = 0;
      if (delta.length() > 0.08) {
        delta.normalize();
        pos.addScaledVector(delta, speed * dt);
        if (!sees) enemy.avatar.group.rotation.y = Math.atan2(delta.x, delta.z);
      }
      enemy.avatar.update(
        {
          speed: sees ? 0.1 : speed,
          stance: sees ? "crouch" : "stand",
          lean: 0,
          grounded: true,
          vaulting: false,
          sliding: false,
          sprinting: false,
          time: now,
          pitch: 0,
          ads: sees,
        },
        dt,
      );
      enemy.healthBar.position.set(0, 2.15, 0);
      enemy.healthBar.visible = enemy.hp < enemy.maxHp;
    }

    this.flash.intensity = THREE.MathUtils.damp(this.flash.intensity, 0, 18, dt);
    for (let i = this.tracers.length - 1; i >= 0; i -= 1) {
      const tracer = this.tracers[i];
      tracer.life -= dt;
      tracer.mesh.position.addScaledVector(tracer.vel, dt);
      if (tracer.life <= 0) {
        this.scene.remove(tracer.mesh);
        this.tracers.splice(i, 1);
      }
    }
    return { playerDamage, firedFrom };
  }

  raycast(raycaster: THREE.Raycaster): { enemy: HostileSoldier; headshot: boolean; point: THREE.Vector3 } | null {
    let best: { enemy: HostileSoldier; headshot: boolean; point: THREE.Vector3; dist: number } | null = null;
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      const hits = raycaster.intersectObject(enemy.avatar.group, true);
      if (!hits.length) continue;
      const hit = hits[0];
      const headY = enemy.avatar.group.position.y + 1.52;
      const headshot = hit.point.y >= headY;
      if (!best || hit.distance < best.dist) {
        best = { enemy, headshot, point: hit.point.clone(), dist: hit.distance };
      }
    }
    return best;
  }

  applyHit(enemy: HostileSoldier, damage: number, headshot: boolean): { killed: boolean; damage: number } {
    const applied = headshot ? damage * 1.85 : damage;
    enemy.hp = Math.max(0, enemy.hp - applied);
    this.lastHitEnemy = enemy;
    this.lastHeadshot = headshot;
    this.lastKill = enemy.hp <= 0;
    this.paintHealth(enemy);
    if (enemy.hp <= 0) {
      enemy.alive = false;
      enemy.respawnAt = performance.now() / 1000 + 8;
      enemy.avatar.playDeath();
      enemy.healthBar.visible = false;
    }
    return { killed: enemy.hp <= 0, damage: applied };
  }

  respawnAll(): void {
    for (const enemy of this.enemies) this.respawn(enemy);
  }

  spawnPlayerTracer(origin: THREE.Vector3, direction: THREE.Vector3): void {
    this.fireTracer(origin, origin.clone().addScaledVector(direction, 42), 0xffe08a);
  }

  private respawn(enemy: HostileSoldier): void {
    enemy.hp = enemy.maxHp;
    enemy.alive = true;
    enemy.avatar.resetPose();
    enemy.avatar.group.position.copy(enemy.home);
    enemy.healthBar.visible = false;
    this.paintHealth(enemy);
  }

  private fireTracer(from: THREE.Vector3, to: THREE.Vector3, color = 0xff5533): void {
    const dir = to.clone().sub(from);
    const len = Math.max(0.4, dir.length());
    dir.normalize();
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, Math.min(len, 8), 5),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }),
    );
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    mesh.position.copy(from).addScaledVector(dir, Math.min(len, 8) * 0.5);
    this.scene.add(mesh);
    this.tracers.push({ mesh, life: 0.08, vel: dir.multiplyScalar(90) });
    this.flash.position.copy(from);
    this.flash.intensity = 8;
  }

  private paintHealth(enemy: HostileSoldier): void {
    const canvas = (enemy.healthBar.material as THREE.SpriteMaterial).map?.image as HTMLCanvasElement | undefined;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "rgba(8,10,8,0.7)";
    ctx.fillRect(0, 10, 128, 12);
    ctx.fillStyle = enemy.hp > 40 ? "#d7b15a" : "#c45a3a";
    ctx.fillRect(2, 12, 124 * (enemy.hp / enemy.maxHp), 8);
    (enemy.healthBar.material as THREE.SpriteMaterial).map!.needsUpdate = true;
  }
}

function cloneClips(clips: SwatClips): SwatClips {
  return {
    idle: clips.idle.clone(),
    walk: clips.walk.clone(),
    run: clips.run.clone(),
    crouch: clips.crouch.clone(),
    prone: clips.prone.clone(),
  };
}

function makeHealthBar(): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 32;
  const texture = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false, transparent: true }));
  sprite.scale.set(1.1, 0.28, 1);
  sprite.visible = false;
  return sprite;
}

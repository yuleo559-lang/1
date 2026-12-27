import * as THREE from "three";
import { cloneSkinned } from "../assets";
import type { AABB } from "../collision";
import { SoldierAvatar, type SwatClips } from "../soldier";
import { buildCoverPoints, flankPoint, pickCover } from "./cover";
import { rollLootTable } from "./loot";
import { canSeeTarget, heardNoise } from "./perception";
import { loadAiRoster, tickHzForDistance } from "./roster";
import type {
  AiRosterData,
  AiTickResult,
  CoverPoint,
  HostileSoldier,
  SearchableCorpse,
} from "./types";

const DEPLOY_SPOTS: Array<{ x: number; z: number; yaw: number }> = [
  { x: -1.85, z: 12.7, yaw: 0.15 },
  { x: 3.55, z: 12.55, yaw: -0.12 },
  { x: -7.4, z: 10.8, yaw: 0.8 },
  { x: 7.6, z: 10.4, yaw: -0.85 },
  { x: -9.4, z: 16.2, yaw: 1.4 },
  { x: 9.6, z: 15.6, yaw: -1.35 },
  { x: -3.2, z: 18.4, yaw: 3.0 },
  { x: 4.1, z: 18.1, yaw: 3.05 },
  { x: -11.2, z: 8.4, yaw: 0.4 },
  { x: 11.4, z: 8.8, yaw: -0.4 },
  { x: -14.2, z: 4.2, yaw: 0.9 },
  { x: 14.6, z: 3.8, yaw: -0.9 },
];

export class CombatAiDirector {
  readonly enemies: HostileSoldier[] = [];
  readonly corpses: SearchableCorpse[] = [];
  roster: AiRosterData | null = null;
  lastHeard = false;
  lastDetected = false;
  lastPlayerDamage = 0;
  private readonly tracers: Array<{ mesh: THREE.Mesh; life: number; vel: THREE.Vector3 }> = [];
  private readonly flash: THREE.PointLight;
  private covers: CoverPoint[] = [];
  private colliders: AABB[] = [];
  private pendingNoises: Array<{ pos: THREE.Vector3; loudness: number }> = [];
  playerHp = 100;
  playerArmor = 50;
  lastHitEnemy: HostileSoldier | null = null;
  lastHeadshot = false;
  lastKill = false;
  tickScale = 1;

  constructor(private readonly scene: THREE.Scene) {
    this.flash = new THREE.PointLight(0xffc27a, 0, 6, 2);
    this.scene.add(this.flash);
    this.covers = buildCoverPoints();
  }

  setColliders(colliders: AABB[]): void {
    this.colliders = colliders;
  }

  async spawn(
    swat: THREE.Group,
    clips: SwatClips,
    rifle: THREE.Object3D,
    spots?: Array<{ home: THREE.Vector3; cover: THREE.Vector3; peek: THREE.Vector3 }>,
    overrideIds?: string[],
  ): Promise<void> {
    this.roster = await loadAiRoster();
    const difficulty = this.roster.mapDifficulty;
    const ids = overrideIds?.length ? overrideIds : this.roster.deployments[difficulty];
    const count = overrideIds?.length
      ? Math.min(overrideIds.length, DEPLOY_SPOTS.length)
      : Math.min(this.roster.activeDeployCount[difficulty], ids.length, DEPLOY_SPOTS.length);
    for (let i = 0; i < count; i += 1) {
      const def = this.roster.enemies.find((row) => row.id === ids[i]) ?? this.roster.enemies[i];
      const faction = this.roster.factions.find((row) => row.id === def.factionId) ?? this.roster.factions[0];
      const spot = DEPLOY_SPOTS[i] ?? DEPLOY_SPOTS[i % DEPLOY_SPOTS.length];
      const home = spots?.[i]?.home.clone() ?? new THREE.Vector3(spot.x, 0, spot.z);
      const cover = spots?.[i]?.cover.clone() ?? home.clone();
      const peek = spots?.[i]?.peek.clone() ?? home.clone().add(new THREE.Vector3(0.6, 0, 0.4));
      const avatar = new SoldierAvatar();
      await avatar.load(cloneSkinned(swat) as THREE.Group, cloneClips(clips), rifle, true);
      tintFaction(avatar.group, faction.tint);
      avatar.group.position.copy(home);
      avatar.group.rotation.y = spot.yaw;
      this.scene.add(avatar.group);
      const healthBar = makeHealthBar();
      avatar.group.add(healthBar);
      const waypoints = makePatrol(home, i);
      this.enemies.push({
        id: `${def.id}_${i}`,
        def,
        faction,
        avatar,
        hp: def.hp,
        maxHp: def.hp,
        armorHp: 12 + def.armorTier * 10,
        helmetHp: def.helmetTier * 8,
        alive: true,
        state: "PATROL",
        fireCooldown: 0.4 + Math.random() * 0.4,
        reactionLeft: 0,
        home,
        cover,
        peek,
        waypoints,
        waypointIndex: 0,
        patrolT: Math.random() * 4,
        lastKnown: null,
        searchTimer: 0,
        alertness: 0,
        tickAccum: 0,
        heardGunshot: false,
        healthBar,
        corpse: null,
        yaw: spot.yaw,
      });
    }
  }

  notifyGunshot(position: THREE.Vector3): void {
    this.pendingNoises.push({ pos: position.clone(), loudness: 1.15 });
  }

  notifySprint(position: THREE.Vector3): void {
    this.pendingNoises.push({ pos: position.clone(), loudness: 0.62 });
  }

  update(
    dt: number,
    playerPos: THREE.Vector3,
    playerAlive: boolean,
    now: number,
    playerCrouched = false,
  ): AiTickResult {
    let playerDamage = 0;
    let firedFrom: THREE.Vector3 | null = null;
    let detected = false;
    let heard = false;
    let inCover = false;
    const playerEye = playerPos.clone().add(new THREE.Vector3(0, playerCrouched ? 0.92 : 1.5, 0));
    const noises = this.pendingNoises;
    this.pendingNoises = [];

    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      const pos = enemy.avatar.group.position;
      const dist = pos.distanceTo(playerPos);
      const hz = Math.max(1, tickHzForDistance(this.roster?.distanceTickTiers ?? [], dist) * this.tickScale);
      enemy.tickAccum += dt;
      const step = 1 / hz;
      if (enemy.tickAccum < step && dist > 18) {
        this.animate(enemy, dt, now, 0.4);
        continue;
      }
      const tickDt = Math.min(0.12, enemy.tickAccum);
      enemy.tickAccum = 0;

      const eye = pos.clone().add(new THREE.Vector3(0, 1.55, 0));
      const vision = playerAlive
        ? canSeeTarget(eye, enemy.yaw, playerEye, enemy.def, this.colliders, playerCrouched)
        : { seen: false, dist, inFov: false };

      let heardThis = false;
      for (const noise of noises) {
        if (heardNoise(pos, noise.pos, enemy.def.hearingRadiusM, noise.loudness)) {
          heardThis = true;
          enemy.heardGunshot = noise.loudness > 0.9;
          enemy.lastKnown = noise.pos.clone();
          enemy.alertness = Math.min(1, enemy.alertness + (noise.loudness > 0.9 ? 0.7 : 0.35));
        }
      }

      if (vision.seen) {
        enemy.lastKnown = playerPos.clone();
        enemy.alertness = Math.min(1, enemy.alertness + tickDt * (1.4 - enemy.def.reactionSec));
        if (enemy.reactionLeft <= 0 && enemy.state === "PATROL") enemy.reactionLeft = enemy.def.reactionSec;
      } else {
        enemy.alertness = Math.max(0, enemy.alertness - tickDt * 0.12);
      }

      if (enemy.reactionLeft > 0) enemy.reactionLeft -= tickDt;

      this.advanceState(enemy, vision.seen, heardThis, playerAlive, tickDt);
      const shot = this.act(enemy, playerPos, playerEye, playerAlive, tickDt, now);
      if (shot.damage > 0) {
        playerDamage += shot.damage;
        firedFrom = shot.from;
      }
      if (vision.seen || enemy.state === "COMBAT_COVER" || enemy.state === "FLANK_PUSH" || enemy.state === "INJURED") {
        detected = true;
      }
      if (heardThis) heard = true;
      if (enemy.state === "COMBAT_COVER" || enemy.state === "INJURED") inCover = true;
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

    this.lastDetected = detected;
    this.lastHeard = heard;
    this.lastPlayerDamage = playerDamage;
    return { playerDamage, firedFrom, detected, heard, inCover, corpses: this.corpses.length };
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

  applyHit(enemy: HostileSoldier, damage: number, headshot: boolean, penetration = 38): { killed: boolean; damage: number } {
    let applied = headshot ? damage * 1.85 : damage;
    if (headshot && enemy.helmetHp > 0) {
      const blocked = Math.min(enemy.helmetHp, applied * Math.max(0.15, 0.55 - penetration * 0.006));
      enemy.helmetHp = Math.max(0, enemy.helmetHp - applied * 0.35);
      applied = Math.max(applied * 0.35, applied - blocked);
    } else if (!headshot && enemy.armorHp > 0) {
      const blocked = Math.min(enemy.armorHp, applied * Math.max(0.12, 0.62 - penetration * 0.007));
      enemy.armorHp = Math.max(0, enemy.armorHp - applied * 0.28);
      applied = Math.max(applied * 0.28, applied - blocked);
    }
    enemy.hp = Math.max(0, enemy.hp - applied);
    enemy.lastKnown = enemy.lastKnown ?? enemy.avatar.group.position.clone();
    enemy.alertness = 1;
    if (enemy.hp > 0 && enemy.hp < enemy.maxHp * 0.35) enemy.state = "INJURED";
    else if (enemy.hp > 0 && enemy.state === "PATROL") enemy.state = "SUSPICIOUS";
    this.lastHitEnemy = enemy;
    this.lastHeadshot = headshot;
    this.lastKill = enemy.hp <= 0;
    this.paintHealth(enemy);
    if (enemy.hp <= 0) this.kill(enemy);
    return { killed: enemy.hp <= 0, damage: applied };
  }

  searchCorpse(id: string): SearchableCorpse | null {
    const corpse = this.corpses.find((row) => row.id === id) ?? null;
    if (corpse) corpse.searched = true;
    return corpse;
  }

  nearestCorpse(position: THREE.Vector3, radius = 2.4): SearchableCorpse | null {
    let best: SearchableCorpse | null = null;
    let bestDist = radius;
    for (const corpse of this.corpses) {
      const dist = corpse.position.distanceTo(position);
      if (dist < bestDist) {
        best = corpse;
        bestDist = dist;
      }
    }
    return best;
  }

  respawnAll(): void {
    for (const enemy of this.enemies) this.respawn(enemy);
  }

  despawnAll(): void {
    for (const enemy of this.enemies) {
      this.scene.remove(enemy.avatar.group);
    }
    for (const corpse of this.corpses) {
      this.scene.remove(corpse.mesh);
    }
    this.enemies.length = 0;
    this.corpses.length = 0;
  }

  spawnPlayerTracer(origin: THREE.Vector3, direction: THREE.Vector3): void {
    this.fireTracer(origin, origin.clone().addScaledVector(direction, 42), 0xffe08a);
  }

  probe(): Array<Record<string, unknown>> {
    return this.enemies.map((enemy) => ({
      id: enemy.id,
      defId: enemy.def.id,
      faction: enemy.faction.id,
      difficulty: enemy.def.difficulty,
      hp: enemy.hp,
      maxHp: enemy.maxHp,
      armorHp: enemy.armorHp,
      alive: enemy.alive,
      state: enemy.state,
      pos: enemy.avatar.group.position.toArray(),
      lastKnown: enemy.lastKnown?.toArray() ?? null,
      corpseId: enemy.corpse?.id ?? null,
      loot: enemy.corpse?.items ?? [],
    }));
  }

  private advanceState(
    enemy: HostileSoldier,
    seen: boolean,
    heard: boolean,
    playerAlive: boolean,
    dt: number,
  ): void {
    if (!playerAlive) {
      enemy.state = "PATROL";
      return;
    }
    if (enemy.hp < enemy.maxHp * 0.35 && enemy.hp > 0) {
      enemy.state = seen || enemy.lastKnown ? "INJURED" : enemy.state;
    }
    switch (enemy.state) {
      case "PATROL":
        if (seen && enemy.reactionLeft <= 0) enemy.state = "SUSPICIOUS";
        else if (heard) enemy.state = "SUSPICIOUS";
        break;
      case "SUSPICIOUS":
        if (seen && enemy.reactionLeft <= 0) {
          enemy.state = enemy.def.coverPreference > 0.45 ? "COMBAT_COVER" : "FLANK_PUSH";
        } else if (!seen && enemy.lastKnown) {
          enemy.searchTimer = 5.5 + enemy.def.aggression * 2;
          enemy.state = "ALERT_SEARCH";
        } else if (!seen && !heard && enemy.alertness < 0.15) {
          enemy.state = "PATROL";
        }
        break;
      case "ALERT_SEARCH":
        enemy.searchTimer -= dt;
        if (seen) enemy.state = enemy.hp < enemy.maxHp * 0.35 ? "INJURED" : "COMBAT_COVER";
        else if (enemy.searchTimer <= 0) {
          enemy.lastKnown = null;
          enemy.state = "PATROL";
        }
        break;
      case "COMBAT_COVER":
        if (!seen && enemy.lastKnown) {
          enemy.searchTimer = 6;
          enemy.state = "ALERT_SEARCH";
        } else if (seen && enemy.def.aggression > 0.7 && enemy.avatar.group.position.distanceTo(enemy.lastKnown ?? enemy.home) < 14) {
          if (Math.random() < enemy.def.aggression * dt * 0.35) enemy.state = "FLANK_PUSH";
        }
        break;
      case "FLANK_PUSH":
        if (!seen) {
          enemy.searchTimer = 5;
          enemy.state = "ALERT_SEARCH";
        } else if (enemy.def.coverPreference > 0.75 && Math.random() < dt * 0.4) {
          enemy.state = "COMBAT_COVER";
        }
        break;
      case "INJURED":
        if (!seen && enemy.lastKnown) {
          enemy.searchTimer = 4.5;
          enemy.state = "ALERT_SEARCH";
        }
        break;
      default:
        break;
    }
  }

  private act(
    enemy: HostileSoldier,
    playerPos: THREE.Vector3,
    playerEye: THREE.Vector3,
    playerAlive: boolean,
    dt: number,
    now: number,
  ): { damage: number; from: THREE.Vector3 | null } {
    const pos = enemy.avatar.group.position;
    let target = enemy.waypoints[enemy.waypointIndex] ?? enemy.home;
    let speed = enemy.def.difficulty === "easy" ? 1.25 : enemy.def.difficulty === "elite" ? 2.15 : 1.7;
    let face = enemy.yaw;

    if (enemy.state === "PATROL") {
      const wp = enemy.waypoints[enemy.waypointIndex];
      if (wp && pos.distanceTo(wp) < 0.45) {
        enemy.waypointIndex = (enemy.waypointIndex + 1) % enemy.waypoints.length;
      }
      target = enemy.waypoints[enemy.waypointIndex] ?? enemy.home;
    } else if (enemy.state === "SUSPICIOUS") {
      target = enemy.lastKnown ?? pos;
      speed *= 0.55;
      if (enemy.lastKnown) face = Math.atan2(enemy.lastKnown.x - pos.x, enemy.lastKnown.z - pos.z);
    } else if (enemy.state === "ALERT_SEARCH") {
      target = enemy.lastKnown ?? enemy.home;
      speed *= 1.05;
    } else if (enemy.state === "COMBAT_COVER" || enemy.state === "INJURED") {
      const cover = pickCover(pos, playerPos, this.covers, this.colliders, enemy.def.coverPreference);
      if (cover) {
        enemy.cover = cover.position.clone();
        enemy.peek = cover.peek.clone();
      }
      const atCover = pos.distanceTo(enemy.cover) < 0.7;
      const peeking = enemy.fireCooldown < 0.12;
      target = atCover && peeking ? enemy.peek : enemy.cover;
      speed = atCover ? 0.55 : speed * (enemy.state === "INJURED" ? 0.7 : 1.15);
      face = Math.atan2(playerPos.x - pos.x, playerPos.z - pos.z);
    } else if (enemy.state === "FLANK_PUSH") {
      const cover = pickCover(pos, playerPos, this.covers, this.colliders, enemy.def.coverPreference);
      target = cover ? flankPoint(cover, playerPos, enemy.waypointIndex % 2 === 0 ? 1 : -1) : playerPos;
      speed *= 1.2;
      face = Math.atan2(playerPos.x - pos.x, playerPos.z - pos.z);
    }

    const delta = target.clone().sub(pos);
    delta.y = 0;
    if (delta.length() > 0.08) {
      delta.normalize();
      pos.addScaledVector(delta, speed * dt);
      if (enemy.state === "PATROL" || enemy.state === "ALERT_SEARCH") {
        face = Math.atan2(delta.x, delta.z);
      }
    }
    enemy.yaw = THREE.MathUtils.damp(enemy.yaw, face, 8, dt);
    enemy.avatar.group.rotation.y = enemy.yaw;

    let damage = 0;
    let from: THREE.Vector3 | null = null;
    const combat =
      playerAlive &&
      (enemy.state === "COMBAT_COVER" || enemy.state === "FLANK_PUSH" || enemy.state === "INJURED" || enemy.state === "SUSPICIOUS");
    if (combat) {
      enemy.fireCooldown -= dt;
      const dist = pos.distanceTo(playerPos);
      const eye = pos.clone().add(new THREE.Vector3(0, 1.45, 0));
      const los = canSeeTarget(eye, enemy.yaw, playerEye, enemy.def, this.colliders, false).seen;
      const cadence = dist > 28 ? 0.55 : dist > 14 ? 0.28 : 0.16;
      if (los && enemy.fireCooldown <= 0 && dist < enemy.def.visionRangeM) {
        enemy.fireCooldown = cadence + Math.random() * 0.08;
        const muzzle = pos.clone().add(new THREE.Vector3(0, 1.35, 0));
        this.fireTracer(muzzle, playerPos.clone().add(new THREE.Vector3(0, 1.3, 0)));
        from = pos.clone();
        const hitChance = enemy.def.burstAccuracy * (dist > 30 ? 0.55 : dist > 16 ? 0.8 : 1) * (enemy.state === "INJURED" ? 0.7 : 1);
        if (Math.random() < hitChance) {
          damage = enemy.def.weaponId === "m9" ? 9 : enemy.def.weaponId === "mp5" ? 11 : 13;
          if (enemy.def.difficulty === "elite") damage += 3;
        }
      }
    }

    this.animate(enemy, dt, now, speed);
    enemy.healthBar.position.set(0, 2.15, 0);
    enemy.healthBar.visible = enemy.hp < enemy.maxHp && enemy.alive;
    return { damage, from };
  }

  private animate(enemy: HostileSoldier, dt: number, now: number, speed: number): void {
    enemy.avatar.update(
      {
        speed: enemy.state === "PATROL" ? speed : Math.max(0.08, speed * 0.35),
        stance: enemy.state === "COMBAT_COVER" || enemy.state === "INJURED" ? "crouch" : "stand",
        lean: 0,
        grounded: true,
        vaulting: false,
        sliding: false,
        sprinting: enemy.state === "FLANK_PUSH",
        time: now,
        pitch: 0,
        ads: enemy.state !== "PATROL",
      },
      dt,
    );
  }

  private kill(enemy: HostileSoldier): void {
    enemy.alive = false;
    enemy.state = "DEAD";
    enemy.avatar.playDeath();
    enemy.healthBar.visible = false;
    const table = this.roster?.lootTables.find((row) => row.id === enemy.def.lootDropTableId);
    const items = rollLootTable(table);
    if (items.length === 0) items.push({ itemId: "bandage_army", count: 1 });
    const mesh = makeCorpseMarker(enemy.faction.tint);
    mesh.position.copy(enemy.avatar.group.position);
    this.scene.add(mesh);
    const corpse: SearchableCorpse = {
      id: `corpse_${enemy.id}`,
      enemyId: enemy.id,
      position: enemy.avatar.group.position.clone(),
      items,
      searched: false,
      mesh,
    };
    enemy.corpse = corpse;
    this.corpses.push(corpse);
  }

  private respawn(enemy: HostileSoldier): void {
    enemy.hp = enemy.maxHp;
    enemy.armorHp = 12 + enemy.def.armorTier * 10;
    enemy.helmetHp = enemy.def.helmetTier * 8;
    enemy.alive = true;
    enemy.state = "PATROL";
    enemy.avatar.resetPose();
    enemy.avatar.group.position.copy(enemy.home);
    enemy.healthBar.visible = false;
    if (enemy.corpse) {
      this.scene.remove(enemy.corpse.mesh);
      this.corpses.splice(this.corpses.indexOf(enemy.corpse), 1);
      enemy.corpse = null;
    }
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
    ctx.fillStyle = enemy.hp > enemy.maxHp * 0.4 ? "#d7b15a" : "#c45a3a";
    ctx.fillRect(2, 12, 124 * (enemy.hp / enemy.maxHp), 8);
    (enemy.healthBar.material as THREE.SpriteMaterial).map!.needsUpdate = true;
  }
}

function makePatrol(home: THREE.Vector3, seed: number): THREE.Vector3[] {
  const radius = 2.2 + (seed % 3) * 0.6;
  return [0, 1, 2, 3].map((i) => {
    const ang = (i / 4) * Math.PI * 2 + seed * 0.7;
    return home.clone().add(new THREE.Vector3(Math.cos(ang) * radius, 0, Math.sin(ang) * radius * 0.8));
  });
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

function makeCorpseMarker(tint: [number, number, number]): THREE.Group {
  const group = new THREE.Group();
  const bag = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.22, 0.38),
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(0.18 * tint[0], 0.16 * tint[1], 0.12 * tint[2]),
      roughness: 0.86,
      metalness: 0.08,
    }),
  );
  bag.position.y = 0.12;
  bag.castShadow = true;
  group.add(bag);
  return group;
}

function tintFaction(root: THREE.Object3D, tint: [number, number, number]): void {
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
    const tinted = materials.map((material) => {
      const clone = material.clone();
      if ("color" in clone && clone.color instanceof THREE.Color) {
        clone.color.setRGB(clone.color.r * tint[0], clone.color.g * tint[1], clone.color.b * tint[2]);
      }
      return clone;
    });
    obj.material = Array.isArray(obj.material) ? tinted : tinted[0];
  });
}

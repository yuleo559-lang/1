import * as THREE from "three";
import { loadArtAssets, type ArtAssets } from "./assets";
import { PerspectiveCameraRig } from "./camera";
import { getBodyArmor, loadSharedGameData, type SharedGameData } from "./data/sharedData";
import { TouchHud } from "./hud";
import { InputState } from "./input";
import { PlayerController } from "./player";
import { qualityConfig, type ControlSettings } from "./settings";
import { SoldierAvatar } from "./soldier";
import { WeaponViewmodel } from "./viewmodel";
import { WeaponAudio } from "./weapons/audio";
import { ShellCasingPool } from "./weapons/casings";
import { TrainingRange } from "./weapons/targets";
import { WeaponRuntime, type WeaponSnapshot } from "./weapons/weaponRuntime";
import { applyArtToWorld, applyWorldQuality, buildWorld, type WorldBuild } from "./world";

export class Game {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly player = new PlayerController();
  private readonly rig: PerspectiveCameraRig;
  private world: WorldBuild;
  private soldier: SoldierAvatar;
  private viewmodel: WeaponViewmodel;
  private art: ArtAssets | null = null;
  private sharedData: SharedGameData | null = null;
  private weapons: WeaponRuntime | null = null;
  private range: TrainingRange | null = null;
  private casings: ShellCasingPool | null = null;
  private readonly audio = new WeaponAudio();
  private readonly raycaster = new THREE.Raycaster();
  private readonly clock = new THREE.Clock();
  private running = false;
  private paused = false;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private fpsValue = 0;
  private frameMs = 0;
  private lastFrame = 0;
  private lastRawDt = 0;
  private hintTimer = 0;
  private hitMarkerTimer = 0;
  private inspectReturnToThird = false;
  private captureSprint = false;
  onSettingsRequest: (() => void) | null = null;
  private readonly hud: {
    root: HTMLElement;
    stance: HTMLElement;
    stamina: HTMLElement;
    weapon: HTMLElement;
    fps: HTMLElement;
    hint: HTMLElement;
    hit: HTMLElement;
  };

  constructor(
    private readonly input: InputState,
    private settings: ControlSettings,
    private readonly touchHud: TouchHud,
  ) {
    this.renderer = new THREE.WebGLRenderer({
      canvas: document.getElementById("game-canvas") as HTMLCanvasElement,
      antialias: settings.quality !== "low",
      powerPreference: "high-performance",
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;

    const quality = qualityConfig(settings.quality);
    this.world = buildWorld(this.scene, quality);
    this.soldier = new SoldierAvatar();
    this.viewmodel = new WeaponViewmodel();
    this.scene.add(this.soldier.group);
    this.rig = new PerspectiveCameraRig(window.innerWidth / window.innerHeight);
    this.rig.camera.add(this.viewmodel.group);
    const viewFill = new THREE.PointLight(0xfff1d2, 0.38, 3, 2);
    viewFill.position.set(0.15, 0.1, 0.1);
    this.rig.camera.add(viewFill);
    this.scene.add(this.rig.camera);

    this.hud = {
      root: document.getElementById("hud")!,
      stance: document.getElementById("stance-readout")!,
      stamina: document.getElementById("stamina-fill")!,
      weapon: document.getElementById("weapon-readout")!,
      fps: document.getElementById("fps-hud")!,
      hint: document.getElementById("hint-toast")!,
      hit: document.getElementById("hit-marker")!,
    };

    window.addEventListener("resize", this.onResize);
    this.onResize();
    this.applySettings(settings);
  }

  async loadArt(): Promise<void> {
    const quality = qualityConfig(this.settings.quality);
    this.sharedData = await loadSharedGameData();
    this.weapons = new WeaponRuntime(this.sharedData);
    this.range = new TrainingRange(this.scene, this.sharedData);
    this.casings = new ShellCasingPool(this.scene);
    this.rig.adsFov = this.weapons.definition.adsFov;
    this.exposeDebug();
    this.art = await loadArtAssets(quality.anisotropy);
    applyArtToWorld(this.world, this.scene, this.renderer, this.art);
    await this.soldier.load(this.art.soldier, this.art.swatClips, this.art.rifle);
    this.viewmodel.attachModels(this.art.rifle, this.art.smg, this.art.pistol);
  }

  start(): void {
    this.running = true;
    this.audio.unlock();
    this.hud.root.classList.remove("hidden");
    this.clock.start();
    this.loop();
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused && document.pointerLockElement) {
      document.exitPointerLock();
    }
  }

  applySettings(settings: ControlSettings): void {
    this.settings = settings;
    const quality = qualityConfig(settings.quality);
    applyWorldQuality(this.world, quality, this.renderer);
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.hud.fps.classList.toggle("hidden", !settings.showFps);
    const touch = settings.forceTouchHud || matchMedia("(pointer: coarse)").matches;
    this.input.usingTouch = touch;
    this.touchHud.setSettings(settings);
    this.touchHud.setVisible(touch && this.running);
  }

  showHint(text: string): void {
    this.hud.hint.textContent = text;
    this.hud.hint.classList.remove("hidden");
    this.hintTimer = 2.2;
  }

  setFirstPerson(firstPerson: boolean): void {
    this.rig.firstPerson = firstPerson;
  }

  beginAds(): void {
    this.input.adsHeld = true;
  }

  endAds(): void {
    this.input.adsHeld = false;
  }

  beginInspect(): void {
    this.startInspect();
  }

  setCapturePose(mode: "stand" | "prone" | "sprint" | "targets"): void {
    this.rig.sideView = false;
    this.rig.frontView = false;
    if (mode === "prone") {
      this.player.stance = "prone";
      this.rig.firstPerson = false;
      this.rig.sideView = true;
      this.player.position.set(0, 0, 12.6);
      this.player.yaw = 0;
      this.player.pitch = -0.08;
    } else if (mode === "sprint") {
      this.player.stance = "stand";
      this.rig.firstPerson = false;
      this.rig.frontView = true;
      this.captureSprint = true;
      this.input.sprintHeld = true;
      this.player.position.set(0, 0, 14);
      this.player.yaw = 0;
      this.player.pitch = -0.06;
    } else if (mode === "targets") {
      this.rig.firstPerson = true;
      this.player.position.set(-2, 0, 11.4);
      this.player.yaw = 0;
      this.player.pitch = -0.04;
    } else {
      this.player.stance = "stand";
      this.rig.firstPerson = false;
      this.rig.frontView = true;
      this.captureSprint = false;
      this.input.sprintHeld = false;
      this.player.position.set(0, 0, 14);
      this.player.yaw = 0;
      this.player.pitch = -0.04;
    }
  }

  private startInspect(): void {
    if (!this.weapons?.beginInspect()) return;
    if (!this.rig.firstPerson) this.inspectReturnToThird = true;
    this.player.requestWeaponHook("inspect");
    this.viewmodel.play("inspect", this.weapons.definition.inspectDurationSec);
  }

  private onResize = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.rig.resize(w / h);
    this.touchHud.layoutButtons();
  };

  private loop = (): void => {
    if (!this.running) return;
    requestAnimationFrame(this.loop);
    const quality = qualityConfig(this.settings.quality);
    const now = performance.now();
    const minDelta = 1000 / quality.targetFps - 0.4;
    if (now - this.lastFrame < minDelta) return;
    const rawDt = this.clock.getDelta();
    const dt = Math.min(0.05, rawDt);
    this.lastRawDt = rawDt;
    this.lastFrame = now;
    this.frameMs = dt * 1000;
    this.fpsAccum += dt;
    this.fpsFrames += 1;
    if (this.fpsAccum >= 0.35) {
      this.fpsValue = this.fpsFrames / this.fpsAccum;
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    if (!this.paused) this.update(dt);
    this.renderer.render(this.scene, this.rig.camera);
    this.input.endFrame();
  };

  private update(dt: number): void {
    const weapons = this.weapons;
    if (this.input.settingsPressed) {
      this.onSettingsRequest?.();
    }
    if (this.input.toggleCamPressed) {
      this.rig.toggle();
      this.inspectReturnToThird = false;
      this.showHint(this.rig.firstPerson ? "第一人称 1P" : "第三人称 3P");
    }
    if (this.input.weaponSlot) {
      this.player.requestWeaponHook("switch", this.input.weaponSlot);
      this.viewmodel.applyWeapon(this.input.weaponSlot);
      weapons?.beginSwitch();
      this.showHint(`武器切换预览 · ${this.viewmodel.weaponName}`);
    }
    if (this.input.fireModePressed && weapons) {
      weapons.toggleFireMode();
      this.showHint(`射击模式 · ${weapons.fireMode.toUpperCase()}`);
    }
    if (this.input.reloadPressed && weapons) {
      const kind = weapons.requestReload();
      if (kind) {
        this.player.requestWeaponHook(kind === "tactical" ? "tacticalReload" : "reload");
        this.viewmodel.play(kind === "tactical" ? "tacticalReload" : "reload", kind === "tactical" ? weapons.definition.tacticalReloadSec : weapons.definition.emptyReloadSec);
        this.audio.reload(kind === "empty");
        this.viewmodel.cancelInspect();
        if (this.inspectReturnToThird) this.inspectReturnToThird = false;
      } else if (weapons.reserve <= 0) {
        this.showHint("没有备用弹药");
      }
    }
    if (this.input.inspectPressed) {
      this.startInspect();
    }

    const ads = this.input.adsHeld;
    const sprinting = this.input.wantsSprint();
    if (ads || sprinting || this.input.fireHeld || this.input.reloadPressed) {
      weapons?.interruptInspect();
      if (this.viewmodel.inspecting) this.viewmodel.cancelInspect();
    }
    this.player.ads = ads;
    const look = this.input.consumeLook(this.settings, ads, this.rig.firstPerson || ads || this.viewmodel.inspecting);
    this.player.yaw -= look.x;
    this.player.pitch = THREE.MathUtils.clamp(this.player.pitch - look.y, -1.25, 1.25);

    const keyMove = this.input.keyboardMove();
    const moveX = Math.abs(this.input.move.x) > 0 ? this.input.move.x : keyMove.x;
    const moveY = Math.abs(this.input.move.y) > 0 ? this.input.move.y : keyMove.y;

    if (this.captureSprint) this.input.sprintHeld = true;
    this.player.update(
      dt,
      {
        moveX,
        moveY,
        sprint: sprinting,
        jump: this.input.jumpPressed,
        crouchToggle: this.input.crouchPressed,
        proneToggle: this.input.pronePressed,
        leanLeft: this.input.leanLeft,
        leanRight: this.input.leanRight,
        yaw: this.player.yaw,
      },
      this.world.colliders,
    );
    if (this.captureSprint) this.player.speed = 6.1;

    const inspecting = this.viewmodel.inspecting || weapons?.state === "Inspecting";
    if (this.inspectReturnToThird && !inspecting && !ads) {
      this.inspectReturnToThird = false;
    }
    const forceFirstPerson = ads || inspecting || this.inspectReturnToThird;
    if (weapons) this.rig.recoverRecoil(Math.min(0.25, this.lastRawDt || dt), weapons.definition.recoilRecoveryRate);
    this.rig.update(dt, this.player, this.world.colliders, ads, forceFirstPerson);

    if (weapons) {
      const result = weapons.update(Math.min(0.25, this.lastRawDt || dt), {
        fireHeld: this.input.fireHeld,
        firePressed: this.input.firePressed,
        sprinting: sprinting && this.player.speed > 3.2,
        ads,
      });
      if (result === "shot") this.fireShot(ads);
      if (result === "dry") {
        this.audio.dryFire();
        this.showHint("空仓挂机");
      }
      if (result === "reload") {
        const empty = weapons.state === "EmptyReload";
        this.viewmodel.play(empty ? "reload" : "tacticalReload", empty ? weapons.definition.emptyReloadSec : weapons.definition.tacticalReloadSec);
        this.audio.reload(empty);
      }
    }
    const firstPersonView = this.rig.blendAmount < 0.45;
    this.soldier.setVisible(!firstPersonView);
    this.viewmodel.setVisible(firstPersonView);
    this.soldier.group.position.copy(this.player.position);
    this.soldier.group.rotation.y = this.player.yaw;
    this.soldier.update(
      {
        speed: this.player.speed,
        stance: this.player.stance,
        lean: this.player.lean,
        grounded: this.player.grounded,
        vaulting: this.player.vaulting,
        sliding: this.player.sliding,
        time: this.clock.elapsedTime,
        pitch: this.player.pitch,
        ads,
        sprinting: this.captureSprint || (sprinting && this.player.speed > 3.2),
      },
      dt,
    );
    this.viewmodel.update(dt, this.player.speed > 0.2, sprinting, ads, this.player.speed);
    this.range?.update(dt);
    this.casings?.update(dt);
    this.player.weaponHook = "none";

    this.world.sun.target.position.copy(this.player.position);
    this.world.sun.position.set(this.player.position.x + 28, 42, this.player.position.z + 16);

    const stanceLabel =
      this.player.vaulting
        ? "VAULT"
        : this.player.sliding
          ? "SLIDE"
          : this.player.stance === "crouch"
            ? "CROUCH"
            : this.player.stance === "prone"
              ? "PRONE"
              : sprinting && this.player.speed > 4
                ? "SPRINT"
                : "STAND";
    this.hud.stance.textContent = `${stanceLabel}${this.player.lean < -0.2 ? " · LEAN L" : this.player.lean > 0.2 ? " · LEAN R" : ""}`;
    this.hud.stamina.style.width = `${Math.round(this.player.stamina * 100)}%`;
    const visualFp = firstPersonView;
    this.hud.weapon.textContent = weapons
      ? weapons.hudLine(visualFp ? "1P" : "3P", ads)
      : `${this.viewmodel.weaponName} · ${visualFp ? "1P" : "3P"}`;
    if (this.settings.showFps) {
      this.hud.fps.textContent = `FPS ${this.fpsValue.toFixed(0)} · ${this.frameMs.toFixed(1)} ms`;
    }
    if (this.hintTimer > 0) {
      this.hintTimer -= dt;
      if (this.hintTimer <= 0) this.hud.hint.classList.add("hidden");
    }
    if (this.hitMarkerTimer > 0) {
      this.hitMarkerTimer -= dt;
      if (this.hitMarkerTimer <= 0) this.hud.hit.classList.add("hidden");
    }
  }

  private fireShot(ads: boolean): void {
    const weapons = this.weapons;
    if (!weapons) return;
    this.player.requestWeaponHook("fire");
    this.viewmodel.kick();
    this.audio.gunshot();
    const ammo = weapons.ammoDef;
    const recoilMod = ammo.recoilModifier;
    this.rig.addRecoil(
      weapons.definition.verticalRecoilDeg * recoilMod * (ads ? 0.72 : 1),
      (Math.random() * 2 - 1) * weapons.definition.horizontalRecoilDeg * recoilMod,
    );
    this.player.pitch = THREE.MathUtils.clamp(this.player.pitch + THREE.MathUtils.degToRad(weapons.definition.verticalRecoilDeg * 0.35), -1.25, 1.25);

    const origin = this.rig.camera.position.clone();
    const direction = new THREE.Vector3();
    this.rig.camera.getWorldDirection(direction);
    const spread = THREE.MathUtils.degToRad(
      weapons.currentSpread(ads, this.player.speed > 0.25, this.player.stance),
    );
    direction.x += (Math.random() * 2 - 1) * spread;
    direction.y += (Math.random() * 2 - 1) * spread;
    direction.z += (Math.random() * 2 - 1) * spread;
    direction.normalize();
    this.raycaster.set(origin, direction);
    this.raycaster.camera = this.rig.camera;
    this.raycaster.far = weapons.definition.effectiveRangeM;

    const right = new THREE.Vector3().crossVectors(direction, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3(0, 1, 0);
    this.casings?.eject(origin.clone().addScaledVector(direction, 0.45).addScaledVector(right, 0.12), right, up, direction);

    const target = this.range?.raycast(this.raycaster) ?? null;
    if (target && this.sharedData) {
      const armor = getBodyArmor(this.sharedData, target.tier);
      const hit = this.range!.applyHit(target, ammo.penetration, ammo.damage, ammo.armorDamage, armor.bluntDamageRatio);
      const label = hit.penetrated ? "PEN" : "BLUNT";
      weapons.noteHit(`T${target.tier} ${label} ${hit.damage.toFixed(1)}`);
      this.flashHit(hit.penetrated);
      this.showHint(`命中 T${target.tier} · ${label} · ${hit.damage.toFixed(1)} dmg`);
    } else {
      weapons.noteHit("miss");
    }
  }

  private flashHit(penetrated: boolean): void {
    this.hud.hit.classList.remove("hidden", "pen", "block");
    this.hud.hit.classList.add(penetrated ? "pen" : "block");
    this.hitMarkerTimer = 0.12;
  }

  private exposeDebug(): void {
    const api = {
      data: this.sharedData,
      snapshot: (): WeaponSnapshot | null => this.weapons?.snapshot() ?? null,
      toggleFireMode: () => this.weapons?.toggleFireMode(),
      reload: () => this.weapons?.requestReload() ?? null,
      inspect: () => this.startInspect(),
      ads: (held: boolean) => {
        this.input.adsHeld = held;
      },
      fire: (held: boolean) => {
        this.input.fireHeld = held;
        if (held) this.input.firePressed = true;
      },
      setStance: (stance: "stand" | "crouch" | "prone") => {
        this.player.stance = stance;
      },
      setYaw: (yaw: number) => {
        this.player.yaw = yaw;
      },
      setSideView: (on: boolean) => {
        this.rig.sideView = on;
        if (on) this.rig.frontView = false;
      },
      setFrontView: (on: boolean) => {
        this.rig.frontView = on;
        if (on) this.rig.sideView = false;
      },
      adsProbe: () => {
        const names = ["OpticCenter", "RedReticle", "RedDotOptic", "sight", "muzzle", "trigger"];
        const points: Record<string, unknown> = {};
        for (const name of names) {
          const node = this.viewmodel.group.getObjectByName(name);
          if (!node) {
            points[name] = null;
            continue;
          }
          const world = new THREE.Vector3();
          node.getWorldPosition(world);
          const ndc = world.clone().project(this.rig.camera);
          const cam = this.rig.camera.worldToLocal(world.clone());
          points[name] = {
            world: world.toArray(),
            cam: cam.toArray(),
            screen: [(ndc.x * 0.5 + 0.5) * window.innerWidth, (-ndc.y * 0.5 + 0.5) * window.innerHeight],
          };
        }
        const optic = this.viewmodel.group.getObjectByName("RedDotOptic");
        const axis = new THREE.Vector3(0, 0, 1);
        if (optic) axis.transformDirection(optic.matrixWorld);
        return {
          ads: this.rig.ads,
          vm: this.viewmodel.group.position.toArray(),
          vmRot: this.viewmodel.group.rotation.toArray(),
          opticAxis: axis.toArray(),
          points,
        };
      },
      capturePose: (mode: "stand" | "prone" | "sprint" | "targets") => {
        this.setCapturePose(mode);
      },
      setFirstPerson: (firstPerson: boolean) => {
        this.rig.firstPerson = firstPerson;
      },
      soldierProbe: () => this.soldier.probe(),
      aimAtTier: (tier: number) => {
        const target = this.range?.targets.find((item) => item.tier === tier);
        if (!target) return false;
        const dx = target.root.position.x - this.player.position.x;
        const dz = target.root.position.z - this.player.position.z;
        this.player.yaw = Math.atan2(-dx, -dz);
        const eye = this.player.eyeHeight();
        const dy = 1.22 - (this.player.position.y + eye);
        this.player.pitch = Math.atan2(dy, Math.hypot(dx, dz));
        this.rig.firstPerson = true;
        return true;
      },
    };
    (window as Window & { __EZ_DATA__?: SharedGameData; __EZ_DEBUG__?: typeof api }).__EZ_DATA__ = this.sharedData ?? undefined;
    (window as Window & { __EZ_DEBUG__?: typeof api }).__EZ_DEBUG__ = api;
  }
}

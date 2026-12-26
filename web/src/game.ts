import * as THREE from "three";
import { loadArtAssets, type ArtAssets } from "./assets";
import { PerspectiveCameraRig } from "./camera";
import { getAmmo, getWeapon, loadSharedGameData, type SharedGameData } from "./data/sharedData";
import { TouchHud } from "./hud";
import { InputState } from "./input";
import { PlayerController } from "./player";
import { qualityConfig, type ControlSettings } from "./settings";
import { SoldierAvatar } from "./soldier";
import { WeaponViewmodel } from "./viewmodel";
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
  private readonly clock = new THREE.Clock();
  private running = false;
  private paused = false;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private fpsValue = 0;
  private frameMs = 0;
  private lastFrame = 0;
  private hintTimer = 0;
  private inspectReturnToThird = false;
  onSettingsRequest: (() => void) | null = null;
  private readonly hud: {
    root: HTMLElement;
    stance: HTMLElement;
    stamina: HTMLElement;
    weapon: HTMLElement;
    fps: HTMLElement;
    hint: HTMLElement;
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
    const viewFill = new THREE.PointLight(0xfff1d2, 1.6, 4, 2);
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
    };

    window.addEventListener("resize", this.onResize);
    this.onResize();
    this.applySettings(settings);
  }

  async loadArt(): Promise<void> {
    const quality = qualityConfig(this.settings.quality);
    this.sharedData = await loadSharedGameData();
    (window as Window & { __EZ_DATA__?: SharedGameData }).__EZ_DATA__ = this.sharedData;
    this.art = await loadArtAssets(quality.anisotropy);
    applyArtToWorld(this.world, this.scene, this.renderer, this.art);
    await this.soldier.load(this.art.soldier, this.art.rifle);
    this.viewmodel.attachModels(this.art.rifle, this.art.smg, this.art.pistol);
  }

  start(): void {
    this.running = true;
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

  private startInspect(): void {
    if (!this.rig.firstPerson) this.inspectReturnToThird = true;
    this.player.requestWeaponHook("inspect");
    this.viewmodel.play("inspect");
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
    const dt = Math.min(0.05, this.clock.getDelta());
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
      this.showHint(`武器切换预览 · ${this.viewmodel.weaponName}`);
    }
    if (this.input.reloadPressed) {
      const tactical = this.input.keys.has("ShiftLeft") || this.input.sprintHeld;
      this.player.requestWeaponHook(tactical ? "tacticalReload" : "reload");
      this.viewmodel.play(tactical ? "tacticalReload" : "reload");
    }
    if (this.input.inspectPressed) {
      this.startInspect();
    }
    if (this.input.firePressed) {
      this.player.requestWeaponHook("fire");
      this.viewmodel.play("fire");
      if (this.inspectReturnToThird) {
        this.inspectReturnToThird = false;
      }
    }

    const ads = this.input.adsHeld;
    if (ads || this.input.wantsSprint() || this.input.firePressed) {
      if (this.viewmodel.inspecting) this.viewmodel.cancelInspect();
    }
    this.player.ads = ads;
    const look = this.input.consumeLook(this.settings, ads, this.rig.firstPerson || ads || this.viewmodel.inspecting);
    this.player.yaw -= look.x;
    this.player.pitch = THREE.MathUtils.clamp(this.player.pitch - look.y, -1.25, 1.25);

    const keyMove = this.input.keyboardMove();
    const moveX = Math.abs(this.input.move.x) > 0 ? this.input.move.x : keyMove.x;
    const moveY = Math.abs(this.input.move.y) > 0 ? this.input.move.y : keyMove.y;

    this.player.update(
      dt,
      {
        moveX,
        moveY,
        sprint: this.input.wantsSprint(),
        jump: this.input.jumpPressed,
        crouchToggle: this.input.crouchPressed,
        proneToggle: this.input.pronePressed,
        leanLeft: this.input.leanLeft,
        leanRight: this.input.leanRight,
        yaw: this.player.yaw,
      },
      this.world.colliders,
    );

    const inspecting = this.viewmodel.inspecting;
    if (this.inspectReturnToThird && !inspecting && !ads) {
      this.inspectReturnToThird = false;
    }
    const forceFirstPerson = ads || inspecting || this.inspectReturnToThird;
    this.rig.update(dt, this.player, this.world.colliders, ads, forceFirstPerson);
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
      },
      dt,
    );
    this.viewmodel.update(dt, this.player.speed > 0.2, this.input.wantsSprint(), ads, this.player.speed);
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
              : this.input.wantsSprint() && this.player.speed > 4
                ? "SPRINT"
                : "STAND";
    this.hud.stance.textContent = `${stanceLabel}${this.player.lean < -0.2 ? " · LEAN L" : this.player.lean > 0.2 ? " · LEAN R" : ""}`;
    this.hud.stamina.style.width = `${Math.round(this.player.stamina * 100)}%`;
    const visualFp = firstPersonView;
    const weapon = this.sharedData ? getWeapon(this.sharedData, "m4a1") : null;
    const ammo = this.sharedData && weapon ? getAmmo(this.sharedData, weapon.defaultAmmoId) : null;
    const ammoLabel = ammo ? ` · ${ammo.displayName} · T${ammo.tier}` : "";
    this.hud.weapon.textContent = `${this.viewmodel.weaponName}${ammoLabel} · ${visualFp ? "1P" : "3P"}${ads ? " · ADS" : ""}${inspecting ? " · INSPECT" : ""}`;
    if (this.settings.showFps) {
      this.hud.fps.textContent = `FPS ${this.fpsValue.toFixed(0)} · ${this.frameMs.toFixed(1)} ms`;
    }
    if (this.hintTimer > 0) {
      this.hintTimer -= dt;
      if (this.hintTimer <= 0) this.hud.hint.classList.add("hidden");
    }
  }
}

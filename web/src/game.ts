import * as THREE from "three";
import { CombatAiDirector } from "./ai";
import { cloneSkinned, loadArtAssets, type ArtAssets } from "./assets";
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
import { WeaponRuntime, type WeaponSnapshot } from "./weapons/weaponRuntime";
import { applyArtToWorld, buildWorld, type WorldBuild } from "./world";
import { EnvironmentDirector } from "./environment";
import { QualityRuntime } from "./performance";
import { InventoryPanel, RaidInventorySession } from "./inventory";
import { ExtractionSession, fillGrid, loadExtractPoints, spawnExtractBeacons } from "./extraction";
import { loadStash as loadStashFromExtraction } from "./extraction/stash";
import { computeLoadoutStats, HubPanel, MetaSession } from "./meta";
import { buyFromTrader, sellToTrader } from "./meta/traders";
import { dressMap, enemyHomes, getMap, loadMapCatalog, placementsFor, type MapCatalog } from "./maps";
import {
  acceptQuest,
  addXp,
  defaultProgression,
  loadProgressionCatalog,
  loadQuestCatalog,
  noteExtract,
  noteItems,
  noteKill,
  noteVisit,
  QuestMapPanel,
  turnInQuest,
  type ProgressionCatalog,
  type ProgressionState,
  type QuestCatalog,
} from "./progression";
import {
  attachPart,
  computeMods,
  detachPart,
  equipSkin,
  loadAttachments,
  loadGunsmith,
  loadSkins,
  repairWeapon,
  saveGunsmith,
  type AttachmentDef,
  type GunsmithState,
  type SkinDef,
} from "./weapons/gunsmith";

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
  private ai: CombatAiDirector | null = null;
  private inventory: RaidInventorySession | null = null;
  private inventoryUi: InventoryPanel | null = null;
  private extraction: ExtractionSession | null = null;
  private meta: MetaSession | null = null;
  private hub: HubPanel | null = null;
  private maps: MapCatalog | null = null;
  private quests: QuestCatalog | null = null;
  private progressionCatalog: ProgressionCatalog | null = null;
  private progression: ProgressionState = defaultProgression();
  private questUi: QuestMapPanel | null = null;
  private extractBeacons: THREE.Group | null = null;
  private currentMapId = "forest_outskirts";
  private captureLockedMap = false;
  private gunsmith: GunsmithState = loadGunsmith();
  private attachments: AttachmentDef[] = [];
  private skins: SkinDef[] = [];
  private casings: ShellCasingPool | null = null;
  private environment: EnvironmentDirector | null = null;
  private readonly qualityRuntime = new QualityRuntime();
  private readonly audio = new WeaponAudio();
  private readonly raycaster = new THREE.Raycaster();
  private readonly clock = new THREE.Clock();
  private running = false;
  private paused = false;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private fpsValue = 0;
  private frameMs = 0;
  private lastRawDt = 0;
  private hintTimer = 0;
  private hitMarkerTimer = 0;
  private killTimer = 0;
  private inspectReturnToThird = false;
  private captureSprint = false;
  private debugHud = false;
  private playerHp = 100;
  private playerArmor = 50;
  ready = false;
  onSettingsRequest: (() => void) | null = null;
  private readonly hud: {
    root: HTMLElement;
    stance: HTMLElement;
    stamina: HTMLElement;
    weapon: HTMLElement;
    ammo: HTMLElement;
    fireMode: HTMLElement;
    fps: HTMLElement;
    hint: HTMLElement;
    hit: HTMLElement;
    kill: HTMLElement;
    hp: HTMLElement;
    armor: HTMLElement;
    compass: HTMLElement;
    firePips: HTMLElement;
    crosshair: HTMLElement;
    interact: HTMLElement;
    loot: HTMLElement;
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
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    const quality = qualityConfig(settings.quality);
    this.world = buildWorld(this.scene, quality);
    this.environment = new EnvironmentDirector(this.world, this.scene);
    this.soldier = new SoldierAvatar();
    this.viewmodel = new WeaponViewmodel();
    this.scene.add(this.soldier.group);
    this.rig = new PerspectiveCameraRig(window.innerWidth / window.innerHeight);
    this.rig.camera.add(this.viewmodel.group);
    const viewFill = new THREE.PointLight(0xfff1d2, 1.05, 3.4, 2);
    viewFill.position.set(0.15, 0.1, 0.1);
    this.rig.camera.add(viewFill);
    this.scene.add(this.rig.camera);

    this.hud = {
      root: document.getElementById("hud")!,
      stance: document.getElementById("stance-readout")!,
      stamina: document.getElementById("stamina-fill")!,
      weapon: document.getElementById("weapon-name")!,
      ammo: document.getElementById("weapon-ammo")!,
      fireMode: document.getElementById("weapon-mode")!,
      fps: document.getElementById("fps-hud")!,
      hint: document.getElementById("hint-toast")!,
      hit: document.getElementById("hit-marker")!,
      kill: document.getElementById("kill-marker")!,
      hp: document.getElementById("hp-fill")!,
      armor: document.getElementById("armor-fill")!,
      compass: document.getElementById("compass-strip")!,
      firePips: document.getElementById("fire-pips")!,
      crosshair: document.getElementById("crosshair")!,
      interact: document.getElementById("interact-prompt")!,
      loot: document.getElementById("loot-toast")!,
    };

    window.addEventListener("resize", this.onResize);
    this.onResize();
    this.applySettings(settings);
  }

  async loadArt(): Promise<void> {
    const quality = qualityConfig(this.settings.quality);
    this.sharedData = await loadSharedGameData();
    this.weapons = new WeaponRuntime(this.sharedData);
    this.casings = new ShellCasingPool(this.scene, qualityConfig(this.settings.quality).casingPool);
    this.rig.adsFov = this.weapons.definition.adsFov;
    this.exposeDebug();
    this.art = await loadArtAssets(quality.anisotropy);
    applyArtToWorld(this.world, this.scene, this.renderer, this.art);
    this.environment?.dressOutpost(this.art);
    await this.soldier.load(cloneSkinned(this.art.soldier) as THREE.Group, this.art.swatClips, this.art.rifle);
    this.viewmodel.attachModels(this.art.rifle, this.art.smg, this.art.pistol);
    this.viewmodel.useWorldWeapon(false);
    this.ai = new CombatAiDirector(this.scene);
    this.ai.setColliders(this.world.colliders);
    await this.ai.spawn(this.art.soldier, this.art.swatClips, this.art.rifle);
    this.inventory = new RaidInventorySession();
    await this.inventory.load(this.scene, this.art, this.ai.roster?.mapDifficulty ?? "normal");
    this.meta = new MetaSession(this.inventory.catalogMap);
    await this.meta.load();
    this.hub = new HubPanel(this.meta, () => this.renderStash());
    this.inventoryUi = new InventoryPanel({
      getBackpack: () => this.inventory!.backpack,
      getSecure: () => this.inventory!.secure,
      getContainer: () => this.inventory?.activeContainer?.grid ?? null,
      getContainerLabel: () => this.inventory?.activeContainer?.label ?? "容器",
      sortOrder: this.inventory.sortOrder,
      onChanged: () => this.syncEncumbrance(),
      onClose: () => this.closeInventory(),
    });
    document.getElementById("btn-bag")?.addEventListener("click", () => this.toggleInventory());
    document.getElementById("btn-map-toggle")?.addEventListener("click", () => this.toggleMinimap());
    window.addEventListener("keydown", (event) => {
      if (event.code === "KeyM" && this.extraction?.inRaid) this.toggleMinimap();
    });
    this.extraction = new ExtractionSession((id) => this.inventory?.catalogMap.get(id)?.baseValue ?? 0);
    this.extraction.points = await loadExtractPoints();
    this.extractBeacons = spawnExtractBeacons(this.scene, this.extraction.points);
    this.attachments = await loadAttachments();
    this.skins = await loadSkins();
    this.bindGunsmithUi();
    this.applyGunsmith();
    this.maps = await loadMapCatalog();
    this.quests = await loadQuestCatalog();
    this.progressionCatalog = await loadProgressionCatalog();
    this.progression = loadProgressState();
    if (this.meta) {
      this.questUi = new QuestMapPanel(this.quests, this.progressionCatalog, this.maps, this.progression, this.meta, (mapId) => {
        this.progression.selectedMapId = mapId;
        saveProgressState(this.progression);
      });
    }
    const abandoned = this.extraction.settleAbandonedRaid();
    if (abandoned) {
      this.meta.pullLegacyStash();
      this.showSummary(abandoned);
    }
    void import("./save").then((mod) => mod.persistOfflineSave()).catch(() => undefined);
    this.bindStashUi();
    this.player.position.set(0.2, 0, 20.5);
    this.ready = true;
    this.exposeDebug();
  }

  start(): void {
    this.running = true;
    this.audio.unlock();
    this.environment?.ambience.unlock();
    this.hud.root.classList.remove("hidden");
    this.clock.start();
    this.loop();
    const capture = new URLSearchParams(window.location.search).get("capture");
    if (this.extraction?.summary) {
      this.showSummary(this.extraction.summary);
      return;
    }
    this.rig.firstPerson = this.settings.defaultFirstPerson;
    if (capture) {
      this.captureLockedMap = true;
      this.beginRaidFromStash();
    } else {
      this.hud.root.classList.add("hidden");
      this.setPaused(true);
    }
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused && document.pointerLockElement) {
      document.exitPointerLock();
    }
  }

  applySettings(settings: ControlSettings): void {
    this.settings = settings;
    this.qualityRuntime.apply(settings.quality, this.world, this.renderer, this.rig, this.environment, this.ai);
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.hud.fps.classList.toggle("hidden", !settings.showFps && !this.debugHud);
    const touch = settings.forceTouchHud || matchMedia("(pointer: coarse)").matches;
    this.input.usingTouch = touch;
    this.touchHud.setSettings(settings);
    this.touchHud.setVisible(touch && this.running);
    this.environment?.ambience.setVolumes(settings.masterVolume, settings.sfxVolume, settings.ambientVolume);
  }

  showHint(text: string): void {
    this.hud.hint.textContent = text;
    this.hud.hint.classList.remove("hidden");
    this.hintTimer = 1.6;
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

  setCapturePose(mode: string): void {
    this.rig.sideView = false;
    this.rig.frontView = false;
    this.input.adsHeld = false;
    if (mode === "slice_1p_combat" || mode === "1p") {
      this.rig.firstPerson = true;
      this.player.stance = "stand";
      this.player.position.set(0.2, 0, 18.4);
      this.player.yaw = 0.12;
      this.player.pitch = -0.14;
    } else if (mode === "slice_1p_ads" || mode === "ads") {
      this.rig.firstPerson = true;
      this.player.position.set(0.1, 0, 18.2);
      this.player.yaw = 0.02;
      this.player.pitch = -0.04;
      this.input.adsHeld = true;
    } else if (mode === "slice_1p_inspect" || mode === "inspect") {
      this.rig.firstPerson = true;
      this.player.position.set(0.1, 0, 18.4);
      this.player.yaw = 0;
      this.player.pitch = -0.16;
      this.startInspect();
    } else if (mode === "slice_3p_outpost" || mode === "3p" || mode === "stand") {
      this.rig.firstPerson = false;
      this.player.stance = "stand";
      this.player.position.set(-2.2, 0, 18.6);
      this.player.yaw = 0.22;
      this.player.pitch = -0.06;
    } else if (mode === "slice_3p_prone_cover" || mode === "prone") {
      this.rig.firstPerson = false;
      this.rig.sideView = true;
      this.player.stance = "prone";
      this.player.position.set(-1.1, 0, 16.35);
      this.player.yaw = 0;
      this.player.pitch = -0.06;
    } else if (mode === "sprint") {
      this.player.stance = "stand";
      this.rig.firstPerson = false;
      this.rig.frontView = true;
      this.captureSprint = true;
      this.input.sprintHeld = true;
      this.player.position.set(0, 0, 18);
    }
  }

  private startInspect(): void {
    if (!this.weapons?.beginInspect()) return;
    if (!this.rig.firstPerson) this.inspectReturnToThird = true;
    this.player.requestWeaponHook("inspect");
    this.viewmodel.setInspectStyle(this.weapons.definition.inspectStyle ?? "ar_mag_chamber", this.weapons.definition.id);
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
    const rawDt = this.clock.getDelta();
    const physicsDt = Math.min(0.05, rawDt);
    this.lastRawDt = rawDt;
    this.frameMs = rawDt * 1000;
    this.fpsAccum += rawDt;
    this.fpsFrames += 1;
    if (this.fpsAccum >= 0.35) {
      this.fpsValue = this.fpsFrames / this.fpsAccum;
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    if (!this.paused) this.update(physicsDt);
    this.renderer.render(this.scene, this.rig.camera);
    this.input.endFrame();
  };

  private update(dt: number): void {
    const weapons = this.weapons;
    if (this.input.debugPressed) {
      this.debugHud = !this.debugHud;
      this.hud.fps.classList.toggle("hidden", !this.debugHud && !this.settings.showFps);
    }
    if (this.input.respawnPressed) this.ai?.respawnAll();
    if (this.input.settingsPressed) this.onSettingsRequest?.();
    if (this.input.toggleCamPressed) {
      this.rig.toggle();
      this.inspectReturnToThird = false;
    }
    if (this.input.weaponSlot) {
      this.player.requestWeaponHook("switch", this.input.weaponSlot);
      const mapped = this.input.weaponSlot === 2 ? "mp5" : this.input.weaponSlot === 3 ? "g17" : "m4a1";
      this.switchWeapon(mapped);
    }
    if (this.input.fireModePressed && weapons) weapons.toggleFireMode();
    if (this.input.reloadPressed && weapons) {
      const kind = weapons.requestReload();
      if (kind) {
        this.player.requestWeaponHook(kind === "tactical" ? "tacticalReload" : "reload");
        this.viewmodel.play(kind === "tactical" ? "tacticalReload" : "reload", kind === "tactical" ? weapons.definition.tacticalReloadSec : weapons.definition.emptyReloadSec);
        this.audio.reload(kind === "empty");
        this.viewmodel.cancelInspect();
        if (this.inspectReturnToThird) this.inspectReturnToThird = false;
      }
    }
    if (this.input.inventoryPressed) this.toggleInventory();
    if (this.inventoryUi?.isOpen()) {
      this.syncEncumbrance();
      this.inventoryUi.render();
      return;
    }
    if (this.input.inspectPressed) {
      const box = this.inventory?.nearest(this.player.position) ?? null;
      if (box) this.beginSearch(box.id);
      else this.startInspect();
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
    this.syncEncumbrance();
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
    this.tickSearch(dt);
    this.syncCorpseContainers();
    this.tickExtraction(dt);
    if (this.captureSprint) this.player.speed = 6.1;
    if (sprinting && this.player.speed > 3.2) this.ai?.notifySprint(this.player.position);

    const inspecting = this.viewmodel.inspecting || weapons?.state === "Inspecting";
    if (this.inspectReturnToThird && !inspecting && !ads) this.inspectReturnToThird = false;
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
      if (result === "dry") this.audio.dryFire();
      if (result === "reload") {
        const empty = weapons.state === "EmptyReload";
        this.viewmodel.play(empty ? "reload" : "tacticalReload", empty ? weapons.definition.emptyReloadSec : weapons.definition.tacticalReloadSec);
        this.audio.reload(empty);
      }
    }
    const firstPersonView = this.rig.blendAmount < 0.45;
    this.soldier.setVisible(!firstPersonView);
    this.soldier.skipUpdates = firstPersonView;
    this.soldier.firstPersonHold = false;
    this.soldier.adsHold = false;
    this.viewmodel.setVisible(firstPersonView);
    this.viewmodel.useWorldWeapon(false);
    this.soldier.group.position.copy(this.player.position);
    this.soldier.group.rotation.y = this.player.yaw;
    if (!firstPersonView) {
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
    }
    this.viewmodel.update(dt, this.player.speed > 0.2, sprinting, ads, this.player.speed);
    const crouched = this.player.stance !== "stand";
    const aiTick = this.ai?.update(dt, this.player.position, this.playerHp > 0, this.clock.elapsedTime, crouched);
    if (aiTick && aiTick.playerDamage > 0) this.applyPlayerDamage(aiTick.playerDamage);
    this.updateInteractPrompt();
    this.casings?.update(dt);
    this.environment?.update(dt, this.player.position, this.player.speed, this.player.grounded, this.clock.elapsedTime);
    this.player.weaponHook = "none";

    this.world.sun.target.position.copy(this.player.position);
    this.world.sun.position.set(this.player.position.x + 22, 36, this.player.position.z + 14);

    const stanceLabel =
      this.player.vaulting ? "VAULT"
        : this.player.sliding ? "SLIDE"
          : this.player.stance === "crouch" ? "CROUCH"
            : this.player.stance === "prone" ? "PRONE"
              : sprinting && this.player.speed > 4 ? "SPRINT" : "STAND";
    this.hud.stance.textContent = stanceLabel;
    this.hud.stamina.style.width = `${Math.round(this.player.stamina * 100)}%`;
    if (weapons) {
      this.hud.weapon.textContent = weapons.definition.displayName;
      this.hud.ammo.textContent = `${weapons.magazine} / ${weapons.reserve}`;
      this.hud.fireMode.textContent = weapons.fireMode.toUpperCase();
    }
    this.hud.hp.style.width = `${Math.round(this.playerHp)}%`;
    this.hud.armor.style.width = `${Math.round(this.playerArmor * 2)}%`;
    this.updateCompass();
    this.hud.crosshair.classList.toggle("hidden", ads && firstPersonView);
    if (this.settings.showFps || this.debugHud) {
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
    if (this.killTimer > 0) {
      this.killTimer -= dt;
      if (this.killTimer <= 0) this.hud.kill.classList.add("hidden");
    }
    this.drawMinimap();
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
    const spread = THREE.MathUtils.degToRad(weapons.currentSpread(ads, this.player.speed > 0.25, this.player.stance));
    direction.x += (Math.random() * 2 - 1) * spread;
    direction.y += (Math.random() * 2 - 1) * spread;
    direction.z += (Math.random() * 2 - 1) * spread;
    direction.normalize();
    this.raycaster.set(origin, direction);
    this.raycaster.camera = this.rig.camera;
    this.raycaster.far = weapons.definition.effectiveRangeM;
    this.ai?.spawnPlayerTracer(origin.clone().addScaledVector(direction, 0.6), direction);
    this.ai?.notifyGunshot(this.player.position);

    const right = new THREE.Vector3().crossVectors(direction, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3(0, 1, 0);
    this.casings?.eject(origin.clone().addScaledVector(direction, 0.45).addScaledVector(right, 0.12), right, up, direction);

    const hit = this.ai?.raycast(this.raycaster) ?? null;
    if (hit && this.sharedData) {
      const armor = getBodyArmor(this.sharedData, 2);
      const damage = Math.max(8, ammo.damage * (hit.headshot ? 1 : 0.92) * (1 - armor.bluntDamageRatio * 0.15));
      const result = this.ai!.applyHit(hit.enemy, damage, hit.headshot);
      weapons.noteHit(`${hit.headshot ? "HEAD" : "BODY"} ${result.damage.toFixed(1)}`);
      this.flashHit(true, result.killed);
    } else {
      weapons.noteHit("miss");
    }
  }

  private applyPlayerDamage(amount: number): void {
    const absorbed = Math.min(this.playerArmor, amount * 0.45);
    this.playerArmor = Math.max(0, this.playerArmor - absorbed);
    this.playerHp = Math.max(0, this.playerHp - (amount - absorbed));
    if (this.playerHp <= 0) this.handleDeath();
  }

  private flashHit(penetrated: boolean, killed: boolean): void {
    this.hud.hit.classList.remove("hidden", "pen", "block");
    this.hud.hit.classList.add(penetrated ? "pen" : "block");
    this.hitMarkerTimer = 0.14;
    if (killed) {
      this.hud.kill.classList.remove("hidden");
      this.killTimer = 0.7;
    }
  }

  private updateCompass(): void {
    const deg = ((THREE.MathUtils.radToDeg(-this.player.yaw) % 360) + 360) % 360;
    const labels = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
    const idx = Math.round(deg / 45) % 8;
    this.hud.compass.textContent = `${labels[(idx + 7) % 8]}   ${labels[idx]}   ${labels[(idx + 1) % 8]}`;
    const pips: string[] = [];
    if (this.ai) {
      for (const enemy of this.ai.enemies) {
        if (!enemy.alive) continue;
        const dx = enemy.avatar.group.position.x - this.player.position.x;
        const dz = enemy.avatar.group.position.z - this.player.position.z;
        const bearing = ((THREE.MathUtils.radToDeg(Math.atan2(dx, dz) - this.player.yaw) % 360) + 360) % 360;
        if (bearing < 50 || bearing > 310) pips.push("•");
      }
    }
    this.hud.firePips.textContent = pips.join(" ");
  }

  private updateInteractPrompt(): void {
    const box = this.inventory?.nearest(this.player.position) ?? null;
    if (!box) {
      this.hud.interact.classList.add("hidden");
      return;
    }
    this.hud.interact.textContent = box.searched ? `F 打开 ${box.label}` : `F 搜索 ${box.label}`;
    this.hud.interact.classList.remove("hidden");
  }

  toggleInventory(): void {
    if (!this.inventoryUi) return;
    if (this.inventoryUi.isOpen()) this.closeInventory();
    else this.openInventory(null);
  }

  openInventory(containerId: string | null): void {
    if (!this.inventory || !this.inventoryUi) return;
    this.inventory.activeContainer = containerId
      ? this.inventory.containers.find((row) => row.id === containerId) ?? null
      : this.inventory.activeContainer;
    this.inventoryUi.setOpen(true);
    this.setPaused(true);
  }

  closeInventory(): void {
    if (!this.inventoryUi?.isOpen()) return;
    this.inventoryUi?.setOpen(false);
    if (this.inventory) this.inventory.activeContainer = null;
    this.setPaused(false);
  }

  beginSearch(id: string): void {
    const box = this.inventory?.containers.find((row) => row.id === id);
    if (!box || !this.inventory) return;
    if (box.searched) {
      this.openInventory(box.id);
      return;
    }
    this.inventory.searchTarget = box;
    this.inventory.searching = 0;
    document.getElementById("search-progress")?.classList.remove("hidden");
  }

  private tickSearch(dt: number): void {
    const session = this.inventory;
    if (!session?.searchTarget) return;
    session.searching += dt;
    const fill = document.getElementById("search-fill");
    if (fill) fill.style.width = `${Math.min(100, (session.searching / session.searchTarget.searchSec) * 100)}%`;
    if (session.searching >= session.searchTarget.searchSec) {
      session.searchTarget.searched = true;
      const id = session.searchTarget.id;
      session.searchTarget = null;
      document.getElementById("search-progress")?.classList.add("hidden");
      this.openInventory(id);
    }
  }

  private syncCorpseContainers(): void {
    if (!this.ai || !this.inventory) return;
    for (const corpse of this.ai.corpses) {
      this.inventory.addCorpse(corpse.id, corpse.position, corpse.items, corpse.mesh);
    }
  }

  private syncEncumbrance(): void {
    this.player.speedMul = this.inventory?.encumbranceMul() ?? 1;
  }

  openStash(tab = "stash"): void {
    const screen = document.getElementById("stash-screen");
    screen?.classList.remove("hidden");
    document.getElementById("boot-screen")?.classList.add("hidden");
    this.meta?.pullLegacyStash();
    this.renderStash();
    this.questUi?.render();
    this.setHubTab(tab);
    this.setPaused(true);
  }

  setHubTab(tab: string): void {
    document.querySelectorAll("#hub-tabs button").forEach((btn) => {
      btn.classList.toggle("active", (btn as HTMLButtonElement).dataset.hub === tab);
    });
    const stash = document.querySelector(".hub-columns") as HTMLElement | null;
    const progress = document.querySelector(".hub-progress") as HTMLElement | null;
    if (progress) progress.style.display = tab === "quests" || tab === "gunsmith" || tab === "stash" ? "" : "none";
    if (stash) stash.style.display = tab === "quests" ? "none" : "";
    document.getElementById("quest-list")?.classList.toggle("hidden", tab !== "quests" && tab !== "stash");
    document.getElementById("map-select")?.classList.toggle("hidden", tab !== "quests" && tab !== "stash");
    document.getElementById("gunsmith-stats")?.classList.toggle("hidden", tab !== "gunsmith" && tab !== "stash");
    document.getElementById("skin-gallery")?.classList.toggle("hidden", tab !== "gunsmith" && tab !== "stash");
  }

  toggleMinimap(): void {
    document.getElementById("minimap")?.classList.toggle("collapsed");
  }

  private drawMinimap(): void {
    const canvas = document.getElementById("minimap-canvas") as HTMLCanvasElement | null;
    if (!canvas || !this.extraction?.inRaid) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "rgba(8,12,9,0.88)";
    ctx.fillRect(0, 0, w, h);
    const scale = 2.1;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const toMap = (x: number, z: number): [number, number] => [
      cx + (x - this.player.position.x) * scale,
      cy + (z - this.player.position.z) * scale,
    ];
    ctx.fillStyle = "#8ea36a";
    for (const box of this.inventory?.containers ?? []) {
      const [mx, mz] = toMap(box.position.x, box.position.z);
      ctx.fillRect(mx - 2, mz - 2, 4, 4);
    }
    ctx.fillStyle = "#c45a3a";
    for (const enemy of this.ai?.enemies ?? []) {
      if (!enemy.alive) continue;
      const [mx, mz] = toMap(enemy.avatar.group.position.x, enemy.avatar.group.position.z);
      ctx.beginPath();
      ctx.arc(mx, mz, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#d7b15a";
    for (const point of this.extraction.points) {
      const [mx, mz] = toMap(point.x, point.z);
      ctx.fillRect(mx - 3, mz - 3, 6, 6);
    }
    ctx.fillStyle = "#e8eadf";
    ctx.beginPath();
    ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  beginRaidFromStash(): void {
    if (!this.inventory || !this.extraction) return;
    document.getElementById("stash-screen")?.classList.add("hidden");
    document.getElementById("raid-summary")?.classList.add("hidden");
    document.getElementById("boot-screen")?.classList.add("hidden");
    this.hud.root.classList.remove("hidden");
    this.rig.firstPerson = this.settings.defaultFirstPerson;
    this.meta?.syncLegacyStash();
    this.extraction.stash = loadStashFromExtraction();
    const stats = this.meta ? computeLoadoutStats(this.meta.profile.loadout, this.meta.equipment) : null;
    const size = stats?.secureSize ?? this.extraction.stash.secureSize;
    this.inventory.secure.resize(size === "secure_3x4" ? { columns: 3, rows: 4 } : size === "secure_3x3" ? { columns: 3, rows: 3 } : { columns: 2, rows: 2 });
    this.inventory.applyBackpack(stats?.backpackId ?? this.extraction.stash.backpackId);
    if (stats) this.inventory.maxWeightKg = stats.maxWeightKg;
    fillGrid(this.inventory.secure, this.extraction.stash.secure, this.inventory.catalogMap);
    fillGrid(this.inventory.backpack, this.extraction.stash.items, this.inventory.catalogMap);
    this.extraction.stash.items = [];
    this.extraction.stash.secure = [];
    if (this.meta) {
      this.meta.stashGrid.clear();
      this.meta.persistGrid();
    }
    this.extraction.beginRaid(this.inventory.backpack, this.inventory.secure);
    this.playerHp = 100;
    this.playerArmor = stats ? Math.min(100, 40 + stats.armorHp) : 50;
    this.player.speedMul = stats ? Math.max(0.72, 1 - stats.movePenalty) : 1;
    const mapId = this.captureLockedMap ? "forest_outskirts" : this.progression.selectedMapId;
    void this.applyRaidMap(mapId);
    this.setPaused(false);
  }

  async applyRaidMap(mapId: string): Promise<void> {
    if (!this.maps || !this.art || !this.inventory || !this.extraction || !this.ai) return;
    const map = getMap(this.maps, mapId);
    this.currentMapId = map.id;
    if (!this.captureLockedMap) {
      dressMap(this.world, this.scene, this.renderer, this.art, map);
      if (map.id === "forest_outskirts") this.environment?.dressOutpost(this.art);
      else this.environment?.dressGenericMap(this.art, map.id);
      this.ai.setColliders(this.world.colliders);
    }
    if (!this.captureLockedMap) {
      this.ai.despawnAll();
      await this.ai.spawn(this.art.soldier, this.art.swatClips, this.art.rifle, enemyHomes(map), map.enemyIds);
      this.inventory.respawnContainers(map.difficulty === "easy" ? "easy" : map.difficulty === "extreme" ? "elite" : map.difficulty, placementsFor(map.id));
      if (this.extractBeacons) this.scene.remove(this.extractBeacons);
      this.extraction.points = map.extracts;
      this.extractBeacons = spawnExtractBeacons(this.scene, this.extraction.points);
    }
    this.player.position.set(map.spawn.x, 0, map.spawn.z);
  }

  handleDeath(): void {
    if (!this.extraction?.inRaid || !this.inventory) return;
    const summary = this.extraction.settleDeath("death", this.inventory.backpack, this.inventory.secure);
    this.meta?.pullLegacyStash();
    if (summary) this.showSummary(summary);
  }

  private tickExtraction(dt: number): void {
    if (!this.extraction || !this.inventory) return;
    const before = this.extraction.summary;
    this.extraction.tick(dt, this.player.position, this.inventory.backpack, this.inventory.secure, this.playerHp > 0);
    const hud = document.getElementById("extract-hud");
    if (hud) {
      if (this.extraction.extracting && this.extraction.activePoint) {
        hud.classList.remove("hidden");
        hud.textContent = `${this.extraction.activePoint.displayNameZh} 撤离 ${Math.max(0, this.extraction.activePoint.countdownSec - this.extraction.countdown).toFixed(1)}s`;
      } else if (this.extraction.activePoint && !this.extraction.isOpen(this.extraction.activePoint)) {
        hud.classList.remove("hidden");
        hud.textContent = `${this.extraction.activePoint.displayNameZh} 尚未开启`;
      } else {
        hud.classList.add("hidden");
      }
    }
    if (this.extraction.summary && this.extraction.summary !== before) {
      this.meta?.pullLegacyStash();
      this.showSummary(this.extraction.summary);
    }
    if (this.ai) this.extraction.kills = this.ai.enemies.filter((enemy) => !enemy.alive).length;
    if (this.quests) {
      noteVisit(this.progression, this.quests, this.currentMapId, this.player.position.x, this.player.position.z);
      const carried = [...(this.inventory?.backpack.items ?? []), ...(this.inventory?.secure.items ?? [])].map((item) => item.itemId);
      noteItems(this.progression, this.quests, carried);
    }
    if (this.extraction.summary?.success && this.quests && this.progressionCatalog) {
      noteExtract(this.progression, this.quests);
      addXp(this.progression, this.progressionCatalog, this.extraction.summary.xp);
      saveProgressState(this.progression);
      if (this.meta) {
        this.meta.profile.xp = this.progression.xp;
        this.meta.profile.level = this.progression.level;
        this.meta.save();
      }
    }
  }

  private showSummary(summary: { success: boolean; lootValue: number; kills: number; xp: number; kept: Array<{ itemId: string; count: number }>; lost: Array<{ itemId: string; count: number }> }): void {
    const root = document.getElementById("raid-summary");
    const title = document.getElementById("summary-title");
    const copy = document.getElementById("summary-copy");
    if (title) title.textContent = summary.success ? "撤离成功" : "阵亡结算";
    if (copy) {
      copy.textContent = summary.success
        ? `带出价值 ${summary.lootValue} · 击杀 ${summary.kills} · XP ${summary.xp} · 入库 ${summary.kept.length} 件`
        : `背包与装备已丢失。安全箱保留 ${summary.kept.map((row) => row.itemId).join(", ") || "空"}`;
    }
    root?.classList.remove("hidden");
    this.setPaused(true);
  }

  private bindStashUi(): void {
    document.getElementById("btn-stash")?.addEventListener("click", () => this.openStash("stash"));
    document.getElementById("btn-stash-deploy")?.addEventListener("click", () => this.beginRaidFromStash());
    document.querySelectorAll("#hub-tabs button").forEach((btn) => {
      btn.addEventListener("click", () => this.setHubTab((btn as HTMLButtonElement).dataset.hub ?? "stash"));
    });
    document.getElementById("btn-summary-close")?.addEventListener("click", () => {
      document.getElementById("raid-summary")?.classList.add("hidden");
      this.openStash();
    });
    document.querySelectorAll("#secure-size button").forEach((btn) => {
      btn.addEventListener("click", () => {
        const size = ((btn as HTMLButtonElement).dataset.size ?? "secure_2x2") as "secure_2x2" | "secure_3x3" | "secure_3x4";
        if (this.inventory && this.extraction) this.extraction.applySecureSize(size, this.inventory.secure);
        this.renderStash();
      });
    });
    document.querySelectorAll("#pack-size button").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = (btn as HTMLButtonElement).dataset.pack ?? "tactical";
        if (this.extraction) {
          this.extraction.stash.backpackId = id;
        }
        this.inventory?.applyBackpack(id);
        this.renderStash();
      });
    });
  }

  private renderStash(): void {
    if (!this.extraction) return;
    if (this.hub) {
      this.hub.render();
      return;
    }
    const credits = document.getElementById("stash-credits");
    if (credits) credits.textContent = `Credits ${this.extraction.stash.credits} · XP ${this.extraction.stash.xp} · 安全箱 ${this.extraction.stash.secureSize}`;
    const list = document.getElementById("stash-list");
    if (list) {
      const rows = [...this.extraction.stash.items, ...this.extraction.stash.secure.map((row) => ({ ...row, itemId: `${row.itemId} [SAFE]` }))];
      list.innerHTML = rows.map((row) => `<div>${row.itemId} × ${row.count}</div>`).join("") || "<div>仓库为空</div>";
    }
  }

  searchCorpse(id: string): void {
    const corpse = this.ai?.searchCorpse(id);
    if (!corpse) return;
    const summary = corpse.items.map((item) => `${item.itemId}×${item.count}`).join(" · ");
    this.hud.loot.textContent = `缴获：${summary || "空"}`;
    this.hud.loot.classList.remove("hidden");
    this.showHint("已搜索敌方尸体");
  }

  private exposeDebug(): void {
    const api = {
      data: this.sharedData,
      snapshot: (): WeaponSnapshot | null => this.weapons?.snapshot() ?? null,
      toggleFireMode: () => this.weapons?.toggleFireMode(),
      reload: () => this.weapons?.requestReload() ?? null,
      inspect: () => this.startInspect(),
      switchWeapon: (id: string) => this.switchWeapon(id),
      gunsmith: () => this.gunsmith,
      attach: (id: string) => {
        const ok = attachPart(this.gunsmith, this.attachments, id);
        this.applyGunsmith();
        return ok;
      },
      detachOptic: () => {
        detachPart(this.gunsmith, "optic");
        this.applyGunsmith();
        return this.gunsmith;
      },
      repairGun: () => {
        const value = repairWeapon(this.gunsmith, this.gunsmith.weaponId, 40);
        this.weapons?.repair(40);
        this.renderGunsmith();
        return value;
      },
      wearGun: (amount = 20) => {
        this.gunsmith.durability[this.gunsmith.weaponId] = Math.max(0, (this.gunsmith.durability[this.gunsmith.weaponId] ?? 100) - amount);
        if (this.weapons) this.weapons.durability = this.gunsmith.durability[this.gunsmith.weaponId];
        saveGunsmith(this.gunsmith);
        return this.gunsmith.durability[this.gunsmith.weaponId];
      },
      equipSkin: (skinId: string) => {
        const ok = equipSkin(this.gunsmith, this.gunsmith.weaponId, skinId);
        this.applyGunsmith();
        return ok;
      },
      inspectProbe: () => this.viewmodel.inspectSignature(),
      unlockSkin: (skinId: string) => {
        if (!this.gunsmith.unlockedSkins.includes(skinId)) this.gunsmith.unlockedSkins.push(skinId);
        saveGunsmith(this.gunsmith);
        return this.gunsmith.unlockedSkins;
      },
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
      setFirstPerson: (firstPerson: boolean) => {
        this.rig.firstPerson = firstPerson;
      },
      capturePose: (mode: string) => {
        this.setCapturePose(mode);
      },
      soldierProbe: () => this.soldier.probe(),
      viewmodelMeshes: () => {
        const names: Array<{ name: string; visible: boolean; type: string }> = [];
        this.viewmodel.group.traverse((obj) => {
          if (obj instanceof THREE.Mesh) names.push({ name: obj.name, visible: obj.visible, type: obj.type });
        });
        return names;
      },
      viewmodelProbe: () => {
        this.viewmodel.group.updateMatrixWorld(true);
        const cam = this.rig.camera;
        const rows: Array<Record<string, unknown>> = [];
        this.viewmodel.group.traverse((obj) => {
          if (!obj.name && !(obj instanceof THREE.Mesh)) return;
          if (!/Viewmodel|trigger|grip_offhand|muzzle|magazine|OpticCenter|assault-rifle$/.test(obj.name) && obj !== this.viewmodel.group) return;
          const world = new THREE.Vector3();
          obj.getWorldPosition(world);
          const local = cam.worldToLocal(world.clone());
          rows.push({ name: obj.name || obj.type, world: world.toArray(), cam: local.toArray(), visible: obj.visible });
        });
        return {
          group: this.viewmodel.group.position.toArray(),
          rot: this.viewmodel.group.rotation.toArray(),
          rows,
        };
      },
      aiProbe: () => this.ai?.enemies.map((enemy) => {
        const mats: Array<{ name: string; type: string; color: number[] | null }> = [];
        enemy.avatar.group.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          const material = Array.isArray(obj.material) ? obj.material[0] : obj.material;
          const color = material && "color" in material && material.color instanceof THREE.Color ? material.color.toArray() : null;
          mats.push({ name: obj.name, type: material?.type ?? "none", color });
        });
        return {
          id: enemy.id,
          defId: enemy.def.id,
          faction: enemy.faction.id,
          difficulty: enemy.def.difficulty,
          hp: enemy.hp,
          alive: enemy.alive,
          state: enemy.state,
          pos: enemy.avatar.group.position.toArray(),
          lastKnown: enemy.lastKnown?.toArray() ?? null,
          corpseId: enemy.corpse?.id ?? null,
          loot: enemy.corpse?.items ?? [],
          mats,
        };
      }),
      aiRoster: () => this.ai?.roster ?? null,
      corpses: () => this.ai?.corpses.map((corpse) => ({
        id: corpse.id,
        enemyId: corpse.enemyId,
        searched: corpse.searched,
        items: corpse.items,
        pos: corpse.position.toArray(),
      })) ?? [],
      player: () => ({
        hp: this.playerHp,
        armor: this.playerArmor,
        pos: this.player.position.toArray(),
        yaw: this.player.yaw,
      }),
      teleport: (x: number, z: number) => {
        this.player.position.set(x, 0, z);
      },
      lookAt: (x: number, z: number) => {
        this.player.yaw = Math.atan2(x - this.player.position.x, z - this.player.position.z);
      },
      notifyGunshot: () => this.ai?.notifyGunshot(this.player.position),
      killEnemy: (index = 0) => {
        const enemy = this.ai?.enemies[index];
        if (!enemy || !this.ai) return null;
        const result = this.ai.applyHit(enemy, 999, true, 80);
        if (this.quests) noteKill(this.progression, this.quests, enemy.def.id, this.weapons?.definition.id ?? "m4a1");
        saveProgressState(this.progression);
        return result;
      },
      searchNearestCorpse: () => {
        const corpse = this.ai?.nearestCorpse(this.player.position, 8);
        if (!corpse) return null;
        this.searchCorpse(corpse.id);
        return corpse.items;
      },
      forceAiTick: (seconds = 1) => {
        const steps = Math.max(1, Math.round(seconds / 0.05));
        for (let i = 0; i < steps; i += 1) {
          this.ai?.update(0.05, this.player.position, this.playerHp > 0, this.clock.elapsedTime, this.player.stance !== "stand");
        }
        return this.ai?.probe() ?? [];
      },
      inventory: () => this.inventory?.probe() ?? null,
      openInventory: () => this.openInventory(null),
      closeInventory: () => this.closeInventory(),
      searchContainer: (id: string) => {
        const box = this.inventory?.containers.find((row) => row.id === id);
        if (!box) return null;
        box.searched = true;
        this.openInventory(id);
        return box.grid.snapshot();
      },
      lootIntoBackpack: (containerId: string) => {
        const box = this.inventory?.containers.find((row) => row.id === containerId);
        if (!box || !this.inventory) return null;
        for (const item of [...box.grid.items]) {
          this.inventory.backpack.tryAdd(item.itemId, item.count, item.rotated);
          box.grid.remove(item.uid);
        }
        this.inventoryUi?.render();
        this.syncEncumbrance();
        return this.inventory.probe();
      },
      rotateBackpackItem: () => {
        const item = this.inventory?.backpack.items.find((row) => row.w !== row.h);
        if (!item || !this.inventory) return false;
        const ok = this.inventory.backpack.rotate(item.uid);
        this.inventoryUi?.render();
        return ok;
      },
      splitBackpackStack: () => {
        const item = this.inventory?.backpack.items.find((row) => row.count > 1);
        if (!item || !this.inventory) return null;
        const created = this.inventory.backpack.split(item.uid);
        this.inventoryUi?.render();
        return created;
      },
      mergeBackpackStacks: () => {
        this.inventoryUi?.mergeSelected();
        return this.inventory?.probe() ?? null;
      },
      sortBackpack: () => {
        this.inventory?.backpack.autoSort(this.inventory.sortOrder);
        this.inventoryUi?.render();
        return this.inventory?.probe() ?? null;
      },
      upgradeBackpack: (id: string) => {
        this.inventory?.applyBackpack(id);
        this.inventoryUi?.render();
        return this.inventory?.probe() ?? null;
      },
      stash: () => this.extraction?.stash ?? null,
      meta: () => this.hub?.probe() ?? null,
      openStash: () => this.openStash(),
      stashMove: (uid: string, x: number, y: number) => {
        const ok = this.meta?.stashGrid.move(uid, x, y) ?? false;
        this.meta?.persistGrid();
        this.hub?.render();
        return ok;
      },
      stashRotate: (uid?: string) => {
        const id = uid ?? this.meta?.stashGrid.items.find((row) => row.w !== row.h)?.uid;
        if (!id || !this.meta) return false;
        const ok = this.meta.stashGrid.rotate(id);
        this.meta.persistGrid();
        this.hub?.render();
        return ok;
      },
      stashFilter: (filter: string) => {
        if (!this.meta) return [];
        this.meta.profile.filter = filter;
        this.meta.save();
        this.hub?.render();
        return this.meta.visibleItems().map((item) => item.itemId);
      },
      stashSearch: (query: string) => {
        if (!this.meta) return [];
        this.meta.profile.search = query;
        this.meta.save();
        this.hub?.render();
        return this.meta.visibleItems().map((item) => item.itemId);
      },
      stashSort: () => {
        this.meta?.stashGrid.autoSort(this.inventory?.sortOrder ?? []);
        this.meta?.persistGrid();
        this.hub?.render();
        return this.meta?.stashGrid.snapshot() ?? [];
      },
      stashEquip: (itemId: string, slot?: string) => {
        if (!this.meta || !this.hub) return null;
        const stack = this.meta.stashGrid.items.find((row) => row.itemId === itemId);
        if (!stack) return this.hub.probe();
        this.hub.selectedUid = stack.uid;
        this.hub.equipSelected(slot as never);
        return this.hub.probe();
      },
      traderBuy: (itemId: string, traderId?: string) => {
        if (!this.meta) return null;
        if (traderId) this.meta.profile.selectedTraderId = traderId;
        buyFromTrader(this.meta.profile, this.meta.traders, this.meta.stashGrid, this.meta.profile.selectedTraderId, itemId);
        this.meta.persistGrid();
        this.hub?.render();
        return this.hub?.probe() ?? null;
      },
      traderSell: (itemId: string) => {
        if (!this.meta) return null;
        const stack = this.meta.stashGrid.items.find((row) => row.itemId === itemId);
        if (!stack) return this.hub?.probe() ?? null;
        sellToTrader(this.meta.profile, this.meta.traders, this.meta.stashGrid, this.meta.profile.selectedTraderId, stack.uid);
        this.meta.persistGrid();
        this.hub?.render();
        return this.hub?.probe() ?? null;
      },
      traderRefresh: () => {
        if (!this.meta) return null;
        for (const trader of this.meta.profile.traders) trader.lastRefresh = 0;
        this.meta.tickTraders();
        this.hub?.render();
        return this.hub?.probe() ?? null;
      },
      ledger: () => this.extraction?.ledger ?? null,
      summary: () => this.extraction?.summary ?? null,
      beginRaid: () => this.beginRaidFromStash(),
      killPlayer: () => {
        this.playerHp = 0;
        this.handleDeath();
        return this.extraction?.summary ?? null;
      },
      healPlayer: () => {
        this.playerHp = 100;
        this.playerArmor = 50;
        return { hp: this.playerHp, armor: this.playerArmor };
      },
      extractTick: (seconds = 1) => {
        const steps = Math.max(1, Math.round(seconds / 0.1));
        for (let i = 0; i < steps; i += 1) this.tickExtraction(0.1);
        return {
          extracting: this.extraction?.extracting ?? false,
          countdown: this.extraction?.countdown ?? 0,
          summary: this.extraction?.summary ?? null,
          point: this.extraction?.activePoint?.id ?? null,
        };
      },
      setRaidTime: (seconds: number) => {
        if (this.extraction) this.extraction.raidTime = seconds;
      },
      putSecure: (itemId: string) => this.inventory?.secure.tryAdd(itemId, 1) ?? null,
      putBackpack: (itemId: string, count = 1) => this.inventory?.backpack.tryAdd(itemId, count) ?? null,
      progression: () => this.progression,
      acceptQuest: (id: string) => {
        acceptQuest(this.progression, id);
        saveProgressState(this.progression);
        this.questUi?.render();
        return this.progression;
      },
      bumpQuest: (id: string, amount = 1) => {
        const def = this.quests?.quests.find((row) => row.id === id);
        const row = this.progression.quests.find((item) => item.id === id);
        if (def && row) {
          row.current = Math.min(def.required, row.current + amount);
          row.completed = row.current >= def.required;
        }
        saveProgressState(this.progression);
        return this.progression.quests.find((item) => item.id === id) ?? null;
      },
      turnInQuest: (id: string) => {
        if (!this.quests || !this.progressionCatalog || !this.meta) return null;
        const result = turnInQuest(this.progression, this.quests, this.progressionCatalog, this.meta.profile, id);
        this.meta.save();
        saveProgressState(this.progression);
        this.hub?.render();
        this.questUi?.render();
        return result;
      },
      addXp: (amount: number) => {
        if (!this.progressionCatalog) return this.progression;
        addXp(this.progression, this.progressionCatalog, amount);
        if (this.meta) {
          this.meta.profile.xp = this.progression.xp;
          this.meta.profile.level = this.progression.level;
          this.meta.save();
        }
        saveProgressState(this.progression);
        return this.progression;
      },
      unlockMaps: () => {
        if (!this.maps) return this.progression;
        this.progression.unlockedMaps = this.maps.maps.map((row) => row.id);
        this.progression.level = Math.max(this.progression.level, 14);
        saveProgressState(this.progression);
        this.questUi?.render();
        return this.progression;
      },
      selectMap: (id: string) => {
        this.progression.selectedMapId = id;
        saveProgressState(this.progression);
        return this.progression.selectedMapId;
      },
      loadMap: async (id: string) => {
        this.captureLockedMap = false;
        this.progression.selectedMapId = id;
        await this.applyRaidMap(id);
        return this.mapProbe();
      },
      mapProbe: () => this.mapProbe(),
      environment: () => this.environment?.probe() ?? null,
      ambience: () => this.environment?.ambience.probe() ?? null,
      proneGround: () => {
        const probe = this.soldier.probe();
        return { lowestY: probe.lowestY, stance: this.player.stance, posY: this.player.position.y };
      },
      hudProbe: () => ({
        fpsHidden: this.hud.fps.classList.contains("hidden"),
        hp: this.playerHp,
        armor: this.playerArmor,
        ammo: this.hud.ammo.textContent,
        weapon: this.hud.weapon.textContent,
        fireMode: this.hud.fireMode.textContent,
        interact: this.hud.interact.textContent,
        extract: document.getElementById("extract-hud")?.textContent ?? "",
        minimap: Boolean(document.getElementById("minimap-canvas")),
      }),
      settingsProbe: () => this.settings,
      saveProbe: () => {
        return import("./save").then((mod) => mod.probeOfflineSave());
      },
      persistSave: () => import("./save").then((mod) => mod.persistOfflineSave()),
      corruptSave: () => import("./save").then((mod) => {
        mod.corruptPrimarySave();
        return mod.probeOfflineSave();
      }),
      recoverSave: () => import("./save").then((mod) => mod.recoverOfflineSave()),
      ready: () => this.ready,
      qualityProbe: () => this.qualityRuntime.probe(this.renderer, this.rig),
      setQuality: (preset: "low" | "medium" | "high") => {
        this.settings.quality = preset;
        return this.qualityRuntime.apply(preset, this.world, this.renderer, this.rig, this.environment, this.ai);
      },
      settleAgain: () => {
        if (!this.extraction?.ledger && !this.extraction?.summary) return this.extraction?.summary ?? null;
        const backpack = this.inventory?.backpack;
        const secure = this.inventory?.secure;
        if (!backpack || !secure || !this.extraction) return this.extraction?.summary ?? null;
        return this.extraction.summary?.success
          ? this.extraction.settleExtract(backpack, secure)
          : this.extraction.settleDeath("repeat", backpack, secure);
      },
    };
    (window as Window & { __EZ_DATA__?: SharedGameData; __EZ_DEBUG__?: typeof api }).__EZ_DATA__ = this.sharedData ?? undefined;
    (window as Window & { __EZ_DEBUG__?: typeof api }).__EZ_DEBUG__ = api;
  }

  switchWeapon(id: string): void {
    this.gunsmith.weaponId = id;
    saveGunsmith(this.gunsmith);
    this.weapons?.switchTo(id, this.gunsmith.durability[id] ?? 100);
    this.viewmodel.applyWeaponId(id);
    this.viewmodel.setInspectStyle(this.weapons?.definition.inspectStyle ?? "ar_mag_chamber", id);
    this.applyGunsmith();
    this.weapons?.beginSwitch();
  }

  private applyGunsmith(): void {
    if (!this.weapons) return;
    this.weapons.applyAttachmentMods(computeMods(this.gunsmith, this.attachments));
    const skinId = this.gunsmith.skinByWeapon[this.gunsmith.weaponId] ?? "skin_standard";
    const skin = this.skins.find((row) => row.id === skinId) ?? this.skins[0];
    if (skin) this.viewmodel.applySkin(skin);
    this.renderGunsmith();
  }

  private bindGunsmithUi(): void {
    const weaponSelect = document.getElementById("gunsmith-weapon") as HTMLSelectElement | null;
    const attachSelect = document.getElementById("gunsmith-attach") as HTMLSelectElement | null;
    const skinSelect = document.getElementById("gunsmith-skin") as HTMLSelectElement | null;
    if (weaponSelect) {
      for (const id of ["m4a1", "ak74m", "mp5", "m24", "vector", "m870", "g17", "combat_knife"]) {
        const opt = document.createElement("option");
        opt.value = id;
        opt.textContent = id.toUpperCase();
        weaponSelect.appendChild(opt);
      }
      weaponSelect.addEventListener("change", () => this.switchWeapon(weaponSelect.value));
    }
    if (attachSelect) {
      for (const row of this.attachments) {
        const opt = document.createElement("option");
        opt.value = row.id;
        opt.textContent = `${row.displayNameZh} · ${row.slot}`;
        attachSelect.appendChild(opt);
      }
    }
    if (skinSelect) {
      for (const skin of this.skins) {
        const opt = document.createElement("option");
        opt.value = skin.id;
        opt.textContent = `${skin.displayNameZh} · ${skin.rarity}`;
        skinSelect.appendChild(opt);
      }
    }
    document.getElementById("btn-gunsmith-attach")?.addEventListener("click", () => {
      const id = attachSelect?.value;
      if (id) attachPart(this.gunsmith, this.attachments, id);
      this.applyGunsmith();
    });
    document.getElementById("btn-gunsmith-detach")?.addEventListener("click", () => {
      detachPart(this.gunsmith, "optic");
      this.applyGunsmith();
    });
    document.getElementById("btn-gunsmith-repair")?.addEventListener("click", () => {
      repairWeapon(this.gunsmith, this.gunsmith.weaponId, 40);
      this.weapons?.repair(40);
      this.renderGunsmith();
    });
    document.getElementById("btn-gunsmith-skin")?.addEventListener("click", () => {
      const id = skinSelect?.value;
      if (id) equipSkin(this.gunsmith, this.gunsmith.weaponId, id);
      this.applyGunsmith();
    });
    this.renderGunsmith();
  }

  private renderGunsmith(): void {
    const el = document.getElementById("gunsmith-stats");
    const gallery = document.getElementById("skin-gallery");
    const mods = computeMods(this.gunsmith, this.attachments);
    const dur = this.gunsmith.durability[this.gunsmith.weaponId] ?? 100;
    if (el) {
      el.textContent = `${this.gunsmith.weaponId.toUpperCase()} · DUR ${dur.toFixed(0)} · REC x${mods.recoilMul.toFixed(2)} · ADS x${mods.adsSpeedMul.toFixed(2)} · SPR x${mods.spreadMul.toFixed(2)} · SND x${mods.soundMul.toFixed(2)} · MAG +${mods.capacityBonus} · SKIN ${this.gunsmith.skinByWeapon[this.gunsmith.weaponId] ?? "skin_standard"}`;
    }
    if (gallery) {
      gallery.innerHTML = this.skins.map((skin) => {
        const unlocked = this.gunsmith.unlockedSkins.includes(skin.id);
        return `<div data-skin="${skin.id}">${skin.displayNameZh} · ${skin.rarity} · ${unlocked ? "已解锁" : "未解锁"} · ${skin.inspectFlourish}</div>`;
      }).join("");
    }
  }

  private mapProbe(): Record<string, unknown> {
    const map = this.maps ? getMap(this.maps, this.currentMapId) : null;
    let meshCount = 0;
    this.world.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) meshCount += 1;
    });
    return {
      id: this.currentMapId,
      layout: map?.layout ?? "",
      meshCount,
      colliderCount: this.world.colliders.length,
      fogDensity: this.world.fog.density,
      enemyIds: this.ai?.enemies.map((enemy) => enemy.def.id) ?? [],
      enemyCount: this.ai?.enemies.length ?? 0,
      signature: `${this.currentMapId}:${meshCount}:${this.world.colliders.length}:${this.world.fog.density.toFixed(3)}`,
    };
  }
}

const PROGRESS_KEY = "ez.progress.v1";

function loadProgressState(): ProgressionState {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return defaultProgression();
    return { ...defaultProgression(), ...JSON.parse(raw) as ProgressionState };
  } catch {
    return defaultProgression();
  }
}

function saveProgressState(state: ProgressionState): void {
  localStorage.setItem(PROGRESS_KEY, JSON.stringify(state));
  void import("./save").then((mod) => mod.persistOfflineSave()).catch(() => undefined);
}

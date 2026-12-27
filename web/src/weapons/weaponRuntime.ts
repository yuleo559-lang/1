import type { AmmoDefinition, SharedGameData, WeaponDefinition } from "../data/sharedData";
import { getAmmo, getWeapon } from "../data/sharedData";

export type WeaponState =
  | "Idle"
  | "Firing"
  | "TacticalReload"
  | "EmptyReload"
  | "Inspecting"
  | "Switching"
  | "Sprinting";

export type FireMode = "semi" | "auto";

export interface WeaponSnapshot {
  state: WeaponState;
  fireMode: FireMode;
  magazine: number;
  chambered: number;
  reserve: number;
  readyRounds: number;
  durability: number;
  weaponName: string;
  ammoLabel: string;
  ammoTier: number;
  lastHit: string;
  shotsFired: number;
}

export class WeaponRuntime {
  state: WeaponState = "Idle";
  fireMode: FireMode = "auto";
  magazine = 30;
  chambered = 1;
  reserve = 120;
  durability = 100;
  lastHit = "";
  shotsFired = 0;
  private cooldown = 0;
  private stateTimer = 0;
  private semiLatch = false;
  private weapon: WeaponDefinition;
  private ammo: AmmoDefinition;

  recoilMul = 1;
  adsSpeedMul = 1;
  spreadMul = 1;
  soundMul = 1;
  capacityBonus = 0;
  private readonly data: SharedGameData;

  constructor(data: SharedGameData) {
    this.data = data;
    this.weapon = getWeapon(data, "m4a1");
    this.ammo = getAmmo(data, this.weapon.defaultAmmoId);
    this.magazine = this.weapon.magCapacity;
    this.chambered = this.weapon.chamberCapacity > 0 ? 1 : 0;
    this.durability = this.weapon.durabilityMax;
    this.fireMode = this.weapon.fireModes.includes("auto") ? "auto" : "semi";
  }

  switchTo(id: string, durability?: number): void {
    this.weapon = getWeapon(this.data, id);
    this.ammo = getAmmo(this.data, this.weapon.defaultAmmoId);
    this.magazine = this.weapon.magCapacity + this.capacityBonus;
    this.chambered = this.weapon.chamberCapacity > 0 ? 1 : 0;
    this.durability = durability ?? this.weapon.durabilityMax;
    this.fireMode = this.weapon.fireModes.includes("auto") ? "auto" : "semi";
    this.state = "Idle";
  }

  applyAttachmentMods(mods: { recoilMul: number; adsSpeedMul: number; spreadMul: number; soundMul: number; capacityBonus: number }): void {
    this.recoilMul = mods.recoilMul;
    this.adsSpeedMul = mods.adsSpeedMul;
    this.spreadMul = mods.spreadMul;
    this.soundMul = mods.soundMul;
    this.capacityBonus = mods.capacityBonus;
    this.magazine = Math.min(this.magazine, this.weapon.magCapacity + this.capacityBonus);
  }

  repair(amount = 100): void {
    this.durability = Math.min(this.weapon.durabilityMax, this.durability + amount);
  }

  get definition(): WeaponDefinition {
    return this.weapon;
  }

  get ammoDef(): AmmoDefinition {
    return this.ammo;
  }

  snapshot(): WeaponSnapshot {
    return {
      state: this.state,
      fireMode: this.fireMode,
      magazine: this.magazine,
      chambered: this.chambered,
      reserve: this.reserve,
      readyRounds: this.magazine + this.chambered,
      durability: this.durability,
      weaponName: this.weapon.displayName,
      ammoLabel: this.ammo.displayName,
      ammoTier: this.ammo.tier,
      lastHit: this.lastHit,
      shotsFired: this.shotsFired,
    };
  }

  hudLine(perspective: string, ads: boolean): string {
    const chamber = this.chambered > 0 ? "+1" : "";
    const adsLabel = ads ? " · ADS" : "";
    const inspect = this.state === "Inspecting" ? " · INSPECT" : "";
    return `${this.weapon.displayName}  ${this.magazine}${chamber} / ${this.reserve}  · ${this.fireMode.toUpperCase()}  · ${this.ammo.displayName} · T${this.ammo.tier}  · DUR ${this.durability.toFixed(1)}  · ${perspective}${adsLabel}${inspect}`;
  }

  toggleFireMode(): void {
    if (!this.weapon.fireModes.includes("semi") || !this.weapon.fireModes.includes("auto")) return;
    this.fireMode = this.fireMode === "auto" ? "semi" : "auto";
  }

  beginInspect(): boolean {
    if (this.state === "TacticalReload" || this.state === "EmptyReload" || this.state === "Switching") return false;
    this.state = "Inspecting";
    this.stateTimer = this.weapon.inspectDurationSec;
    return true;
  }

  interruptInspect(): void {
    if (this.state === "Inspecting") {
      this.state = "Idle";
      this.stateTimer = 0;
    }
  }

  beginSwitch(): void {
    this.interruptInspect();
    this.state = "Switching";
    this.stateTimer = 0.28;
  }

  requestReload(): "tactical" | "empty" | null {
    if (this.state === "TacticalReload" || this.state === "EmptyReload" || this.state === "Switching") return null;
    if (this.reserve <= 0) return null;
    if (this.magazine >= this.weapon.magCapacity && this.chambered > 0) return null;
    this.interruptInspect();
    const empty = this.magazine <= 0 && this.chambered <= 0;
    this.state = empty ? "EmptyReload" : "TacticalReload";
    this.stateTimer = empty ? this.weapon.emptyReloadSec : this.weapon.tacticalReloadSec;
    return empty ? "empty" : "tactical";
  }

  update(
    dt: number,
    intent: { fireHeld: boolean; firePressed: boolean; sprinting: boolean; ads: boolean },
  ): "shot" | "dry" | "reload" | null {
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.stateTimer > 0) {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) this.finishTimedState();
    }

    if (intent.sprinting) {
      this.interruptInspect();
      if (this.state === "Idle" || this.state === "Firing" || this.state === "Sprinting") {
        this.state = "Sprinting";
      }
      this.semiLatch = false;
      return null;
    }
    if (this.state === "Sprinting") this.state = "Idle";

    if (this.state === "Inspecting" && (intent.firePressed || intent.ads || intent.fireHeld)) {
      this.interruptInspect();
    }

    if (this.state === "TacticalReload" || this.state === "EmptyReload" || this.state === "Switching" || this.state === "Inspecting") {
      return null;
    }

    const wantsShot = this.fireMode === "auto" ? intent.fireHeld : intent.firePressed || (intent.fireHeld && !this.semiLatch);
    if (!intent.fireHeld) this.semiLatch = false;
    if (!wantsShot) {
      if (this.state === "Firing") this.state = "Idle";
      return null;
    }
    if (this.fireMode === "semi") this.semiLatch = true;
    if (this.cooldown > 0) return null;

    if (this.chambered <= 0) {
      this.cooldown = 0.12;
      if (this.reserve > 0 || this.magazine > 0) {
        const kind = this.requestReload();
        return kind ? "reload" : "dry";
      }
      return "dry";
    }

    this.chambered = 0;
    if (this.magazine > 0) {
      this.magazine -= 1;
      this.chambered = 1;
    }
    this.durability = Math.max(0, this.durability - this.weapon.durabilityLossPerShot);
    this.shotsFired += 1;
    this.cooldown = 60 / Math.max(1, this.weapon.fireRateRpm);
    this.state = "Firing";
    return "shot";
  }

  currentSpread(ads: boolean, moving: boolean, stance: "stand" | "crouch" | "prone"): number {
    let spread = (ads ? this.weapon.adsSpreadDeg : this.weapon.hipSpreadDeg) * this.spreadMul;
    if (moving) spread *= ads ? 1.18 : 1.45;
    if (stance === "crouch") spread *= 0.78;
    if (stance === "prone") spread *= 0.62;
    return spread;
  }

  noteHit(text: string): void {
    this.lastHit = text;
  }

  private finishTimedState(): void {
    if (this.state === "TacticalReload") {
      const need = this.weapon.magCapacity - this.magazine;
      const take = Math.min(need, this.reserve);
      this.magazine += take;
      this.reserve -= take;
    } else if (this.state === "EmptyReload") {
      const need = this.weapon.magCapacity - this.magazine;
      const take = Math.min(need, this.reserve);
      this.magazine += take;
      this.reserve -= take;
      if (this.chambered <= 0 && this.magazine > 0) {
        this.magazine -= 1;
        this.chambered = 1;
      }
    }
    this.state = "Idle";
    this.stateTimer = 0;
  }
}

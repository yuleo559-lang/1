import { GridInventory } from "../inventory/grid";
import type { CatalogItem } from "../inventory/types";
import {
  alreadySettled,
  clearLedger,
  loadLedger,
  loadStash,
  markSettled,
  saveStash,
  stacksValue,
  writeLedgerAtomic,
} from "./stash";
import type { ExtractPoint, RaidLedger, RaidSummary, SavedStack, StashState } from "./types";

export class ExtractionSession {
  stash: StashState = loadStash();
  ledger: RaidLedger | null = loadLedger();
  points: ExtractPoint[] = [];
  raidTime = 0;
  heliSwitch = false;
  activePoint: ExtractPoint | null = null;
  countdown = 0;
  extracting = false;
  summary: RaidSummary | null = null;
  kills = 0;
  inRaid = false;

  constructor(private readonly valueOf: (id: string) => number) {}

  settleAbandonedRaid(): RaidSummary | null {
    const ledger = loadLedger();
    if (!ledger || ledger.settled) return null;
    return this.settleDeath("reload");
  }

  beginRaid(backpack: GridInventory, secure: GridInventory): void {
    this.stash = loadStash();
    const raidId = `raid_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
    this.ledger = {
      raidId,
      startedAt: Date.now(),
      settled: false,
      settlementId: null,
      broughtBackpack: snapshot(backpack),
      broughtSecure: snapshot(secure),
      broughtCredits: this.stash.credits,
      liveBackpack: snapshot(backpack),
      liveSecure: snapshot(secure),
    };
    writeLedgerAtomic(this.ledger);
    this.inRaid = true;
    this.raidTime = 0;
    this.summary = null;
    this.countdown = 0;
    this.extracting = false;
  }

  tick(dt: number, player: { x: number; z: number }, backpack: GridInventory, secure: GridInventory, alive: boolean): void {
    if (!this.inRaid) return;
    this.raidTime += dt;
    if (this.ledger && !this.ledger.settled) {
      this.ledger.liveBackpack = snapshot(backpack);
      this.ledger.liveSecure = snapshot(secure);
      writeLedgerAtomic(this.ledger);
    }
    if (!alive) {
      this.settleDeath("death", backpack, secure);
      return;
    }
    const here = this.points.find((point) => Math.hypot(player.x - point.x, player.z - point.z) <= point.radiusM) ?? null;
    const open = here ? this.isOpen(here) : false;
    if (!here || !open) {
      this.activePoint = here;
      this.countdown = 0;
      this.extracting = false;
      return;
    }
    if (!this.canPay(here, backpack, secure)) {
      this.activePoint = here;
      this.countdown = 0;
      this.extracting = false;
      return;
    }
    this.activePoint = here;
    this.extracting = true;
    this.countdown += dt;
    if (this.countdown >= here.countdownSec) {
      this.payCost(here, backpack, secure);
      this.settleExtract(backpack, secure);
    }
  }

  isOpen(point: ExtractPoint): boolean {
    if (point.kind !== "conditional") return true;
    return this.raidTime >= point.opensAfterSec || this.heliSwitch;
  }

  canPay(point: ExtractPoint, backpack: GridInventory, secure: GridInventory): boolean {
    if (point.kind !== "item_cost") return true;
    if (this.stash.credits >= (point.costCredits ?? 3000)) return true;
    const ids = point.costItemIds ?? [];
    return [...backpack.items, ...secure.items].some((item) => ids.includes(item.itemId));
  }

  settleExtract(backpack: GridInventory, secure: GridInventory): RaidSummary | null {
    if (!this.ledger || this.ledger.settled) return this.summary;
    const settlementId = `ok_${this.ledger.raidId}`;
    if (alreadySettled(settlementId)) return this.summary;
    const kept = [...snapshot(backpack), ...snapshot(secure)];
    this.stash.items = mergeStacks([...this.stash.items, ...snapshot(backpack)]);
    this.stash.secure = snapshot(secure);
    this.stash.xp += 120 + this.kills * 40;
    const summary: RaidSummary = {
      success: true,
      raidId: this.ledger.raidId,
      settlementId,
      lootValue: stacksValue(kept, this.valueOf),
      kills: this.kills,
      xp: 120 + this.kills * 40,
      kept,
      lost: [],
    };
    this.finish(settlementId, summary);
    return summary;
  }

  settleDeath(reason: string, backpack?: GridInventory, secure?: GridInventory): RaidSummary | null {
    const ledger = this.ledger ?? loadLedger();
    if (!ledger) return null;
    const settlementId = `dead_${ledger.raidId}`;
    if (ledger.settled || alreadySettled(settlementId)) {
      this.inRaid = false;
      return this.summary;
    }
    const kept = secure ? snapshot(secure) : (ledger.liveSecure?.length ? ledger.liveSecure : ledger.broughtSecure);
    const lost = backpack ? snapshot(backpack) : (ledger.liveBackpack?.length ? ledger.liveBackpack : ledger.broughtBackpack);
    this.stash.secure = kept;
    this.stash.items = [];
    const summary: RaidSummary = {
      success: false,
      raidId: ledger.raidId,
      settlementId,
      lootValue: stacksValue(kept, this.valueOf),
      kills: this.kills,
      xp: 0,
      kept,
      lost,
    };
    this.ledger = ledger;
    this.finish(settlementId, summary);
    void reason;
    return summary;
  }

  applySecureSize(id: StashState["secureSize"], secure: GridInventory): void {
    this.stash.secureSize = id;
    const size = id === "secure_3x4" ? { columns: 3, rows: 4 } : id === "secure_3x3" ? { columns: 3, rows: 3 } : { columns: 2, rows: 2 };
    secure.resize(size);
    saveStash(this.stash);
  }

  private payCost(point: ExtractPoint, backpack: GridInventory, secure: GridInventory): void {
    if (point.kind !== "item_cost") return;
    const ids = point.costItemIds ?? [];
    const fromSecure = secure.items.find((item) => ids.includes(item.itemId));
    const fromBag = backpack.items.find((item) => ids.includes(item.itemId));
    if (fromSecure) {
      secure.remove(fromSecure.uid);
      return;
    }
    if (fromBag) {
      backpack.remove(fromBag.uid);
      return;
    }
    this.stash.credits = Math.max(0, this.stash.credits - (point.costCredits ?? 3000));
  }

  private finish(settlementId: string, summary: RaidSummary): void {
    markSettled(settlementId);
    if (this.ledger) {
      this.ledger.settled = true;
      this.ledger.settlementId = settlementId;
      writeLedgerAtomic(this.ledger);
    }
    saveStash(this.stash);
    clearLedger();
    this.summary = summary;
    this.inRaid = false;
    this.extracting = false;
    this.countdown = 0;
  }
}

function snapshot(grid: GridInventory): SavedStack[] {
  return grid.items.map((item) => ({ itemId: item.itemId, count: item.count, rotated: item.rotated }));
}

function mergeStacks(rows: SavedStack[]): SavedStack[] {
  const out: SavedStack[] = [];
  for (const row of rows) {
    const existing = out.find((item) => item.itemId === row.itemId);
    if (existing) existing.count += row.count;
    else out.push({ ...row });
  }
  return out;
}

export function fillGrid(grid: GridInventory, stacks: SavedStack[], catalog: Map<string, CatalogItem>): void {
  grid.clear();
  void catalog;
  for (const stack of stacks) grid.tryAdd(stack.itemId, stack.count, Boolean(stack.rotated));
}

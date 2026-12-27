import { GridInventory } from "../inventory/grid";
import type { CatalogItem, GridStack } from "../inventory/types";
import { loadStash, saveStash } from "../extraction/stash";
import type { SavedStack, StashState } from "../extraction/types";
import { loadEquipmentCatalog, loadTraderCatalog } from "./data";
import { computeLoadoutStats, defaultLoadout } from "./loadout";
import { refreshTraderStock, seedTraders } from "./traders";
import type { EquipmentCatalog, MetaProfile, TraderCatalog } from "./types";

const META_KEY = "ez.meta.v1";

export class MetaSession {
  equipment!: EquipmentCatalog;
  traders!: TraderCatalog;
  profile!: MetaProfile;
  stashGrid!: GridInventory;
  catalog: Map<string, CatalogItem>;

  constructor(catalog: Map<string, CatalogItem>) {
    this.catalog = catalog;
  }

  async load(): Promise<void> {
    this.equipment = await loadEquipmentCatalog();
    this.traders = await loadTraderCatalog();
    this.profile = loadMetaProfile(this.traders, this.equipment);
    this.rebuildGrid();
    this.syncLegacyStash();
  }

  rebuildGrid(): void {
    this.stashGrid = new GridInventory(this.profile.stashColumns, this.profile.stashRows, this.catalog);
    for (const item of this.profile.stashGrid) {
      this.stashGrid.items.push({ ...item });
    }
    if (this.stashGrid.items.length === 0) {
      const legacy = loadStash();
      for (const stack of legacy.items) this.stashGrid.tryAdd(stack.itemId, stack.count, Boolean(stack.rotated));
    }
    this.persistGrid();
  }

  persistGrid(): void {
    this.profile.stashGrid = this.stashGrid.snapshot();
    this.save();
  }

  save(): void {
    localStorage.setItem(META_KEY, JSON.stringify(this.profile));
    this.syncLegacyStash();
    void import("../save").then((mod) => mod.persistOfflineSave()).catch(() => undefined);
  }

  syncLegacyStash(): void {
    const stash = loadStash();
    stash.credits = this.profile.credits;
    stash.xp = this.profile.xp;
    stash.items = this.stashGrid.items.map((item) => ({ itemId: item.itemId, count: item.count, rotated: item.rotated }));
    const stats = computeLoadoutStats(this.profile.loadout, this.equipment);
    stash.backpackId = stats.backpackId;
    stash.secureSize = stats.secureSize;
    saveStash(stash);
  }

  pullLegacyStash(): void {
    const stash = loadStash();
    this.profile.credits = stash.credits;
    this.profile.xp = stash.xp;
    this.stashGrid.clear();
    for (const stack of stash.items) this.stashGrid.tryAdd(stack.itemId, stack.count, Boolean(stack.rotated));
    this.persistGrid();
  }

  expandStash(): boolean {
    const rules = this.equipment.stash;
    if (this.profile.stashRows >= rules.maxRows) return false;
    if (this.profile.credits < rules.expandCostCredits) return false;
    this.profile.credits -= rules.expandCostCredits;
    this.profile.stashRows = Math.min(rules.maxRows, this.profile.stashRows + rules.expandRowsPerPurchase);
    this.stashGrid.resize({ columns: this.profile.stashColumns, rows: this.profile.stashRows });
    this.profile.log.unshift({
      at: Date.now(),
      traderId: "stash",
      kind: "expand",
      creditsDelta: -rules.expandCostCredits,
      note: `仓库扩容至 ${this.profile.stashColumns}×${this.profile.stashRows}`,
    });
    this.persistGrid();
    return true;
  }

  visibleItems(): GridStack[] {
    const filter = this.profile.filter;
    const search = this.profile.search.trim().toLowerCase();
    return this.stashGrid.items.filter((item) => {
      const def = this.stashGrid.def(item.itemId);
      if (filter && filter !== "all" && def.category !== filter) return false;
      if (!search) return true;
      return def.name.toLowerCase().includes(search) || def.nameZh.toLowerCase().includes(search) || item.itemId.toLowerCase().includes(search);
    });
  }

  tickTraders(now = Date.now()): void {
    const interval = this.traders.refreshIntervalSec * 1000;
    for (const trader of this.profile.traders) {
      if (now - trader.lastRefresh >= interval) {
        refreshTraderStock(trader, this.traders, this.profile.level);
        trader.lastRefresh = now;
        this.profile.log.unshift({
          at: now,
          traderId: trader.id,
          kind: "refresh",
          creditsDelta: 0,
          note: "商人库存已刷新",
        });
      }
    }
    this.save();
  }
}

export function loadMetaProfile(traders: TraderCatalog, equipment: EquipmentCatalog): MetaProfile {
  const legacy = loadStash();
  try {
    const raw = localStorage.getItem(META_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as MetaProfile;
      if (parsed?.stashGrid && parsed.loadout) {
        parsed.credits = legacy.credits;
        parsed.xp = legacy.xp;
        parsed.level = parsed.level || 1;
        parsed.traders = parsed.traders?.length ? parsed.traders : seedTraders(traders);
        return parsed;
      }
    }
  } catch {
    /* fall through */
  }
  return {
    credits: legacy.credits,
    xp: legacy.xp,
    level: 1,
    stashColumns: equipment.stash.columns,
    stashRows: equipment.stash.rows,
    stashGrid: [],
    loadout: defaultLoadout(),
    traders: seedTraders(traders),
    log: [],
    selectedTraderId: "weapons",
    filter: "all",
    search: "",
  };
}

export function stacksFromGrid(items: GridStack[]): SavedStack[] {
  return items.map((item) => ({ itemId: item.itemId, count: item.count, rotated: item.rotated }));
}

export function applyLegacyItems(stash: StashState, items: SavedStack[]): void {
  stash.items = items;
  saveStash(stash);
}

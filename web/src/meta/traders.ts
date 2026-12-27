import type { CatalogItem } from "../inventory/types";
import type { MetaProfile, TraderCatalog, TraderDef, TraderRuntime, TransactionLogEntry } from "./types";
import type { GridInventory } from "../inventory/grid";

export function seedTraders(catalog: TraderCatalog): TraderRuntime[] {
  return catalog.traders.map((trader) => ({
    id: trader.id,
    level: 1,
    reputation: 0.05,
    spend: 0,
    lastRefresh: Date.now(),
    stock: trader.stock.filter((row) => row.traderLevel <= 1).map((row) => ({
      itemId: row.itemId,
      remaining: row.quantity,
      price: row.price,
      traderLevel: row.traderLevel,
    })),
  }));
}

export function traderDef(catalog: TraderCatalog, id: string): TraderDef {
  return catalog.traders.find((row) => row.id === id) ?? catalog.traders[0];
}

export function refreshTraderStock(runtime: TraderRuntime, catalog: TraderCatalog, playerLevel: number): void {
  const def = traderDef(catalog, runtime.id);
  runtime.level = resolveTraderLevel(def, runtime, playerLevel);
  runtime.stock = def.stock
    .filter((row) => row.traderLevel <= runtime.level)
    .map((row) => ({
      itemId: row.itemId,
      remaining: row.quantity,
      price: row.price,
      traderLevel: row.traderLevel,
    }));
}

export function resolveTraderLevel(def: TraderDef, runtime: TraderRuntime, playerLevel: number): number {
  let level = 1;
  for (const row of def.levels) {
    if (playerLevel >= row.unlockPlayerLevel && runtime.reputation >= row.unlockReputation && runtime.spend >= row.unlockSpend) {
      level = row.level;
    }
  }
  return level;
}

export function buyPrice(def: TraderDef, runtime: TraderRuntime, base: number): number {
  const tier = def.levels.find((row) => row.level === runtime.level) ?? def.levels[0];
  return Math.max(1, Math.round(base * def.buyMultiplier * (tier?.buyMultiplier ?? 1)));
}

export function sellPrice(def: TraderDef, runtime: TraderRuntime, item: CatalogItem): number {
  const tier = def.levels.find((row) => row.level === runtime.level) ?? def.levels[0];
  return Math.max(1, Math.round(item.sellPrice * (tier?.sellMultiplier ?? def.sellMultiplier)));
}

export function buyFromTrader(
  profile: MetaProfile,
  catalog: TraderCatalog,
  stash: GridInventory,
  traderId: string,
  itemId: string,
): { ok: boolean; reason?: string } {
  const runtime = profile.traders.find((row) => row.id === traderId);
  const def = traderDef(catalog, traderId);
  if (!runtime) return { ok: false, reason: "missing trader" };
  const offer = runtime.stock.find((row) => row.itemId === itemId);
  if (!offer || offer.remaining <= 0) return { ok: false, reason: "out of stock" };
  const price = buyPrice(def, runtime, offer.price);
  if (profile.credits < price) return { ok: false, reason: "credits" };
  const added = stash.tryAdd(itemId, 1);
  if (!added) return { ok: false, reason: "stash full" };
  profile.credits -= price;
  offer.remaining -= 1;
  runtime.spend += price;
  runtime.reputation = Math.min(1, runtime.reputation + 0.01);
  runtime.level = resolveTraderLevel(def, runtime, profile.level);
  pushLog(profile, {
    at: Date.now(),
    traderId,
    kind: "buy",
    itemId,
    count: 1,
    creditsDelta: -price,
    note: `购入 ${itemId} -${price}`,
  });
  return { ok: true };
}

export function sellToTrader(
  profile: MetaProfile,
  catalog: TraderCatalog,
  stash: GridInventory,
  traderId: string,
  uid: string,
): { ok: boolean; reason?: string } {
  const runtime = profile.traders.find((row) => row.id === traderId);
  const def = traderDef(catalog, traderId);
  const item = stash.get(uid);
  if (!runtime || !item) return { ok: false, reason: "missing item" };
  const value = sellPrice(def, runtime, stash.def(item.itemId)) * item.count;
  stash.remove(uid);
  profile.credits += value;
  runtime.spend += Math.round(value * 0.25);
  runtime.reputation = Math.min(1, runtime.reputation + 0.008);
  runtime.level = resolveTraderLevel(def, runtime, profile.level);
  pushLog(profile, {
    at: Date.now(),
    traderId,
    kind: "sell",
    itemId: item.itemId,
    count: item.count,
    creditsDelta: value,
    note: `出售 ${item.itemId} +${value}`,
  });
  return { ok: true };
}

function pushLog(profile: MetaProfile, entry: TransactionLogEntry): void {
  profile.log.unshift(entry);
  profile.log = profile.log.slice(0, 40);
}

import type { CatalogItem, ItemCategory, ItemRarity } from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function asString(value: unknown, fallback: string): string {
  return typeof value === "string" && value.length > 0 ? value : fallback;
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

const CATEGORIES: ItemCategory[] = [
  "weapon", "ammo", "armor", "medical", "food_water", "attachment", "material", "valuable", "quest",
];
const RARITIES: ItemRarity[] = ["common", "uncommon", "rare", "epic", "legendary"];

export function parseCatalogItem(raw: unknown): CatalogItem | null {
  if (!isRecord(raw)) return null;
  const id = asString(raw.id, "");
  if (!id) return null;
  const category = asString(raw.category, "material") as ItemCategory;
  const rarity = asString(raw.rarity, "common") as ItemRarity;
  return {
    id,
    name: asString(raw.name, asString(raw.displayName, id)),
    nameZh: asString(raw.nameZh, asString(raw.displayName, id)),
    icon: asString(raw.icon, "icon_generic"),
    modelId: asString(raw.modelId, "crate"),
    rarity: RARITIES.includes(rarity) ? rarity : "common",
    weightKg: Math.max(0, asNumber(raw.weightKg, 0.1)),
    gridW: Math.max(1, asNumber(raw.gridW, asNumber(raw.width, 1))),
    gridH: Math.max(1, asNumber(raw.gridH, asNumber(raw.height, 1))),
    baseValue: Math.max(0, asNumber(raw.baseValue, 0)),
    category: CATEGORIES.includes(category) ? category : "material",
    maxStack: Math.max(1, asNumber(raw.maxStack, asNumber(raw.stackMax, 1))),
    sellPrice: Math.max(0, asNumber(raw.sellPrice, asNumber(raw.baseValue, 0))),
    usageEffect: asString(raw.usageEffect, "none"),
  };
}

export async function loadItemCatalog(): Promise<CatalogItem[]> {
  const response = await fetch("./data/items.json");
  if (!response.ok) throw new Error(`items.json HTTP ${response.status}`);
  const raw = await response.json() as { items?: unknown[] };
  return (raw.items ?? []).map(parseCatalogItem).filter((item): item is CatalogItem => item !== null);
}

export function itemMap(items: CatalogItem[]): Map<string, CatalogItem> {
  return new Map(items.map((item) => [item.id, item]));
}

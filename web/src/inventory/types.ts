export type ItemCategory =
  | "weapon"
  | "ammo"
  | "armor"
  | "medical"
  | "food_water"
  | "attachment"
  | "material"
  | "valuable"
  | "quest";

export type ItemRarity = "common" | "uncommon" | "rare" | "epic" | "legendary";

export interface CatalogItem {
  id: string;
  name: string;
  nameZh: string;
  icon: string;
  modelId: string;
  rarity: ItemRarity;
  weightKg: number;
  gridW: number;
  gridH: number;
  baseValue: number;
  category: ItemCategory;
  maxStack: number;
  sellPrice: number;
  usageEffect: string;
}

export interface GridStack {
  uid: string;
  itemId: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotated: boolean;
  count: number;
}

export interface GridSize {
  columns: number;
  rows: number;
}

export type GridId = "backpack" | "container" | "secure" | "stash" | "quick";

export interface DragPayload {
  from: GridId;
  uid: string;
}

export const RARITY_COLOR: Record<ItemRarity, string> = {
  common: "#9aa38c",
  uncommon: "#6fbf73",
  rare: "#4d8dff",
  epic: "#b56bff",
  legendary: "#e0b341",
};

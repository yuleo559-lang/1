import type { GridStack } from "../inventory/types";

export type EquipSlotId =
  | "primary"
  | "secondary"
  | "melee"
  | "helmet"
  | "armor"
  | "backpack"
  | "rig"
  | "secure"
  | "quickMeds";

export interface EquipSlotDef {
  id: EquipSlotId;
  displayName: string;
  displayNameZh: string;
  accepts: string[];
  usageEffects: string[];
  itemIds: string[];
}

export interface EquipmentCatalog {
  slots: EquipSlotDef[];
  stats: {
    helmets: Array<{ itemId: string; tier: number; armorHp: number; ricochet: number; hearingMul: number }>;
    armors: Array<{ itemId: string; tier: number; armorHp: number; movePenalty: number }>;
    backpacks: Array<{ itemId: string; backpackId: string; columns: number; rows: number; maxWeightKg: number }>;
    rigs: Array<{ itemId: string; slots: number; columns: number; rows: number }>;
    secures: Array<{ itemId: string; secureSize: "secure_2x2" | "secure_3x3" | "secure_3x4"; columns: number; rows: number }>;
  };
  stash: {
    columns: number;
    rows: number;
    maxRows: number;
    expandCostCredits: number;
    expandRowsPerPurchase: number;
    expandLevelGates: number[];
  };
}

export interface TraderLevelDef {
  level: number;
  unlockPlayerLevel: number;
  unlockReputation: number;
  unlockSpend: number;
  buyMultiplier: number;
  sellMultiplier: number;
}

export interface TraderStockDef {
  itemId: string;
  traderLevel: number;
  price: number;
  quantity: number;
  loyaltyMin: number;
}

export interface TraderDef {
  id: string;
  displayName: string;
  displayNameZh: string;
  specialty: string;
  buyMultiplier: number;
  sellMultiplier: number;
  levels: TraderLevelDef[];
  stock: TraderStockDef[];
}

export interface TraderCatalog {
  currency: string;
  refreshIntervalSec: number;
  traders: TraderDef[];
}

export interface TraderRuntime {
  id: string;
  level: number;
  reputation: number;
  spend: number;
  lastRefresh: number;
  stock: Array<{ itemId: string; remaining: number; price: number; traderLevel: number }>;
}

export interface TransactionLogEntry {
  at: number;
  traderId: string;
  kind: "buy" | "sell" | "refresh" | "expand";
  itemId?: string;
  count?: number;
  creditsDelta: number;
  note: string;
}

export interface LoadoutState {
  primary: string | null;
  secondary: string | null;
  melee: string | null;
  helmet: string | null;
  armor: string | null;
  backpack: string | null;
  rig: string | null;
  secure: string | null;
  quickMeds: string | null;
}

export interface LoadoutStats {
  helmetTier: number;
  armorTier: number;
  armorHp: number;
  helmetHp: number;
  backpackId: string;
  backpackColumns: number;
  backpackRows: number;
  maxWeightKg: number;
  rigSlots: number;
  secureSize: "secure_2x2" | "secure_3x3" | "secure_3x4";
  primaryWeaponId: string;
  secondaryWeaponId: string;
  meleeWeaponId: string;
  movePenalty: number;
}

export interface MetaProfile {
  credits: number;
  xp: number;
  level: number;
  stashColumns: number;
  stashRows: number;
  stashGrid: GridStack[];
  loadout: LoadoutState;
  traders: TraderRuntime[];
  log: TransactionLogEntry[];
  selectedTraderId: string;
  filter: string;
  search: string;
}

export const EMPTY_LOADOUT: LoadoutState = {
  primary: "weapon_m4a1",
  secondary: "weapon_g17",
  melee: "weapon_combat_knife",
  helmet: "helmet_ssh68",
  armor: "armor_scav_vest",
  backpack: "backpack_tactical",
  rig: "rig_scav",
  secure: "secure_2x2",
  quickMeds: "bandage_army",
};

export const SLOT_ORDER: EquipSlotId[] = [
  "primary",
  "secondary",
  "melee",
  "helmet",
  "armor",
  "backpack",
  "rig",
  "secure",
  "quickMeds",
];

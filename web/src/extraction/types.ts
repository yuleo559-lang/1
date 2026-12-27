export interface SavedStack {
  itemId: string;
  count: number;
  rotated?: boolean;
}

export interface StashState {
  credits: number;
  xp: number;
  secureSize: "secure_2x2" | "secure_3x3" | "secure_3x4";
  backpackId: string;
  items: SavedStack[];
  secure: SavedStack[];
}

export interface RaidLedger {
  raidId: string;
  startedAt: number;
  settled: boolean;
  settlementId: string | null;
  broughtBackpack: SavedStack[];
  broughtSecure: SavedStack[];
  broughtCredits: number;
  liveBackpack: SavedStack[];
  liveSecure: SavedStack[];
}

export interface ExtractPoint {
  id: string;
  displayName: string;
  displayNameZh: string;
  kind: "timed" | "conditional" | "item_cost";
  x: number;
  z: number;
  radiusM: number;
  countdownSec: number;
  opensAfterSec: number;
  costCredits?: number;
  costItemIds?: string[];
}

export interface RaidSummary {
  success: boolean;
  raidId: string;
  settlementId: string;
  lootValue: number;
  kills: number;
  xp: number;
  kept: SavedStack[];
  lost: SavedStack[];
}

export type QuestType =
  | "kill_enemies"
  | "search_items"
  | "collect_materials"
  | "extract_safely"
  | "visit_zone"
  | "find_rare_loot"
  | "weapon_kills";

export interface QuestDef {
  id: string;
  type: QuestType;
  displayName: string;
  displayNameZh: string;
  traderId: string;
  targetEnemyIds?: string[];
  targetItemIds?: string[];
  weaponId?: string;
  mapId?: string;
  zone?: { x: number; z: number; radiusM: number };
  required: number;
  rewards: {
    xp: number;
    credits: number;
    traderRep: Record<string, number>;
    unlocks: string[];
  };
}

export interface QuestCatalog {
  quests: QuestDef[];
}

export interface QuestProgress {
  id: string;
  accepted: boolean;
  current: number;
  completed: boolean;
  turnedIn: boolean;
}

export interface SkillDef {
  id: "strength" | "endurance" | "searchSpeed" | "recoilControl";
  displayName: string;
  displayNameZh: string;
  maxLevel: number;
  effectPerLevel: number;
  stat: string;
}

export interface ProgressionCatalog {
  maxLevel: number;
  xpCurve: number[];
  skills: SkillDef[];
  unlocks: {
    stashRows: Array<{ rows: number; level: number }>;
    traders: Array<{ traderId: string; level: number }>;
    gear: Array<{ itemId: string; level: number }>;
    maps: Array<{ mapId: string; level: number }>;
  };
}

export interface SkillState {
  strength: number;
  endurance: number;
  searchSpeed: number;
  recoilControl: number;
}

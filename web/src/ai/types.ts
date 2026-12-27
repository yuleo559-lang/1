import type * as THREE from "three";
import type { SoldierAvatar } from "../soldier";

export type AiDifficulty = "easy" | "normal" | "hard" | "elite";

export type AiState =
  | "PATROL"
  | "SUSPICIOUS"
  | "ALERT_SEARCH"
  | "COMBAT_COVER"
  | "FLANK_PUSH"
  | "INJURED"
  | "DEAD";

export interface DistanceTickTier {
  maxDistanceM: number;
  tickHz: number;
}

export interface AiFactionRoster {
  id: string;
  displayName: string;
  displayNameZh: string;
  tint: [number, number, number];
  defaultLootTableId: string;
}

export interface AiEnemyDefinition {
  id: string;
  displayName: string;
  displayNameZh: string;
  factionId: string;
  difficulty: AiDifficulty;
  hp: number;
  armorTier: number;
  helmetTier: number;
  weaponId: string;
  visionRangeM: number;
  visionFovDeg: number;
  hearingRadiusM: number;
  reactionSec: number;
  burstAccuracy: number;
  coverPreference: number;
  aggression: number;
  lootDropTableId: string;
}

export interface AiLootEntry {
  itemId: string;
  weight: number;
  min: number;
  max: number;
}

export interface AiLootTable {
  id: string;
  rolls: number;
  entries: AiLootEntry[];
}

export interface AiRosterData {
  mapDifficulty: AiDifficulty;
  activeDeployCount: Record<AiDifficulty, number>;
  distanceTickTiers: DistanceTickTier[];
  factions: AiFactionRoster[];
  enemies: AiEnemyDefinition[];
  deployments: Record<AiDifficulty, string[]>;
  lootTables: AiLootTable[];
}

export interface CoverPoint {
  id: string;
  position: THREE.Vector3;
  peek: THREE.Vector3;
}

export interface LootDropItem {
  itemId: string;
  count: number;
}

export interface SearchableCorpse {
  id: string;
  enemyId: string;
  position: THREE.Vector3;
  items: LootDropItem[];
  searched: boolean;
  mesh: THREE.Object3D;
}

export interface HostileSoldier {
  id: string;
  def: AiEnemyDefinition;
  faction: AiFactionRoster;
  avatar: SoldierAvatar;
  hp: number;
  maxHp: number;
  armorHp: number;
  helmetHp: number;
  alive: boolean;
  state: AiState;
  fireCooldown: number;
  reactionLeft: number;
  home: THREE.Vector3;
  cover: THREE.Vector3;
  peek: THREE.Vector3;
  waypoints: THREE.Vector3[];
  waypointIndex: number;
  patrolT: number;
  lastKnown: THREE.Vector3 | null;
  searchTimer: number;
  alertness: number;
  tickAccum: number;
  heardGunshot: boolean;
  healthBar: THREE.Sprite;
  corpse: SearchableCorpse | null;
  yaw: number;
}

export interface AiTickResult {
  playerDamage: number;
  firedFrom: THREE.Vector3 | null;
  detected: boolean;
  heard: boolean;
  inCover: boolean;
  corpses: number;
}

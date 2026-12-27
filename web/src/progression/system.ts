import type { MetaProfile } from "../meta/types";
import type { ProgressionCatalog, QuestCatalog, QuestDef, QuestProgress, SkillState } from "./types";

export interface ProgressionState {
  level: number;
  xp: number;
  skills: SkillState;
  quests: QuestProgress[];
  selectedMapId: string;
  unlockedMaps: string[];
}

export async function loadQuestCatalog(): Promise<QuestCatalog> {
  const response = await fetch("./data/quests.json");
  if (!response.ok) throw new Error(`quests.json HTTP ${response.status}`);
  return await response.json() as QuestCatalog;
}

export async function loadProgressionCatalog(): Promise<ProgressionCatalog> {
  const response = await fetch("./data/progression.json");
  if (!response.ok) throw new Error(`progression.json HTTP ${response.status}`);
  return await response.json() as ProgressionCatalog;
}

export function defaultProgression(): ProgressionState {
  return {
    level: 1,
    xp: 0,
    skills: { strength: 1, endurance: 1, searchSpeed: 1, recoilControl: 1 },
    quests: [],
    selectedMapId: "forest_outskirts",
    unlockedMaps: ["forest_outskirts"],
  };
}

export function levelFromXp(xp: number, curve: number[]): number {
  let level = 1;
  for (let i = 1; i < curve.length; i += 1) {
    if (xp >= curve[i]) level = i;
  }
  return Math.max(1, level);
}

export function addXp(state: ProgressionState, catalog: ProgressionCatalog, amount: number): ProgressionState {
  state.xp += Math.max(0, amount);
  state.level = Math.min(catalog.maxLevel, levelFromXp(state.xp, catalog.xpCurve));
  for (const row of catalog.unlocks.maps) {
    if (state.level >= row.level && !state.unlockedMaps.includes(row.mapId)) state.unlockedMaps.push(row.mapId);
  }
  return state;
}

export function acceptQuest(state: ProgressionState, questId: string): boolean {
  const existing = state.quests.find((row) => row.id === questId);
  if (existing) {
    existing.accepted = true;
    return true;
  }
  state.quests.push({ id: questId, accepted: true, current: 0, completed: false, turnedIn: false });
  return true;
}

export function bumpQuest(state: ProgressionState, catalog: QuestCatalog, questId: string, amount = 1): void {
  const def = catalog.quests.find((row) => row.id === questId);
  const row = state.quests.find((item) => item.id === questId);
  if (!def || !row || !row.accepted || row.turnedIn) return;
  row.current = Math.min(def.required, row.current + amount);
  row.completed = row.current >= def.required;
}

export function noteKill(state: ProgressionState, catalog: QuestCatalog, enemyId: string, weaponId: string): void {
  for (const def of catalog.quests) {
    if (!state.quests.some((row) => row.id === def.id && row.accepted)) continue;
    if (def.type === "kill_enemies" && (!def.targetEnemyIds?.length || def.targetEnemyIds.includes(enemyId) || def.targetEnemyIds.some((id) => enemyId.startsWith(id)))) {
      bumpQuest(state, catalog, def.id, 1);
    }
    if (def.type === "weapon_kills" && def.weaponId === weaponId) bumpQuest(state, catalog, def.id, 1);
  }
}

export function noteItems(state: ProgressionState, catalog: QuestCatalog, itemIds: string[]): void {
  for (const def of catalog.quests) {
    if (def.type !== "search_items" && def.type !== "collect_materials" && def.type !== "find_rare_loot") continue;
    const hits = itemIds.filter((id) => def.targetItemIds?.includes(id)).length;
    if (hits > 0) bumpQuest(state, catalog, def.id, hits);
  }
}

export function noteVisit(state: ProgressionState, catalog: QuestCatalog, mapId: string, x: number, z: number): void {
  for (const def of catalog.quests) {
    if (def.type !== "visit_zone" || !def.zone) continue;
    if (def.mapId && def.mapId !== mapId) continue;
    if (Math.hypot(x - def.zone.x, z - def.zone.z) <= def.zone.radiusM) bumpQuest(state, catalog, def.id, 1);
  }
}

export function noteExtract(state: ProgressionState, catalog: QuestCatalog): void {
  for (const def of catalog.quests) {
    if (def.type === "extract_safely") bumpQuest(state, catalog, def.id, 1);
  }
}

export function turnInQuest(
  state: ProgressionState,
  quests: QuestCatalog,
  progression: ProgressionCatalog,
  profile: MetaProfile,
  questId: string,
): { ok: boolean; rewards?: QuestDef["rewards"] } {
  const def = quests.quests.find((row) => row.id === questId);
  const row = state.quests.find((item) => item.id === questId);
  if (!def || !row || !row.completed || row.turnedIn) return { ok: false };
  row.turnedIn = true;
  profile.credits += def.rewards.credits;
  addXp(state, progression, def.rewards.xp);
  profile.xp = state.xp;
  profile.level = state.level;
  for (const [traderId, amount] of Object.entries(def.rewards.traderRep)) {
    const trader = profile.traders.find((item) => item.id === traderId);
    if (trader) trader.reputation = Math.min(1, trader.reputation + amount);
  }
  for (const unlock of def.rewards.unlocks) {
    if (unlock.startsWith("map_") && !state.unlockedMaps.includes(unlock.replace("map_", ""))) {
      state.unlockedMaps.push(unlock.replace("map_", ""));
    }
  }
  return { ok: true, rewards: def.rewards };
}

export function carryBonus(skills: SkillState, catalog: ProgressionCatalog): number {
  const def = catalog.skills.find((row) => row.id === "strength");
  return (skills.strength - 1) * (def?.effectPerLevel ?? 1.6);
}

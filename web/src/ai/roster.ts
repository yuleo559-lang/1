import type {
  AiDifficulty,
  AiEnemyDefinition,
  AiFactionRoster,
  AiLootTable,
  AiRosterData,
  DistanceTickTier,
} from "./types";

const DEFAULT_TICKS: DistanceTickTier[] = [
  { maxDistanceM: 28, tickHz: 24 },
  { maxDistanceM: 55, tickHz: 12 },
  { maxDistanceM: 90, tickHz: 5 },
  { maxDistanceM: 999, tickHz: 2 },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function asString(value: unknown, fallback: string): string {
  return typeof value === "string" && value.length > 0 ? value : fallback;
}

async function fetchJson(path: string): Promise<unknown> {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path} HTTP ${response.status}`);
  return response.json() as Promise<unknown>;
}

function parseEnemy(raw: unknown): AiEnemyDefinition | null {
  if (!isRecord(raw)) return null;
  const id = asString(raw.id, "");
  if (!id) return null;
  const difficulty = asString(raw.difficulty, "normal") as AiDifficulty;
  return {
    id,
    displayName: asString(raw.displayName, id),
    displayNameZh: asString(raw.displayNameZh, id),
    factionId: asString(raw.factionId, "scav_raiders"),
    difficulty: difficulty === "easy" || difficulty === "hard" || difficulty === "elite" ? difficulty : "normal",
    hp: Math.max(1, asNumber(raw.hp, 80)),
    armorTier: Math.max(0, Math.min(6, asNumber(raw.armorTier, 1))),
    helmetTier: Math.max(0, Math.min(6, asNumber(raw.helmetTier, 0))),
    weaponId: asString(raw.weaponId, "m4a1"),
    visionRangeM: Math.max(4, asNumber(raw.visionRangeM, 36)),
    visionFovDeg: Math.max(30, asNumber(raw.visionFovDeg, 80)),
    hearingRadiusM: Math.max(4, asNumber(raw.hearingRadiusM, 28)),
    reactionSec: Math.max(0.05, asNumber(raw.reactionSec, 0.4)),
    burstAccuracy: Math.max(0.05, Math.min(0.95, asNumber(raw.burstAccuracy, 0.45))),
    coverPreference: Math.max(0, Math.min(1, asNumber(raw.coverPreference, 0.6))),
    aggression: Math.max(0, Math.min(1, asNumber(raw.aggression, 0.5))),
    lootDropTableId: asString(raw.lootDropTableId, "ai_scav"),
  };
}

export async function loadAiRoster(): Promise<AiRosterData> {
  const [enemiesRaw, lootRaw] = await Promise.all([
    fetchJson("./data/ai_enemies.json"),
    fetchJson("./data/ai_loot_tables.json"),
  ]);
  if (!isRecord(enemiesRaw) || !Array.isArray(enemiesRaw.enemies)) {
    throw new Error("ai_enemies.json missing enemies");
  }
  const enemies = enemiesRaw.enemies.map(parseEnemy).filter((row): row is AiEnemyDefinition => row !== null);
  if (enemies.length < 16) throw new Error(`ai roster expected 16 enemies, got ${enemies.length}`);

  const factions: AiFactionRoster[] = Array.isArray(enemiesRaw.factions)
    ? enemiesRaw.factions.filter(isRecord).map((row) => ({
        id: asString(row.id, "scav_raiders"),
        displayName: asString(row.displayName, "Faction"),
        displayNameZh: asString(row.displayNameZh, "阵营"),
        tint: Array.isArray(row.tint) && row.tint.length >= 3
          ? [asNumber(row.tint[0], 1), asNumber(row.tint[1], 1), asNumber(row.tint[2], 1)]
          : [1.4, 1.1, 0.8],
        defaultLootTableId: asString(row.defaultLootTableId, "ai_scav"),
      }))
    : [];

  const lootTables: AiLootTable[] = isRecord(lootRaw) && Array.isArray(lootRaw.tables)
    ? lootRaw.tables.filter(isRecord).map((row) => ({
        id: asString(row.id, "ai_scav"),
        rolls: Math.max(1, asNumber(row.rolls, 3)),
        entries: Array.isArray(row.entries)
          ? row.entries.filter(isRecord).map((entry) => ({
              itemId: asString(entry.itemId, "bandage_army"),
              weight: Math.max(0, asNumber(entry.weight, 1)),
              min: Math.max(1, asNumber(entry.min, 1)),
              max: Math.max(1, asNumber(entry.max, 1)),
            }))
          : [],
      }))
    : [];

  const mapDifficulty = asString(enemiesRaw.mapDifficulty, "normal") as AiDifficulty;
  const deploymentsRaw = isRecord(enemiesRaw.deployments) ? enemiesRaw.deployments : {};
  const countRaw = isRecord(enemiesRaw.activeDeployCount) ? enemiesRaw.activeDeployCount : {};
  const readDeploy = (key: AiDifficulty): string[] =>
    Array.isArray(deploymentsRaw[key]) ? (deploymentsRaw[key] as unknown[]).filter((id): id is string => typeof id === "string") : [];

  return {
    mapDifficulty: mapDifficulty === "easy" || mapDifficulty === "hard" || mapDifficulty === "elite" ? mapDifficulty : "normal",
    activeDeployCount: {
      easy: Math.max(1, asNumber(countRaw.easy, 4)),
      normal: Math.max(1, asNumber(countRaw.normal, 6)),
      hard: Math.max(1, asNumber(countRaw.hard, 8)),
      elite: Math.max(1, asNumber(countRaw.elite, 10)),
    },
    distanceTickTiers: Array.isArray(enemiesRaw.distanceTickTiers)
      ? enemiesRaw.distanceTickTiers.filter(isRecord).map((row) => ({
          maxDistanceM: asNumber(row.maxDistanceM, 30),
          tickHz: Math.max(1, asNumber(row.tickHz, 10)),
        }))
      : DEFAULT_TICKS,
    factions,
    enemies,
    deployments: {
      easy: readDeploy("easy"),
      normal: readDeploy("normal"),
      hard: readDeploy("hard"),
      elite: readDeploy("elite"),
    },
    lootTables,
  };
}

export function tickHzForDistance(tiers: DistanceTickTier[], distance: number): number {
  for (const tier of tiers) {
    if (distance <= tier.maxDistanceM) return tier.tickHz;
  }
  return 2;
}

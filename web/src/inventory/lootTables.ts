import type { CatalogItem } from "./types";

export interface LootEntry {
  itemId: string;
  weight: number;
  min: number;
  max: number;
}

export interface ContainerLootTable {
  id: string;
  containerType: string;
  rolls: Record<string, number>;
  entries: LootEntry[];
}

export async function loadLootTables(): Promise<ContainerLootTable[]> {
  const response = await fetch("./data/loot_tables.json");
  if (!response.ok) throw new Error(`loot_tables.json HTTP ${response.status}`);
  const raw = await response.json() as { tables?: ContainerLootTable[] };
  return raw.tables ?? [];
}

export function rollContainerLoot(
  table: ContainerLootTable | undefined,
  difficulty: string,
  catalog: Map<string, CatalogItem>,
  rng: () => number = Math.random,
): Array<{ itemId: string; count: number }> {
  if (!table) return [];
  const rolls = table.rolls[difficulty] ?? table.rolls.normal ?? 3;
  const total = table.entries.reduce((sum, entry) => sum + Math.max(0, entry.weight), 0);
  const drops: Array<{ itemId: string; count: number }> = [];
  for (let i = 0; i < rolls; i += 1) {
    let pick = rng() * Math.max(1, total);
    let chosen = table.entries[table.entries.length - 1];
    for (const entry of table.entries) {
      pick -= Math.max(0, entry.weight);
      if (pick <= 0) {
        chosen = entry;
        break;
      }
    }
    if (!catalog.has(chosen.itemId)) continue;
    const span = Math.max(0, chosen.max - chosen.min);
    const count = chosen.min + Math.floor(rng() * (span + 1));
    const existing = drops.find((row) => row.itemId === chosen.itemId);
    if (existing) existing.count += count;
    else drops.push({ itemId: chosen.itemId, count });
  }
  return drops;
}

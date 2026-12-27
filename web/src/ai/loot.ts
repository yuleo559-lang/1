import type { AiLootTable, LootDropItem } from "./types";

export function rollLootTable(table: AiLootTable | undefined, rng: () => number = Math.random): LootDropItem[] {
  if (!table || table.entries.length === 0) return [];
  const drops: LootDropItem[] = [];
  const total = table.entries.reduce((sum, entry) => sum + Math.max(0, entry.weight), 0);
  if (total <= 0) return drops;
  for (let i = 0; i < table.rolls; i += 1) {
    let pick = rng() * total;
    let chosen = table.entries[table.entries.length - 1];
    for (const entry of table.entries) {
      pick -= Math.max(0, entry.weight);
      if (pick <= 0) {
        chosen = entry;
        break;
      }
    }
    const span = Math.max(0, chosen.max - chosen.min);
    const count = chosen.min + Math.floor(rng() * (span + 1));
    const existing = drops.find((row) => row.itemId === chosen.itemId);
    if (existing) existing.count += count;
    else drops.push({ itemId: chosen.itemId, count });
  }
  return drops;
}

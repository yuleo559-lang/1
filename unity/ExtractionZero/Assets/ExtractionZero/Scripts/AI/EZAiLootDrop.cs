using System.Collections.Generic;
using ExtractionZero.Data;
using UnityEngine;

namespace ExtractionZero.AI
{
    [System.Serializable]
    public sealed class EZLootStack
    {
        public string itemId;
        public int count;
    }

    /// <summary>
    /// Searchable corpse / loot bag spawned when a tactical AI dies.
    /// </summary>
    public sealed class EZAiLootDrop : MonoBehaviour
    {
        public string corpseId;
        public string enemyId;
        public List<EZLootStack> items = new List<EZLootStack>();
        public bool searched;

        public static EZAiLootDrop Spawn(Vector3 position, string enemyId, string tableId)
        {
            SharedGameDataLoader.EnsureLoaded();
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
            go.name = "EZ_SearchableCorpse_" + enemyId;
            go.transform.position = position + Vector3.up * 0.12f;
            go.transform.localScale = new Vector3(0.55f, 0.22f, 0.38f);
            var renderer = go.GetComponent<MeshRenderer>();
            if (renderer != null)
            {
                renderer.material.color = new Color(0.22f, 0.2f, 0.14f);
            }
            var drop = go.AddComponent<EZAiLootDrop>();
            drop.corpseId = "corpse_" + enemyId;
            drop.enemyId = enemyId;
            drop.items = Roll(tableId);
            return drop;
        }

        public static List<EZLootStack> Roll(string tableId)
        {
            var result = new List<EZLootStack>();
            AiLootCatalog catalog = SharedGameDataLoader.LootTables;
            AiLootTable table = null;
            if (catalog?.tables != null)
            {
                for (int i = 0; i < catalog.tables.Length; i++)
                {
                    if (catalog.tables[i] != null && catalog.tables[i].id == tableId)
                    {
                        table = catalog.tables[i];
                        break;
                    }
                }
            }
            if (table?.entries == null || table.entries.Length == 0)
            {
                result.Add(new EZLootStack { itemId = "bandage_army", count = 1 });
                return result;
            }

            int total = 0;
            for (int i = 0; i < table.entries.Length; i++) total += Mathf.Max(0, table.entries[i].weight);
            int rolls = Mathf.Max(1, table.rolls);
            for (int r = 0; r < rolls; r++)
            {
                int pick = Random.Range(0, Mathf.Max(1, total));
                AiLootEntry chosen = table.entries[table.entries.Length - 1];
                for (int i = 0; i < table.entries.Length; i++)
                {
                    pick -= Mathf.Max(0, table.entries[i].weight);
                    if (pick <= 0)
                    {
                        chosen = table.entries[i];
                        break;
                    }
                }
                int count = Random.Range(Mathf.Max(1, chosen.min), Mathf.Max(chosen.min, chosen.max) + 1);
                EZLootStack existing = result.Find(row => row.itemId == chosen.itemId);
                if (existing != null) existing.count += count;
                else result.Add(new EZLootStack { itemId = chosen.itemId, count = count });
            }
            return result;
        }
    }
}

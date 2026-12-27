using ExtractionZero.Data;
using UnityEngine;

namespace ExtractionZero.Inventory
{
    /// <summary>
    /// Searchable world container. Rolls difficulty-weighted loot from loot_tables.json.
    /// </summary>
    public sealed class EZLootContainer : MonoBehaviour
    {
        public string containerId;
        public string containerType;
        public string tableId;
        public float searchSeconds = 1.4f;
        public bool searched;
        public EZGridInventory grid = new EZGridInventory { columns = 6, rows = 5 };

        public void Roll(string difficulty)
        {
            SharedGameDataLoader.EnsureLoaded();
            grid.items.Clear();
            ContainerLootCatalog catalog = SharedGameDataLoader.ContainerLoot;
            ContainerLootTable table = null;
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
            if (table?.entries == null || table.entries.Length == 0) return;
            int total = 0;
            for (int i = 0; i < table.entries.Length; i++) total += Mathf.Max(0, table.entries[i].weight);
            int rolls = difficulty == "elite" ? 5 : difficulty == "hard" ? 4 : 3;
            for (int r = 0; r < rolls; r++)
            {
                int pick = Random.Range(0, Mathf.Max(1, total));
                LootTableEntry chosen = table.entries[table.entries.Length - 1];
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
                grid.TryAdd(chosen.itemId, count);
            }
        }
    }
}

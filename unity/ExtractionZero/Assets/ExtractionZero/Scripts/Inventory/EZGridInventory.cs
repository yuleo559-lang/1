using System;
using System.Collections.Generic;
using ExtractionZero.Data;
using Nexora.InventorySystem;
using UnityEngine;

namespace ExtractionZero.Inventory
{
    [Serializable]
    public sealed class EZGridStack
    {
        public string uid;
        public string itemId;
        public int x;
        public int y;
        public int w = 1;
        public int h = 1;
        public bool rotated;
        public int count = 1;
    }

    /// <summary>
    /// Grid backpack used by EXTRACTION ZERO. Shared item sizes come from items.json.
    /// Nexora <see cref="Inventory"/> / <see cref="ItemDefinition"/> remain the foundation
    /// inventory types; this grid adds Tarkov-style multi-cell placement for the raid loop.
    /// </summary>
    public sealed class EZGridInventory
    {
        public int columns = 5;
        public int rows = 6;
        public List<EZGridStack> items = new List<EZGridStack>();

        public void ApplyBackpack(string id)
        {
            InventoryRules rules = SharedGameDataLoader.Inventory;
            columns = Mathf.Max(1, rules.defaultBackpackColumns);
            rows = Mathf.Max(1, rules.rows);
            if (rules.backpacks == null) return;
            for (int i = 0; i < rules.backpacks.Length; i++)
            {
                BackpackTierRule tier = rules.backpacks[i];
                if (tier != null && tier.id == id)
                {
                    columns = Mathf.Max(1, tier.columns);
                    rows = Mathf.Max(1, tier.rows);
                    return;
                }
            }
        }

        public bool TryAdd(string itemId, int count)
        {
            ItemDefinition def = FindItem(itemId);
            int w = Mathf.Max(1, def.gridW > 0 ? def.gridW : def.width);
            int h = Mathf.Max(1, def.gridH > 0 ? def.gridH : def.height);
            int maxStack = Mathf.Max(1, def.maxStack > 0 ? def.maxStack : def.stackMax);
            int remaining = Mathf.Max(1, count);
            if (maxStack > 1)
            {
                for (int i = 0; i < items.Count; i++)
                {
                    if (items[i].itemId != itemId || items[i].count >= maxStack) continue;
                    int take = Mathf.Min(maxStack - items[i].count, remaining);
                    items[i].count += take;
                    remaining -= take;
                    if (remaining <= 0) return true;
                }
            }
            while (remaining > 0)
            {
                if (!FindSlot(w, h, out int x, out int y)) return false;
                int put = Mathf.Min(maxStack, remaining);
                items.Add(new EZGridStack
                {
                    uid = Guid.NewGuid().ToString("N"),
                    itemId = itemId,
                    x = x,
                    y = y,
                    w = w,
                    h = h,
                    count = put
                });
                remaining -= put;
            }
            return true;
        }

        public bool Rotate(string uid)
        {
            EZGridStack item = items.Find(row => row.uid == uid);
            if (item == null || item.w == item.h) return false;
            int nw = item.h;
            int nh = item.w;
            if (!Fits(nw, nh, item.x, item.y, uid) && !FindSlot(nw, nh, out item.x, out item.y)) return false;
            item.w = nw;
            item.h = nh;
            item.rotated = !item.rotated;
            return true;
        }

        public bool Split(string uid)
        {
            EZGridStack item = items.Find(row => row.uid == uid);
            if (item == null || item.count < 2) return false;
            if (!FindSlot(item.w, item.h, out int x, out int y)) return false;
            int take = item.count / 2;
            item.count -= take;
            items.Add(new EZGridStack
            {
                uid = Guid.NewGuid().ToString("N"),
                itemId = item.itemId,
                x = x,
                y = y,
                w = item.w,
                h = item.h,
                rotated = item.rotated,
                count = take
            });
            return true;
        }

        public float WeightKg()
        {
            float sum = 0f;
            for (int i = 0; i < items.Count; i++)
            {
                ItemDefinition def = FindItem(items[i].itemId);
                sum += def.weightKg * items[i].count;
            }
            return sum;
        }

        public int TotalValue()
        {
            int sum = 0;
            for (int i = 0; i < items.Count; i++)
            {
                ItemDefinition def = FindItem(items[i].itemId);
                sum += def.baseValue * items[i].count;
            }
            return sum;
        }

        bool FindSlot(int w, int h, out int x, out int y)
        {
            for (y = 0; y <= rows - h; y++)
            {
                for (x = 0; x <= columns - w; x++)
                {
                    if (Fits(w, h, x, y, null)) return true;
                }
            }
            x = 0;
            y = 0;
            return false;
        }

        bool Fits(int w, int h, int x, int y, string ignore)
        {
            if (x < 0 || y < 0 || x + w > columns || y + h > rows) return false;
            for (int i = 0; i < items.Count; i++)
            {
                EZGridStack other = items[i];
                if (ignore != null && other.uid == ignore) continue;
                bool overlap = x < other.x + other.w && x + w > other.x && y < other.y + other.h && y + h > other.y;
                if (overlap) return false;
            }
            return true;
        }

        static ItemDefinition FindItem(string id)
        {
            ItemCatalog catalog = SharedGameDataLoader.Items;
            if (catalog?.items != null)
            {
                for (int i = 0; i < catalog.items.Length; i++)
                {
                    if (catalog.items[i] != null && catalog.items[i].id == id) return catalog.items[i];
                }
            }
            return new ItemDefinition { id = id, width = 1, height = 1, gridW = 1, gridH = 1, stackMax = 1, maxStack = 1, weightKg = 0.1f };
        }
    }
}

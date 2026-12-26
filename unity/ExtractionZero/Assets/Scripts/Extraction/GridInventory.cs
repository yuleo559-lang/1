using System;
using System.Collections.Generic;
using ExtractionZero.Data;
using UnityEngine;

namespace ExtractionZero.Extraction
{
    public enum ItemKind
    {
        Weapon,
        Ammo,
        Armor,
        Medical,
        Valuable,
        Container
    }

    [Serializable]
    public sealed class GridItem
    {
        public string id;
        public string displayName;
        public ItemKind kind;
        public int width = 1;
        public int height = 1;
        public int stack = 1;
        public int tier = 1;
        public float durability = 1f;
        public string skinId = "default";
    }

    /// <summary>
    /// Grid backpack / loot container. Uses the integrated Nexora inventory idea of
    /// slotted containers, implemented here as an EXTRACTION ZERO grid so Phase 1
    /// scenes do not depend on demo inventory prefabs.
    /// </summary>
    [Serializable]
    public sealed class GridInventory
    {
        public int columns = 6;
        public int rows = 8;
        public List<GridItem> items = new List<GridItem>();

        public void ApplySharedRules()
        {
            InventoryRules rules = SharedGameDataLoader.Inventory;
            columns = Mathf.Max(1, rules.defaultBackpackColumns);
            rows = Mathf.Max(1, rules.rows);
        }

        public bool TryAdd(GridItem item)
        {
            if (item == null) return false;
            if (item.width > columns || item.height > rows) return false;
            if (OccupiedCells() + item.width * item.height > columns * rows) return false;
            items.Add(item);
            return true;
        }

        public void Clear()
        {
            items.Clear();
        }

        public int OccupiedCells()
        {
            int cells = 0;
            foreach (GridItem item in items) cells += Mathf.Max(1, item.width) * Mathf.Max(1, item.height);
            return cells;
        }
    }

    public enum SecureContainerSize
    {
        Size2x2,
        Size3x3,
        Size3x4
    }

    [Serializable]
    public sealed class SecureContainer
    {
        public SecureContainerSize size = SecureContainerSize.Size2x2;
        public GridInventory grid = new GridInventory();

        public void ApplySize(SecureContainerSize next)
        {
            size = next;
            InventoryRules rules = SharedGameDataLoader.Inventory;
            string id = next == SecureContainerSize.Size3x3
                ? "secure_3x3"
                : next == SecureContainerSize.Size3x4
                    ? "secure_3x4"
                    : "secure_2x2";
            if (rules.secureContainers != null)
            {
                for (int i = 0; i < rules.secureContainers.Length; i++)
                {
                    SecureContainerRule rule = rules.secureContainers[i];
                    if (rule != null && rule.id == id)
                    {
                        grid.columns = Mathf.Max(1, rule.columns);
                        grid.rows = Mathf.Max(1, rule.rows);
                        return;
                    }
                }
            }

            switch (next)
            {
                case SecureContainerSize.Size3x3:
                    grid.columns = 3;
                    grid.rows = 3;
                    break;
                case SecureContainerSize.Size3x4:
                    grid.columns = 3;
                    grid.rows = 4;
                    break;
                default:
                    grid.columns = 2;
                    grid.rows = 2;
                    break;
            }
        }
    }
}

using ExtractionZero.Inventory;
using UnityEngine;

namespace ExtractionZero.Meta
{
    /// <summary>Pre-raid 10x14 stash, expandable to 10x24. Wraps the Phase 2.3 grid.</summary>
    public sealed class EZGridStash
    {
        public EZGridInventory Grid = new EZGridInventory { columns = 10, rows = 14 };
        public string Filter = "all";
        public string Search = "";

        public void ApplySize(int columns, int rows)
        {
            Grid.columns = Mathf.Max(1, columns);
            Grid.rows = Mathf.Max(1, rows);
        }

        public bool Move(string uid, int x, int y)
        {
            EZGridStack item = Grid.items.Find(row => row.uid == uid);
            if (item == null) return false;
            if (x < 0 || y < 0 || x + item.w > Grid.columns || y + item.h > Grid.rows) return false;
            item.x = x; item.y = y; return true;
        }

        public bool Rotate(string uid)
        {
            EZGridStack item = Grid.items.Find(row => row.uid == uid);
            if (item == null || item.w == item.h) return false;
            int w = item.w; item.w = item.h; item.h = w; item.rotated = !item.rotated; return true;
        }

        public bool Expand(EZMetaProfile profile, EZStashRules rules)
        {
            if (profile.stashRows >= rules.maxRows) return false;
            if (profile.credits < rules.expandCostCredits) return false;
            profile.credits -= rules.expandCostCredits;
            profile.stashRows = Mathf.Min(rules.maxRows, profile.stashRows + rules.expandRowsPerPurchase);
            ApplySize(profile.stashColumns, profile.stashRows);
            return true;
        }
    }
}

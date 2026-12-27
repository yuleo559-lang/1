using UnityEngine;

namespace ExtractionZero.Inventory
{
    /// <summary>
    /// Spawns the nine searchable container types in CombatSlice and owns the player grids.
    /// </summary>
    public sealed class EZInventoryDirector : MonoBehaviour
    {
        public EZGridInventory backpack = new EZGridInventory();
        public EZGridInventory secure = new EZGridInventory { columns = 2, rows = 2 };
        public string backpackId = "tactical";

        static readonly (string type, string table, Vector3 pos)[] Spots =
        {
            ("wooden_crate", "wooden_crate", new Vector3(-4.55f, 0f, 10.85f)),
            ("military_supply", "military_supply", new Vector3(4.65f, 0f, 10.8f)),
            ("weapon_box", "weapon_box", new Vector3(8.55f, 0f, 16.55f)),
            ("medkit", "medkit_box", new Vector3(-3.8f, 0f, 17.6f)),
            ("ammo_box", "ammo_box", new Vector3(-5.85f, 0f, 9.55f)),
            ("safe", "safe", new Vector3(1.6f, 0f, 6.4f)),
            ("locker", "locker", new Vector3(-1.8f, 0f, 5.8f)),
            ("rare_supply", "rare_supply", new Vector3(6.8f, 0f, 17.2f))
        };

        void Start()
        {
            backpack.ApplyBackpack(backpackId);
            backpack.TryAdd("weapon_m4a1", 1);
            backpack.TryAdd("ammo_556_m855a1", 30);
            backpack.TryAdd("bandage_army", 2);
            string difficulty = "normal";
            for (int i = 0; i < Spots.Length; i++)
            {
                var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
                go.name = "EZ_Loot_" + Spots[i].type;
                go.transform.position = Spots[i].pos + Vector3.up * 0.35f;
                go.transform.localScale = new Vector3(0.9f, 0.7f, 0.7f);
                var box = go.AddComponent<EZLootContainer>();
                box.containerId = "box_" + Spots[i].type;
                box.containerType = Spots[i].type;
                box.tableId = Spots[i].table;
                box.Roll(difficulty);
            }
        }

        public float EncumbranceMultiplier(float maxWeightKg)
        {
            float ratio = backpack.WeightKg() / Mathf.Max(1f, maxWeightKg);
            if (ratio <= 1f) return 1f;
            return Mathf.Max(0.45f, 1f - (ratio - 1f) * 0.7f);
        }
    }
}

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
            ("rare_supply", "rare_supply", new Vector3(6.8f, 0f, 17.2f)),
            ("weapon_box", "weapon_box", new Vector3(3.15f, 0f, -1.55f)),
            ("ammo_box", "ammo_box", new Vector3(-3.35f, 0f, -2.15f)),
            ("medkit", "medkit_box", new Vector3(0.15f, 0f, -6.35f)),
            ("military_supply", "military_supply", new Vector3(12.05f, 2.5f, 22.1f))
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
                var lid = GameObject.CreatePrimitive(PrimitiveType.Cube);
                lid.name = "EZ_LootLid_" + Spots[i].type;
                lid.transform.SetParent(go.transform, false);
                lid.transform.localPosition = new Vector3(0f, 0.52f, 0f);
                lid.transform.localScale = new Vector3(1.02f, 0.12f, 1.02f);
                Collider lidCol = lid.GetComponent<Collider>();
                if (lidCol != null) Destroy(lidCol);
                Renderer body = go.GetComponent<Renderer>();
                Renderer lidR = lid.GetComponent<Renderer>();
                Shader lit = Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard");
                if (body != null) { body.material = new Material(lit); body.material.color = new Color(0.34f, 0.3f, 0.2f); }
                if (lidR != null) { lidR.material = new Material(lit); lidR.material.color = new Color(0.28f, 0.26f, 0.18f); }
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

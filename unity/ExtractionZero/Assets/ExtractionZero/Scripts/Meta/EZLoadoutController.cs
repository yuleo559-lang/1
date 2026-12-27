using UnityEngine;

namespace ExtractionZero.Meta
{
    public sealed class EZLoadoutStats
    {
        public int helmetTier;
        public int armorTier;
        public float armorHp;
        public string backpackId = "tactical";
        public int backpackColumns = 5;
        public int backpackRows = 6;
        public float maxWeightKg = 42f;
        public int rigSlots;
        public string secureSize = "secure_2x2";
        public string primaryWeaponId = "m4a1";
        public float movePenalty;
    }

    /// <summary>Nine equipment slots. Stats apply when a raid begins.</summary>
    public sealed class EZLoadoutController : MonoBehaviour
    {
        public EZLoadoutState loadout = new EZLoadoutState
        {
            primary = "weapon_m4a1", secondary = "weapon_g17", melee = "weapon_combat_knife",
            helmet = "helmet_ssh68", armor = "armor_scav_vest", backpack = "backpack_tactical",
            rig = "rig_scav", secure = "secure_2x2", quickMeds = "bandage_army"
        };

        public bool Equip(string slot, string itemId)
        {
            if (string.IsNullOrEmpty(slot) || string.IsNullOrEmpty(itemId)) return false;
            switch (slot)
            {
                case "primary": loadout.primary = itemId; return true;
                case "secondary": loadout.secondary = itemId; return true;
                case "melee": loadout.melee = itemId; return true;
                case "helmet": loadout.helmet = itemId; return true;
                case "armor": loadout.armor = itemId; return true;
                case "backpack": loadout.backpack = itemId; return true;
                case "rig": loadout.rig = itemId; return true;
                case "secure": loadout.secure = itemId; return true;
                case "quickMeds": loadout.quickMeds = itemId; return true;
                default: return false;
            }
        }

        public string Unequip(string slot)
        {
            string previous = Get(slot);
            Equip(slot, null);
            return previous;
        }

        public string Get(string slot)
        {
            switch (slot)
            {
                case "primary": return loadout.primary;
                case "secondary": return loadout.secondary;
                case "melee": return loadout.melee;
                case "helmet": return loadout.helmet;
                case "armor": return loadout.armor;
                case "backpack": return loadout.backpack;
                case "rig": return loadout.rig;
                case "secure": return loadout.secure;
                case "quickMeds": return loadout.quickMeds;
                default: return null;
            }
        }

        public EZLoadoutStats ComputeStats()
        {
            EZMetaDataLoader.EnsureLoaded();
            EZEquipmentCatalog catalog = EZMetaDataLoader.Equipment;
            EZLoadoutStats stats = new EZLoadoutStats();
            if (catalog?.stats?.helmets != null)
            {
                foreach (EZHelmetStat helmet in catalog.stats.helmets)
                {
                    if (helmet != null && helmet.itemId == loadout.helmet)
                    {
                        stats.helmetTier = helmet.tier;
                        stats.armorHp += helmet.armorHp;
                    }
                }
            }
            if (catalog?.stats?.armors != null)
            {
                foreach (EZArmorStat armor in catalog.stats.armors)
                {
                    if (armor != null && armor.itemId == loadout.armor)
                    {
                        stats.armorTier = armor.tier;
                        stats.armorHp += armor.armorHp;
                        stats.movePenalty = armor.movePenalty;
                    }
                }
            }
            if (catalog?.stats?.backpacks != null)
            {
                foreach (EZBackpackStat pack in catalog.stats.backpacks)
                {
                    if (pack != null && pack.itemId == loadout.backpack)
                    {
                        stats.backpackId = pack.backpackId;
                        stats.backpackColumns = pack.columns;
                        stats.backpackRows = pack.rows;
                        stats.maxWeightKg = pack.maxWeightKg;
                    }
                }
            }
            if (catalog?.stats?.rigs != null)
            {
                foreach (EZRigStat rig in catalog.stats.rigs)
                {
                    if (rig != null && rig.itemId == loadout.rig) stats.rigSlots = rig.slots;
                }
            }
            if (catalog?.stats?.secures != null)
            {
                foreach (EZSecureStat secure in catalog.stats.secures)
                {
                    if (secure != null && secure.itemId == loadout.secure) stats.secureSize = secure.secureSize;
                }
            }
            stats.primaryWeaponId = MapWeapon(loadout.primary);
            return stats;
        }

        static string MapWeapon(string itemId)
        {
            if (itemId == "weapon_ak74m" || itemId == "weapon_ak74") return "ak74m";
            if (itemId == "weapon_mp5") return "mp5";
            if (itemId == "weapon_m24") return "m24";
            if (itemId == "weapon_vector") return "vector";
            if (itemId == "weapon_m870") return "m870";
            if (itemId == "weapon_g17" || itemId == "weapon_m9") return "g17";
            if (itemId == "weapon_combat_knife") return "combat_knife";
            return "m4a1";
        }
    }
}

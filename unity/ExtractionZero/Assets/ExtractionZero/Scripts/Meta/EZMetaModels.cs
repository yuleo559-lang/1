using System;

namespace ExtractionZero.Meta
{
    [Serializable] public sealed class EZEquipSlotDef {
        public string id; public string displayName; public string displayNameZh;
        public string[] accepts; public string[] usageEffects; public string[] itemIds;
    }
    [Serializable] public sealed class EZHelmetStat { public string itemId; public int tier; public float armorHp; public float ricochet; public float hearingMul; }
    [Serializable] public sealed class EZArmorStat { public string itemId; public int tier; public float armorHp; public float movePenalty; }
    [Serializable] public sealed class EZBackpackStat { public string itemId; public string backpackId; public int columns; public int rows; public float maxWeightKg; }
    [Serializable] public sealed class EZRigStat { public string itemId; public int slots; public int columns; public int rows; }
    [Serializable] public sealed class EZSecureStat { public string itemId; public string secureSize; public int columns; public int rows; }
    [Serializable] public sealed class EZEquipmentStats {
        public EZHelmetStat[] helmets; public EZArmorStat[] armors; public EZBackpackStat[] backpacks;
        public EZRigStat[] rigs; public EZSecureStat[] secures;
    }
    [Serializable] public sealed class EZStashRules {
        public int columns = 10; public int rows = 14; public int maxRows = 24;
        public int expandCostCredits = 18000; public int expandRowsPerPurchase = 2; public int[] expandLevelGates;
    }
    [Serializable] public sealed class EZEquipmentCatalog {
        public EZEquipSlotDef[] slots; public EZEquipmentStats stats; public EZStashRules stash;
    }
    [Serializable] public sealed class EZTraderLevelDef {
        public int level; public int unlockPlayerLevel; public float unlockReputation; public int unlockSpend;
        public float buyMultiplier; public float sellMultiplier;
    }
    [Serializable] public sealed class EZTraderStockDef {
        public string itemId; public int traderLevel; public int price; public int quantity; public int loyaltyMin;
    }
    [Serializable] public sealed class EZTraderDef {
        public string id; public string displayName; public string displayNameZh; public string specialty;
        public float buyMultiplier; public float sellMultiplier; public EZTraderLevelDef[] levels; public EZTraderStockDef[] stock;
    }
    [Serializable] public sealed class EZTraderCatalog {
        public string currency; public int refreshIntervalSec; public EZTraderDef[] traders;
    }
    [Serializable] public sealed class EZLoadoutState {
        public string primary; public string secondary; public string melee; public string helmet; public string armor;
        public string backpack; public string rig; public string secure; public string quickMeds;
    }
    [Serializable] public sealed class EZTraderRuntime {
        public string id; public int level; public float reputation; public int spend; public long lastRefresh;
    }
    [Serializable] public sealed class EZMetaProfile {
        public int credits = 65000; public int xp; public int level = 1;
        public int stashColumns = 10; public int stashRows = 14;
        public EZLoadoutState loadout = new EZLoadoutState();
        public EZTraderRuntime[] traders;
    }
}

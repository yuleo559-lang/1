using System;

namespace ExtractionZero.Data
{
    [Serializable]
    public sealed class WeaponDefinition
    {
        public string id;
        public string displayName;
        public string category;
        public string caliber;
        public string defaultAmmoId;
        public string[] fireModes;
        public float fireRateRpm;
        public int magCapacity;
        public int chamberCapacity;
        public float tacticalReloadSec;
        public float emptyReloadSec;
        public float muzzleVelocityMps;
        public float effectiveRangeM;
        public float baseDamage;
        public float verticalRecoilDeg;
        public float horizontalRecoilDeg;
        public float recoilRecoveryRate;
        public float hipSpreadDeg;
        public float adsSpreadDeg;
        public float adsFov;
        public float adsTransitionSec;
        public float inspectDurationSec;
        public float durabilityMax;
        public float durabilityLossPerShot;
        public string modelPath;
    }

    [Serializable]
    public sealed class WeaponCatalog
    {
        public WeaponDefinition[] weapons;
    }

    [Serializable]
    public sealed class AmmoDefinition
    {
        public string id;
        public string displayName;
        public string caliber;
        public int tier;
        public float damage;
        public float penetration;
        public float armorDamage;
        public float velocityMultiplier;
        public float recoilModifier;
        public int unitValue;
    }

    [Serializable]
    public sealed class AmmoCatalog
    {
        public AmmoDefinition[] ammo;
    }

    [Serializable]
    public sealed class ArmorDefinition
    {
        public string id;
        public string displayName;
        public string slot;
        public int tier;
        public float maxDurability;
        public float bluntDamageRatio;
        public float movementPenalty;
        public float repairEfficiency;
        public int baseValue;
    }

    [Serializable]
    public sealed class ArmorCatalog
    {
        public ArmorDefinition[] armor;
    }

    [Serializable]
    public sealed class ItemDefinition
    {
        public string id;
        public string displayName;
        public string category;
        public int width;
        public int height;
        public float weightKg;
        public int baseValue;
        public string rarity;
        public int stackMax;
        public string name;
        public string nameZh;
        public string icon;
        public string modelId;
        public int gridW;
        public int gridH;
        public int maxStack;
        public int sellPrice;
        public string usageEffect;
    }

    [Serializable]
    public sealed class ItemCatalog
    {
        public ItemDefinition[] items;
    }

    [Serializable]
    public sealed class DistanceTickTier
    {
        public float maxDistanceM;
        public float tickHz;
    }

    [Serializable]
    public sealed class AiFactionDefinition
    {
        public string id;
        public string displayName;
        public float hp;
        public int armorTier;
        public float visionRangeM;
        public float hearingRangeM;
        public float reactionSec;
        public float accuracy;
        public string[] weaponPool;
        public DistanceTickTier[] distanceTickTiers;
    }

    [Serializable]
    public sealed class AiFactionCatalog
    {
        public AiFactionDefinition[] factions;
    }

    [Serializable]
    public sealed class AiFactionRosterEntry
    {
        public string id;
        public string displayName;
        public string displayNameZh;
        public float[] tint;
        public string defaultLootTableId;
    }

    [Serializable]
    public sealed class AiEnemyDefinition
    {
        public string id;
        public string displayName;
        public string displayNameZh;
        public string factionId;
        public string difficulty;
        public float hp;
        public int armorTier;
        public int helmetTier;
        public string weaponId;
        public float visionRangeM;
        public float visionFovDeg;
        public float hearingRadiusM;
        public float reactionSec;
        public float burstAccuracy;
        public float coverPreference;
        public float aggression;
        public string lootDropTableId;
    }

    [Serializable]
    public sealed class AiDeployCount
    {
        public int easy = 4;
        public int normal = 6;
        public int hard = 8;
        public int elite = 10;
    }

    [Serializable]
    public sealed class AiDeployments
    {
        public string[] easy;
        public string[] normal;
        public string[] hard;
        public string[] elite;
    }

    [Serializable]
    public sealed class AiEnemyCatalog
    {
        public string mapDifficulty = "normal";
        public AiDeployCount activeDeployCount = new AiDeployCount();
        public DistanceTickTier[] distanceTickTiers;
        public AiFactionRosterEntry[] factions;
        public AiEnemyDefinition[] enemies;
        public AiDeployments deployments;
    }

    [Serializable]
    public sealed class AiLootEntry
    {
        public string itemId;
        public int weight;
        public int min;
        public int max;
    }

    [Serializable]
    public sealed class AiLootTable
    {
        public string id;
        public int rolls;
        public AiLootEntry[] entries;
    }

    [Serializable]
    public sealed class AiLootCatalog
    {
        public AiLootTable[] tables;
    }

    [Serializable]
    public sealed class SecureContainerRule
    {
        public string id;
        public int columns;
        public int rows;
    }

    [Serializable]
    public sealed class InventoryRules
    {
        public int defaultBackpackColumns = 6;
        public int rows = 8;
        public float maxWeightKg = 42f;
        public float overweightRatio = 1.15f;
        public bool allowRotate = true;
        public string[] sortOrder;
        public SecureContainerRule[] secureContainers;
        public string defaultBackpackId;
        public BackpackTierRule[] backpacks;
    }

    [Serializable]
    public sealed class BackpackTierRule
    {
        public string id;
        public string displayName;
        public int columns;
        public int rows;
        public float maxWeightKg;
    }

    [Serializable]
    public sealed class LootTableEntry
    {
        public string itemId;
        public int weight;
        public int min;
        public int max;
    }

    [Serializable]
    public sealed class ContainerLootTable
    {
        public string id;
        public string containerType;
        public LootTableEntry[] entries;
    }

    [Serializable]
    public sealed class ContainerLootCatalog
    {
        public string mapDifficulty;
        public ContainerLootTable[] tables;
    }

    [Serializable]
    public sealed class ExtractionPointDefinition
    {
        public string id;
        public string displayName;
        public float x;
        public float z;
        public float radiusM;
        public bool requiresPower;
        public string displayNameZh;
        public string kind;
        public float countdownSec;
        public float opensAfterSec;
        public int costCredits;
        public string[] costItemIds;
    }

    [Serializable]
    public sealed class ExtractionRules
    {
        public float raidDurationSec = 1800f;
        public float extractionCountdownSec = 8f;
        public bool dropBackpackOnDeath = true;
        public bool protectSecureContainer = true;
        public bool keepEquippedOnExtract = true;
        public ExtractionPointDefinition[] extractionPoints;
    }
}

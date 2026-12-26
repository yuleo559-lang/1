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

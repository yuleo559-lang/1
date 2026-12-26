using ExtractionZero.Data;
using UnityEngine;

namespace ExtractionZero.Extraction
{
    /// <summary>
    /// Tier 1-6 armor and ammo penetration table. Values come from shared/data JSON.
    /// </summary>
    [CreateAssetMenu(menuName = "Extraction Zero/Armor Ammo Penetration")]
    public sealed class ArmorAmmoPenetrationConfig : ScriptableObject
    {
        [System.Serializable]
        public struct TierRow
        {
            public int tier;
            public float armorDurability;
            public float ammoPenetration;
        }

        public TierRow[] tiers;

        void OnEnable()
        {
            ReloadFromSharedData();
        }

        public void ReloadFromSharedData()
        {
            SharedGameDataLoader.EnsureLoaded();
            tiers = new TierRow[6];
            for (int tier = 1; tier <= 6; tier++)
            {
                ArmorDefinition armor = SharedGameDataLoader.GetBodyArmor(tier);
                AmmoDefinition ammo = FindAmmoByTier(tier);
                tiers[tier - 1] = new TierRow
                {
                    tier = tier,
                    armorDurability = armor.maxDurability,
                    ammoPenetration = ammo.penetration
                };
            }
        }

        public bool Penetrates(int ammoTier, int armorTier)
        {
            if (tiers == null || tiers.Length < 6) ReloadFromSharedData();
            float pen = Row(ammoTier).ammoPenetration;
            float armor = Row(armorTier).armorDurability;
            return pen >= armor * 0.55f;
        }

        public bool Penetrates(AmmoDefinition ammo, ArmorDefinition armor)
        {
            if (ammo == null || armor == null) return false;
            return ammo.penetration >= armor.maxDurability * 0.55f;
        }

        TierRow Row(int tier)
        {
            int index = Mathf.Clamp(tier, 1, 6) - 1;
            return tiers[index];
        }

        static AmmoDefinition FindAmmoByTier(int tier)
        {
            AmmoCatalog catalog = SharedGameDataLoader.Ammo;
            if (catalog?.ammo != null)
            {
                for (int i = 0; i < catalog.ammo.Length; i++)
                {
                    AmmoDefinition ammo = catalog.ammo[i];
                    if (ammo != null && ammo.caliber == "5.56x45mm" && ammo.tier == tier)
                    {
                        return ammo;
                    }
                }
            }
            return SharedGameDataLoader.GetAmmo("556_m855a1");
        }
    }
}

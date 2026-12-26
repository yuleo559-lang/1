using UnityEngine;

namespace ExtractionZero.Extraction
{
    /// <summary>
    /// Tier 1-6 armor and ammo penetration table for later combat phases.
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

        public TierRow[] tiers =
        {
            new TierRow { tier = 1, armorDurability = 20f, ammoPenetration = 10f },
            new TierRow { tier = 2, armorDurability = 30f, ammoPenetration = 18f },
            new TierRow { tier = 3, armorDurability = 40f, ammoPenetration = 28f },
            new TierRow { tier = 4, armorDurability = 55f, ammoPenetration = 38f },
            new TierRow { tier = 5, armorDurability = 70f, ammoPenetration = 50f },
            new TierRow { tier = 6, armorDurability = 85f, ammoPenetration = 65f }
        };

        public bool Penetrates(int ammoTier, int armorTier)
        {
            float pen = Row(ammoTier).ammoPenetration;
            float armor = Row(armorTier).armorDurability;
            return pen >= armor * 0.55f;
        }

        TierRow Row(int tier)
        {
            int index = Mathf.Clamp(tier, 1, 6) - 1;
            return tiers[index];
        }
    }
}

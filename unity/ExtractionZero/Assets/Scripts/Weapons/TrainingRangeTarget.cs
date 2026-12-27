using ExtractionZero.Data;
using UnityEngine;

namespace ExtractionZero.Weapons
{
    /// <summary>
    /// Temporary greybox shooting-range plate used to test hit markers and Tier 1-6 penetration.
    /// </summary>
    public sealed class TrainingRangeTarget : MonoBehaviour
    {
        public int tier = 1;
        public float hp = 100f;
        public float armorDurability = 20f;
        float _maxArmor = 20f;
        Renderer _renderer;
        float _flash;

        public void Configure(int armorTier)
        {
            tier = Mathf.Clamp(armorTier, 1, 6);
            ArmorDefinition armor = SharedGameDataLoader.GetBodyArmor(tier);
            armorDurability = armor.maxDurability;
            _maxArmor = armor.maxDurability;
            hp = 100f;
            _renderer = GetComponent<Renderer>();
            gameObject.name = "RangeHit_T" + tier;
        }

        public bool ApplyHit(AmmoDefinition ammo, out bool penetrated, out float damage)
        {
            ArmorDefinition armor = SharedGameDataLoader.GetBodyArmor(tier);
            penetrated = armorDurability <= 0.5f || (ammo != null && ammo.penetration >= armorDurability * 0.55f);
            float armorDamage = ammo != null ? ammo.armorDamage : 10f;
            float raw = ammo != null ? ammo.damage : 40f;
            armorDurability = Mathf.Max(0f, armorDurability - armorDamage);
            damage = penetrated || armorDurability <= 0f ? raw : raw * armor.bluntDamageRatio;
            hp = Mathf.Max(0f, hp - damage);
            _flash = 0.18f;
            transform.root.Rotate(-8f, 0f, 0f, Space.World);
            if (hp <= 0f)
            {
                hp = 100f;
                armorDurability = _maxArmor;
            }
            return true;
        }

        void Update()
        {
            if (_renderer == null || _flash <= 0f) return;
            _flash -= Time.deltaTime;
            Color baseColor = Color.Lerp(new Color(0.45f, 0.48f, 0.42f), new Color(0.7f, 0.28f, 0.22f), (tier - 1) / 5f);
            _renderer.material.color = Color.Lerp(baseColor, Color.white, Mathf.Clamp01(_flash * 4f));
        }
    }
}

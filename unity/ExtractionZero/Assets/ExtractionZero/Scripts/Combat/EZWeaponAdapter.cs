using System.Reflection;
using ExtractionZero.Data;
using Nexora.FPSDemo.Handhelds.RangedWeapon;
using UnityEngine;

namespace ExtractionZero.Combat
{
    /// <summary>
    /// Binds shared/data/weapons.json M4A1 stats onto the real Unity-FPS-Foundation
    /// gun stack: <see cref="Gun"/>, <see cref="GunMagazineBehaviour"/>,
    /// <see cref="GunRecoilBehaviour"/>, <see cref="GunFiringMechanism"/>,
    /// and <see cref="GunAimBehaviour"/>.
    /// Call chain: EZWeaponAdapter.ApplySharedStats -> SharedGameDataLoader.Weapons
    /// -> Gun / Magazine.ForceSetAmmo / Recoil.SetRecoilMultiplier / Aim accuracy.
    /// </summary>
    [DisallowMultipleComponent]
    public sealed class EZWeaponAdapter : MonoBehaviour
    {
        [SerializeField] Gun gun;
        [SerializeField] GunMagazineBehaviour magazine;
        [SerializeField] GunRecoilBehaviour recoil;
        [SerializeField] GunFiringMechanism firingMechanism;
        [SerializeField] GunAimBehaviour aimBehaviour;
        [SerializeField] EZWeaponItemDefinition itemDefinition;
        [SerializeField] string weaponId = "m4a1";

        public Gun Gun => gun;
        public GunMagazineBehaviour Magazine => magazine;
        public GunRecoilBehaviour Recoil => recoil;
        public GunFiringMechanism FiringMechanism => firingMechanism;
        public GunAimBehaviour AimBehaviour => aimBehaviour;
        public EZWeaponItemDefinition ItemDefinition => itemDefinition;

        void Awake()
        {
            CacheComponents();
            ApplySharedStats();
        }

        public void CacheComponents()
        {
            if (gun == null) gun = GetComponent<Gun>() ?? GetComponentInChildren<Gun>(true);
            if (magazine == null) magazine = GetComponent<GunMagazineBehaviour>() ?? GetComponentInChildren<GunMagazineBehaviour>(true);
            if (recoil == null) recoil = GetComponent<GunRecoilBehaviour>() ?? GetComponentInChildren<GunRecoilBehaviour>(true);
            if (firingMechanism == null) firingMechanism = GetComponent<GunFiringMechanism>() ?? GetComponentInChildren<GunFiringMechanism>(true);
            if (aimBehaviour == null) aimBehaviour = GetComponent<GunAimBehaviour>() ?? GetComponentInChildren<GunAimBehaviour>(true);
        }

        public void ApplySharedStats()
        {
            CacheComponents();
            SharedGameDataLoader.EnsureLoaded();
            WeaponDefinition stats = FindWeapon(weaponId);
            if (stats == null)
            {
                Debug.LogWarning("EZWeaponAdapter: missing weapons.json entry " + weaponId);
                return;
            }

            if (magazine != null)
            {
                SetPrivate(magazine, "_capacity", stats.magCapacity);
                magazine.ForceSetAmmo(stats.magCapacity);
                SetReloadDurations(magazine, stats.tacticalReloadSec, stats.emptyReloadSec);
            }

            if (recoil != null)
            {
                recoil.SetRecoilMultiplier(Mathf.Max(0.1f, stats.verticalRecoilDeg));
                SetNested(recoil, "_recoilConfig", "_heatRecoveryRate", stats.recoilRecoveryRate * 0.08f);
                SetNested(recoil, "_recoilConfig", "_hipfireAccuracyKick", Mathf.Clamp01(stats.hipSpreadDeg / 8f));
                SetNested(recoil, "_recoilConfig", "_aimAccuracyKick", Mathf.Clamp01(stats.adsSpreadDeg / 4f));
            }

            if (aimBehaviour != null)
            {
                float adsAccuracy = Mathf.Clamp01(1f - stats.adsSpreadDeg / 10f);
                SetPrivate(aimBehaviour, "_accuracyModifier", adsAccuracy);
            }

            if (gun != null)
            {
                float hip = Mathf.Clamp01(1f - stats.hipSpreadDeg / 12f);
                SetPrivate(gun, "_hipAccuracyModifier", hip);
            }

            if (firingMechanism != null)
            {
                SetShotStrategy(firingMechanism, stats);
            }
        }

        static WeaponDefinition FindWeapon(string id)
        {
            WeaponCatalog catalog = SharedGameDataLoader.Weapons;
            if (catalog?.weapons == null) return null;
            for (int i = 0; i < catalog.weapons.Length; i++)
            {
                if (catalog.weapons[i] != null && catalog.weapons[i].id == id)
                {
                    return catalog.weapons[i];
                }
            }
            return catalog.weapons.Length > 0 ? catalog.weapons[0] : null;
        }

        static void SetReloadDurations(GunMagazineBehaviour magazineBehaviour, float tactical, float empty)
        {
            object processor = GetPrivate(magazineBehaviour, "_reloadProcessor");
            if (processor == null) return;
            object config = GetPrivate(processor, "_reloadConfig") ?? processor;
            SetPrivate(config, "_reloadDuration", tactical);
            SetPrivate(config, "_emptyReloadDuration", empty);
            SetPrivate(config, "_hasEmptyReload", true);
        }

        static void SetShotStrategy(GunFiringMechanism mechanism, WeaponDefinition stats)
        {
            object strategy = GetPrivate(mechanism, "_shotStrategy");
            if (strategy == null) return;
            SetPrivate(strategy, "_projectileSpeed", stats.muzzleVelocityMps);
            SetPrivate(strategy, "_spreadRange", new Vector2(stats.adsSpreadDeg, stats.hipSpreadDeg));
        }

        static void SetNested(object target, string parentField, string childField, object value)
        {
            object nested = GetPrivate(target, parentField);
            if (nested != null) SetPrivate(nested, childField, value);
        }

        static object GetPrivate(object target, string fieldName)
        {
            if (target == null) return null;
            FieldInfo field = target.GetType().GetField(fieldName, BindingFlags.Instance | BindingFlags.NonPublic | BindingFlags.Public);
            return field?.GetValue(target);
        }

        static void SetPrivate(object target, string fieldName, object value)
        {
            if (target == null) return;
            FieldInfo field = target.GetType().GetField(fieldName, BindingFlags.Instance | BindingFlags.NonPublic | BindingFlags.Public);
            if (field == null) return;
            if (value != null && field.FieldType != value.GetType() && field.FieldType == typeof(float) && value is int i)
            {
                field.SetValue(target, (float)i);
                return;
            }
            field.SetValue(target, value);
        }
    }
}

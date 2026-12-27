using UnityEngine;

namespace ExtractionZero.Combat
{
    /// <summary>
    /// Runtime glue for CombatSlice.unity. Finds the M4A1 adapter and hostile AI
    /// instances and applies shared weapon stats after scene load.
    /// </summary>
    public sealed class EZCombatSliceBootstrap : MonoBehaviour
    {
        [SerializeField] EZWeaponAdapter weaponAdapter;
        [SerializeField] EZAIEnemyController[] enemies;

        void Start()
        {
            if (weaponAdapter == null) weaponAdapter = FindFirstObjectByType<EZWeaponAdapter>();
            weaponAdapter?.ApplySharedStats();
            if (enemies == null || enemies.Length == 0)
            {
                enemies = FindObjectsByType<EZAIEnemyController>(FindObjectsSortMode.None);
            }
        }
    }
}

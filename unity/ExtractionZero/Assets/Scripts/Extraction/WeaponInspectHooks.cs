using ExtractionZero.Integration;
using ExtractionZero.Player;
using UnityEngine;

namespace ExtractionZero.Extraction
{
    /// <summary>
    /// Inspect, skin, and durability hooks. Inspect still uses the Phase 1 camera path.
    /// </summary>
    public sealed class WeaponInspectHooks : MonoBehaviour
    {
        [SerializeField] WeaponStateMachine weapons;
        public string skinId = "default";
        public float durability = 1f;

        public void Bind(WeaponStateMachine machine)
        {
            weapons = machine;
        }

        public void ApplySkin(string nextSkin)
        {
            if (!string.IsNullOrEmpty(nextSkin)) skinId = nextSkin;
        }

        public void Wear(float amount)
        {
            durability = Mathf.Clamp01(durability - Mathf.Abs(amount));
        }

        public bool IsInspecting => weapons != null && weapons.State == WeaponRuntimeState.Inspect;
    }
}

using UnityEngine;
namespace ExtractionZero.Gunsmith {
    /// <summary>Per-class inspect poses. Never uses one shared generic rotation.</summary>
    public sealed class EZWeaponInspectChoreography : MonoBehaviour {
        public string weaponId = "m4a1";
        public string StyleFor(string id) {
            if (id == "m24") return "sniper_bolt";
            if (id == "m870") return "shotgun_pump";
            if (id == "g17" || id == "m9") return "pistol_slide";
            if (id == "combat_knife") return "knife_flip";
            if (id == "mp5" || id == "vector") return "smg_mag_tilt";
            return "ar_mag_chamber";
        }
        public Vector3 Sample(string style, float t) {
            t = Mathf.Clamp01(t);
            if (style == "sniper_bolt") return new Vector3(-0.32f * Mathf.Sin(t * Mathf.PI), -0.45f * t, 0.55f * Mathf.Sin(t * Mathf.PI));
            if (style == "shotgun_pump") return new Vector3(0.4f * Mathf.Sin(t * Mathf.PI), 0.5f * Mathf.Sin(t * Mathf.PI * 2f), 0.7f * Mathf.Sin(t * Mathf.PI));
            if (style == "pistol_slide") return new Vector3(-0.55f * Mathf.Sin(t * Mathf.PI), 0.85f * Mathf.Sin(t * Mathf.PI), -0.35f * t);
            if (style == "knife_flip") return new Vector3(Mathf.PI * 2f * t, 0.6f * Mathf.Sin(t * Mathf.PI), 1.2f * Mathf.Sin(t * Mathf.PI));
            if (style == "smg_mag_tilt") return new Vector3(0.18f * Mathf.Sin(t * Mathf.PI), 0.9f * t, -0.3f * Mathf.Sin(t * Mathf.PI));
            return new Vector3(-0.18f * Mathf.Sin(t * Mathf.PI), 1.15f * Mathf.Sin(t * Mathf.PI), 0.28f * Mathf.Sin(t * Mathf.PI));
        }
    }
}

using UnityEngine;
namespace ExtractionZero.Progression {
    public sealed class EZPlayerProgression : MonoBehaviour {
        public int level = 1; public int xp;
        public int strength = 1; public int endurance = 1; public int searchSpeed = 1; public int recoilControl = 1;
        public string[] unlockedMaps = new[] { "forest_outskirts" };
        EZProgressionCatalog catalog;
        void Awake() {
            TextAsset asset = Resources.Load<TextAsset>("Data/progression");
            if (asset != null) catalog = JsonUtility.FromJson<EZProgressionCatalog>(asset.text);
        }
        public void AddXp(int amount) {
            xp += Mathf.Max(0, amount);
            if (catalog?.xpCurve == null) return;
            for (int i = 1; i < catalog.xpCurve.Length; i++) if (xp >= catalog.xpCurve[i]) level = i;
        }
        public float CarryBonusKg() { return (strength - 1) * 1.6f; }
        public float RecoilMul() { return Mathf.Max(0.55f, 1f - (recoilControl - 1) * 0.035f); }
    }
}

using System.Collections.Generic;
using UnityEngine;
namespace ExtractionZero.Skins {
    public sealed class EZSkinCollection : MonoBehaviour {
        public List<string> unlocked = new List<string> { "skin_standard", "skin_urban_camo", "skin_carbon_ops" };
        public string equipped = "skin_standard";
        public EZGunsmithSkinCatalog catalog;
        void Awake() {
            TextAsset asset = Resources.Load<TextAsset>("Data/skins");
            if (asset != null) catalog = JsonUtility.FromJson<EZGunsmithSkinCatalog>(asset.text);
        }
        public bool Unlock(string id) { if (!unlocked.Contains(id)) unlocked.Add(id); return true; }
        public bool Equip(string id) { if (!unlocked.Contains(id)) return false; equipped = id; return true; }
    }
    [System.Serializable] public sealed class EZGunsmithSkinCatalog { public ExtractionZero.Gunsmith.EZSkinDef[] skins; }
}

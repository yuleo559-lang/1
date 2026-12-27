using UnityEngine;
namespace ExtractionZero.Maps {
    /// <summary>Selects one of five authored raid maps and exposes layout/lighting/enemy roster.</summary>
    public sealed class EZMapDirector : MonoBehaviour {
        public EZMapCatalog catalog;
        public string selectedMapId = "forest_outskirts";
        void Awake() {
            TextAsset asset = Resources.Load<TextAsset>("Data/maps");
            if (asset != null) catalog = JsonUtility.FromJson<EZMapCatalog>(asset.text);
        }
        public EZMapDef Current() {
            if (catalog?.maps == null) return null;
            foreach (EZMapDef map in catalog.maps) if (map != null && map.id == selectedMapId) return map;
            return catalog.maps.Length > 0 ? catalog.maps[0] : null;
        }
        public bool Select(string id) {
            selectedMapId = id; return Current() != null;
        }
    }
}

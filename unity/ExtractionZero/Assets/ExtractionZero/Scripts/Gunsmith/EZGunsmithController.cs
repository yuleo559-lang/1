using System.Collections.Generic;
using UnityEngine;
namespace ExtractionZero.Gunsmith {
    public sealed class EZGunsmithController : MonoBehaviour {
        public string weaponId = "m4a1";
        public string optic; public string muzzle; public string foregrip; public string magazine;
        public Dictionary<string, float> durability = new Dictionary<string, float>();
        public EZAttachmentCatalog attachments;
        void Awake() {
            TextAsset asset = Resources.Load<TextAsset>("Data/attachments");
            if (asset != null) attachments = JsonUtility.FromJson<EZAttachmentCatalog>(asset.text);
            if (!durability.ContainsKey(weaponId)) durability[weaponId] = 100f;
        }
        public bool Attach(string id) {
            EZAttachmentDef def = Find(id);
            if (def == null || def.compatible == null) return false;
            bool ok = false;
            foreach (string w in def.compatible) if (w == weaponId) ok = true;
            if (!ok) return false;
            if (def.slot == "optic") optic = id;
            else if (def.slot == "muzzle") muzzle = id;
            else if (def.slot == "foregrip") foregrip = id;
            else if (def.slot == "magazine") magazine = id;
            return true;
        }
        public void Detach(string slot) {
            if (slot == "optic") optic = null;
            if (slot == "muzzle") muzzle = null;
            if (slot == "foregrip") foregrip = null;
            if (slot == "magazine") magazine = null;
        }
        public float Repair(float amount) {
            float current = durability.ContainsKey(weaponId) ? durability[weaponId] : 100f;
            durability[weaponId] = Mathf.Min(100f, current + amount);
            return durability[weaponId];
        }
        public float RecoilMul() {
            float mul = 1f;
            foreach (string id in new[] { optic, muzzle, foregrip, magazine }) {
                EZAttachmentDef def = Find(id);
                if (def != null) mul *= def.recoilMul;
            }
            return mul;
        }
        EZAttachmentDef Find(string id) {
            if (string.IsNullOrEmpty(id) || attachments?.attachments == null) return null;
            foreach (EZAttachmentDef row in attachments.attachments) if (row != null && row.id == id) return row;
            return null;
        }
    }
}

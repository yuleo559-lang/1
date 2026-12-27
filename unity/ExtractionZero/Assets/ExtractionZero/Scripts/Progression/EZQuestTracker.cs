using System.Collections.Generic;
using UnityEngine;
namespace ExtractionZero.Progression {
    public sealed class EZQuestTracker : MonoBehaviour {
        public EZQuestCatalog catalog;
        public List<EZQuestProgress> active = new List<EZQuestProgress>();
        public int xp; public int credits; public int level = 1;
        void Awake() {
            TextAsset asset = Resources.Load<TextAsset>("Data/quests");
            if (asset != null) catalog = JsonUtility.FromJson<EZQuestCatalog>(asset.text);
        }
        public bool Accept(string id) {
            EZQuestProgress row = active.Find(q => q.id == id);
            if (row == null) { row = new EZQuestProgress { id = id }; active.Add(row); }
            row.accepted = true; return true;
        }
        public void AddProgress(string id, int amount) {
            EZQuestDef def = Find(id); EZQuestProgress row = active.Find(q => q.id == id);
            if (def == null || row == null || !row.accepted || row.turnedIn) return;
            row.current = Mathf.Min(def.required, row.current + amount);
            row.completed = row.current >= def.required;
        }
        public bool TurnIn(string id) {
            EZQuestDef def = Find(id); EZQuestProgress row = active.Find(q => q.id == id);
            if (def == null || row == null || !row.completed || row.turnedIn) return false;
            row.turnedIn = true;
            if (def.rewards != null) { xp += def.rewards.xp; credits += def.rewards.credits; }
            return true;
        }
        EZQuestDef Find(string id) {
            if (catalog?.quests == null) return null;
            foreach (EZQuestDef q in catalog.quests) if (q != null && q.id == id) return q;
            return null;
        }
    }
}

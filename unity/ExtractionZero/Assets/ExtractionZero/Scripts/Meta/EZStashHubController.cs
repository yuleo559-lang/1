using ExtractionZero.Inventory;
using UnityEngine;

namespace ExtractionZero.Meta
{
    /// <summary>
    /// Hideout hub: grid stash, 9-slot loadout, four traders, credits.
    /// Scene wiring lives on EZ_StashHub prefab; UI binds in the Editor.
    /// </summary>
    public sealed class EZStashHubController : MonoBehaviour
    {
        public EZGridStash stash = new EZGridStash();
        public EZLoadoutController loadout;
        public EZTraderEconomy economy;
        public string search = "";
        public string filter = "all";

        void Awake()
        {
            EZMetaDataLoader.EnsureLoaded();
            if (loadout == null) loadout = gameObject.GetComponent<EZLoadoutController>() ?? gameObject.AddComponent<EZLoadoutController>();
            if (economy == null) economy = gameObject.GetComponent<EZTraderEconomy>() ?? gameObject.AddComponent<EZTraderEconomy>();
            economy.EnsureSeeded();
            stash.ApplySize(EZMetaDataLoader.Equipment.stash.columns, EZMetaDataLoader.Equipment.stash.rows);
        }

        public void SetFilter(string next) { filter = string.IsNullOrEmpty(next) ? "all" : next; }
        public void SetSearch(string next) { search = next ?? ""; }
        public bool Move(string uid, int x, int y) { return stash.Move(uid, x, y); }
        public bool Rotate(string uid) { return stash.Rotate(uid); }
        public bool Buy(string itemId) { return economy.Buy(stash.Grid, itemId); }
        public EZLoadoutStats RaidStats() { return loadout.ComputeStats(); }
    }
}

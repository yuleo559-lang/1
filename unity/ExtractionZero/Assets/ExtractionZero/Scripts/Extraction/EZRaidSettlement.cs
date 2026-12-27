using ExtractionZero.Inventory;
using ExtractionZero.Save;
using UnityEngine;

namespace ExtractionZero.Extraction
{
    /// <summary>
    /// Transactional raid settlement. Force-quit or death loses backpack/gear;
    /// secure container contents return to stash. Settlement IDs block duplication.
    /// </summary>
    public sealed class EZRaidSettlement : MonoBehaviour
    {
        public const string StashFile = "ez-stash.json";
        public const string LedgerFile = "ez-raid-ledger.json";
        public EZStashBlob stash = new EZStashBlob();
        public EZRaidLedger ledger;
        public EZGridInventory backpack = new EZGridInventory();
        public EZGridInventory secure = new EZGridInventory { columns = 2, rows = 2 };

        void Awake()
        {
            LoadStash();
            SettleAbandonedRaid();
        }

        public void BeginRaid()
        {
            ledger = new EZRaidLedger
            {
                raidId = "raid_" + System.DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(),
                startedAt = System.DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(),
                settled = false,
                broughtCredits = stash.credits,
                broughtBackpack = Snapshot(backpack),
                broughtSecure = Snapshot(secure),
                liveBackpack = Snapshot(backpack),
                liveSecure = Snapshot(secure)
            };
            EZAtomicSave.WriteAtomic(LedgerFile, JsonUtility.ToJson(ledger, true));
        }

        public void PersistLive()
        {
            if (ledger == null || ledger.settled) return;
            ledger.liveBackpack = Snapshot(backpack);
            ledger.liveSecure = Snapshot(secure);
            EZAtomicSave.WriteAtomic(LedgerFile, JsonUtility.ToJson(ledger, true));
        }

        public void NotifyExtracted()
        {
            if (ledger == null || ledger.settled) return;
            string settlementId = "ok_" + ledger.raidId;
            if (ledger.settlementId == settlementId) return;
            stash.items = Snapshot(backpack);
            stash.secure = Snapshot(secure);
            stash.xp += 120;
            Finish(settlementId);
        }

        public void NotifyDeath()
        {
            SettleAbandonedRaid();
        }

        public void SettleAbandonedRaid()
        {
            string json = EZAtomicSave.Read(LedgerFile);
            if (string.IsNullOrEmpty(json)) return;
            ledger = JsonUtility.FromJson<EZRaidLedger>(json);
            if (ledger == null || ledger.settled) return;
            string settlementId = "dead_" + ledger.raidId;
            if (ledger.settled || ledger.settlementId == settlementId) return;
            stash.secure = ledger.liveSecure != null && ledger.liveSecure.Length > 0 ? ledger.liveSecure : ledger.broughtSecure;
            stash.items = new EZSavedStack[0];
            Finish(settlementId);
        }

        void Finish(string settlementId)
        {
            if (ledger != null)
            {
                ledger.settled = true;
                ledger.settlementId = settlementId;
            }
            EZAtomicSave.WriteAtomic(StashFile, JsonUtility.ToJson(stash, true));
            EZAtomicSave.Delete(LedgerFile);
        }

        void LoadStash()
        {
            string json = EZAtomicSave.Read(StashFile);
            if (string.IsNullOrEmpty(json)) return;
            EZStashBlob loaded = JsonUtility.FromJson<EZStashBlob>(json);
            if (loaded != null) stash = loaded;
        }

        static EZSavedStack[] Snapshot(EZGridInventory grid)
        {
            var rows = new EZSavedStack[grid.items.Count];
            for (int i = 0; i < grid.items.Count; i++)
            {
                rows[i] = new EZSavedStack
                {
                    itemId = grid.items[i].itemId,
                    count = grid.items[i].count,
                    rotated = grid.items[i].rotated
                };
            }
            return rows;
        }
    }
}

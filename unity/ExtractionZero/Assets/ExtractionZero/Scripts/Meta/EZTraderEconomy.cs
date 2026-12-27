using System.Collections.Generic;
using ExtractionZero.Inventory;
using UnityEngine;

namespace ExtractionZero.Meta
{
    /// <summary>Four traders with LL1-LL4 stock, reputation, refresh, buy/sell multipliers.</summary>
    public sealed class EZTraderEconomy : MonoBehaviour
    {
        public EZMetaProfile profile = new EZMetaProfile();
        public List<string> transactionLog = new List<string>();
        public string selectedTraderId = "weapons";

        public void EnsureSeeded()
        {
            EZMetaDataLoader.EnsureLoaded();
            if (profile.traders != null && profile.traders.Length > 0) return;
            EZTraderDef[] defs = EZMetaDataLoader.Traders.traders ?? new EZTraderDef[0];
            profile.traders = new EZTraderRuntime[defs.Length];
            for (int i = 0; i < defs.Length; i++)
            {
                profile.traders[i] = new EZTraderRuntime { id = defs[i].id, level = 1, reputation = 0.05f, spend = 0, lastRefresh = Now() };
            }
        }

        public bool Buy(EZGridInventory stash, string itemId)
        {
            EnsureSeeded();
            EZTraderDef def = FindDef(selectedTraderId);
            EZTraderRuntime runtime = FindRuntime(selectedTraderId);
            if (def == null || runtime == null) return false;
            EZTraderStockDef offer = FindOffer(def, itemId, runtime.level);
            if (offer == null) return false;
            int price = Mathf.Max(1, Mathf.RoundToInt(offer.price * def.buyMultiplier * LevelBuy(def, runtime.level)));
            if (profile.credits < price) return false;
            if (!stash.TryAdd(itemId, 1)) return false;
            profile.credits -= price;
            runtime.spend += price;
            runtime.reputation = Mathf.Min(1f, runtime.reputation + 0.01f);
            transactionLog.Insert(0, "BUY " + itemId + " -" + price);
            return true;
        }

        public bool Sell(EZGridInventory stash, string uid, int sellPrice)
        {
            EnsureSeeded();
            EZGridStack item = stash.items.Find(row => row.uid == uid);
            if (item == null) return false;
            EZTraderDef def = FindDef(selectedTraderId);
            EZTraderRuntime runtime = FindRuntime(selectedTraderId);
            float mul = def != null ? LevelSell(def, runtime != null ? runtime.level : 1) : 0.6f;
            int value = Mathf.Max(1, Mathf.RoundToInt(sellPrice * mul)) * Mathf.Max(1, item.count);
            stash.items.Remove(item);
            profile.credits += value;
            if (runtime != null) runtime.reputation = Mathf.Min(1f, runtime.reputation + 0.008f);
            transactionLog.Insert(0, "SELL " + item.itemId + " +" + value);
            return true;
        }

        public void RefreshIfDue()
        {
            EnsureSeeded();
            long interval = (EZMetaDataLoader.Traders.refreshIntervalSec > 0 ? EZMetaDataLoader.Traders.refreshIntervalSec : 1800) * 1000L;
            foreach (EZTraderRuntime trader in profile.traders)
            {
                if (Now() - trader.lastRefresh >= interval) trader.lastRefresh = Now();
            }
        }

        EZTraderDef FindDef(string id)
        {
            EZTraderDef[] traders = EZMetaDataLoader.Traders.traders;
            if (traders == null) return null;
            foreach (EZTraderDef trader in traders) if (trader != null && trader.id == id) return trader;
            return traders.Length > 0 ? traders[0] : null;
        }

        EZTraderRuntime FindRuntime(string id)
        {
            if (profile.traders == null) return null;
            foreach (EZTraderRuntime trader in profile.traders) if (trader != null && trader.id == id) return trader;
            return profile.traders.Length > 0 ? profile.traders[0] : null;
        }

        static EZTraderStockDef FindOffer(EZTraderDef def, string itemId, int level)
        {
            if (def.stock == null) return null;
            foreach (EZTraderStockDef row in def.stock)
            {
                if (row != null && row.itemId == itemId && row.traderLevel <= level) return row;
            }
            return null;
        }

        static float LevelBuy(EZTraderDef def, int level)
        {
            if (def.levels == null) return 1f;
            foreach (EZTraderLevelDef row in def.levels) if (row != null && row.level == level) return row.buyMultiplier;
            return 1f;
        }

        static float LevelSell(EZTraderDef def, int level)
        {
            if (def.levels == null) return def.sellMultiplier;
            foreach (EZTraderLevelDef row in def.levels) if (row != null && row.level == level) return row.sellMultiplier;
            return def.sellMultiplier;
        }

        static long Now() { return System.DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(); }
    }
}

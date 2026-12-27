using ExtractionZero.Meta;
using UnityEngine;

namespace ExtractionZero.Meta
{
    public static class EZMetaDataLoader
    {
        static bool _loaded;
        static EZEquipmentCatalog _equipment;
        static EZTraderCatalog _traders;

        public static EZEquipmentCatalog Equipment { get { EnsureLoaded(); return _equipment; } }
        public static EZTraderCatalog Traders { get { EnsureLoaded(); return _traders; } }

        public static void EnsureLoaded()
        {
            if (_loaded) return;
            _loaded = true;
            _equipment = Load("Data/equipment", DefaultEquipment());
            _traders = Load("Data/traders", DefaultTraders());
        }

        static T Load<T>(string path, T fallback) where T : class
        {
            TextAsset asset = Resources.Load<TextAsset>(path);
            if (asset == null || string.IsNullOrWhiteSpace(asset.text))
            {
                Debug.LogWarning("EZMetaDataLoader missing " + path);
                return fallback;
            }
            T parsed = JsonUtility.FromJson<T>(asset.text);
            return parsed ?? fallback;
        }

        static EZEquipmentCatalog DefaultEquipment()
        {
            return new EZEquipmentCatalog
            {
                slots = new EZEquipSlotDef[0],
                stats = new EZEquipmentStats
                {
                    helmets = new EZHelmetStat[0], armors = new EZArmorStat[0], backpacks = new[]
                    {
                        new EZBackpackStat { itemId = "backpack_tactical", backpackId = "tactical", columns = 5, rows = 6, maxWeightKg = 42f }
                    },
                    rigs = new EZRigStat[0],
                    secures = new[] { new EZSecureStat { itemId = "secure_2x2", secureSize = "secure_2x2", columns = 2, rows = 2 } }
                },
                stash = new EZStashRules()
            };
        }

        static EZTraderCatalog DefaultTraders()
        {
            return new EZTraderCatalog { currency = "credits", refreshIntervalSec = 1800, traders = new EZTraderDef[0] };
        }
    }
}

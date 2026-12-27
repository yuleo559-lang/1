using System;
using UnityEngine;

namespace ExtractionZero.Data
{
    /// <summary>
    /// Loads shared/data JSON from Resources/Data. Missing or malformed files
    /// log a warning and fall back to safe defaults so Phase 1 systems still run.
    /// </summary>
    public static class SharedGameDataLoader
    {
        static bool _loaded;
        static WeaponCatalog _weapons;
        static AmmoCatalog _ammo;
        static ArmorCatalog _armor;
        static ItemCatalog _items;
        static AiFactionCatalog _factions;
        static AiEnemyCatalog _enemies;
        static AiLootCatalog _lootTables;
        static InventoryRules _inventory;
        static ContainerLootCatalog _lootContainers;
        static ExtractionRules _extraction;
        static ExtractionZero.Meta.EZTraderCatalog _traders;
        static ExtractionZero.Meta.EZEquipmentCatalog _equipment;

        public static WeaponCatalog Weapons
        {
            get { EnsureLoaded(); return _weapons; }
        }

        public static AmmoCatalog Ammo
        {
            get { EnsureLoaded(); return _ammo; }
        }

        public static ArmorCatalog Armor
        {
            get { EnsureLoaded(); return _armor; }
        }

        public static ItemCatalog Items
        {
            get { EnsureLoaded(); return _items; }
        }

        public static AiFactionCatalog Factions
        {
            get { EnsureLoaded(); return _factions; }
        }

        public static AiEnemyCatalog Enemies
        {
            get { EnsureLoaded(); return _enemies; }
        }

        public static AiLootCatalog LootTables
        {
            get { EnsureLoaded(); return _lootTables; }
        }

        public static InventoryRules Inventory
        {
            get { EnsureLoaded(); return _inventory; }
        }

        public static ContainerLootCatalog ContainerLoot
        {
            get { EnsureLoaded(); return _lootContainers; }
        }

        public static ExtractionRules Extraction
        {
            get { EnsureLoaded(); return _extraction; }
        }

        public static ExtractionZero.Meta.EZTraderCatalog Traders
        {
            get { EnsureLoaded(); return _traders; }
        }

        public static ExtractionZero.Meta.EZEquipmentCatalog Equipment
        {
            get { EnsureLoaded(); return _equipment; }
        }

        public static void EnsureLoaded()
        {
            if (_loaded) return;
            _loaded = true;
            _weapons = LoadCatalog("Data/weapons", DefaultWeapons(), ValidateWeapons);
            _ammo = LoadCatalog("Data/ammo", DefaultAmmo(), ValidateAmmo);
            _armor = LoadCatalog("Data/armor", DefaultArmor(), ValidateArmor);
            _items = LoadCatalog("Data/items", DefaultItems(), ValidateItems);
            _factions = LoadCatalog("Data/ai_factions", DefaultFactions(), ValidateFactions);
            _enemies = LoadCatalog("Data/ai_enemies", DefaultEnemies(), ValidateEnemies);
            _lootTables = LoadCatalog("Data/ai_loot_tables", DefaultLootTables(), ValidateLootTables);
            _inventory = LoadCatalog("Data/inventory_rules", DefaultInventory(), ValidateInventory);
            _lootContainers = LoadCatalog("Data/loot_tables", DefaultContainerLoot(), ValidateContainerLoot);
            _extraction = LoadCatalog("Data/extraction_rules", DefaultExtraction(), ValidateExtraction);
            _traders = LoadCatalog("Data/traders", new ExtractionZero.Meta.EZTraderCatalog { traders = new ExtractionZero.Meta.EZTraderDef[0] }, catalog => catalog.traders != null);
            _equipment = LoadCatalog("Data/equipment", new ExtractionZero.Meta.EZEquipmentCatalog { slots = new ExtractionZero.Meta.EZEquipSlotDef[0], stash = new ExtractionZero.Meta.EZStashRules() }, catalog => catalog.stash != null);
        }

        public static WeaponDefinition GetWeapon(string id)
        {
            EnsureLoaded();
            if (_weapons?.weapons != null)
            {
                for (int i = 0; i < _weapons.weapons.Length; i++)
                {
                    if (_weapons.weapons[i] != null && _weapons.weapons[i].id == id)
                    {
                        return _weapons.weapons[i];
                    }
                }
            }
            return DefaultWeapons().weapons[0];
        }

        public static AmmoDefinition GetAmmo(string id)
        {
            EnsureLoaded();
            if (_ammo?.ammo != null)
            {
                for (int i = 0; i < _ammo.ammo.Length; i++)
                {
                    if (_ammo.ammo[i] != null && _ammo.ammo[i].id == id)
                    {
                        return _ammo.ammo[i];
                    }
                }
            }
            return DefaultAmmo().ammo[3];
        }

        public static ArmorDefinition GetBodyArmor(int tier)
        {
            EnsureLoaded();
            int clamped = Mathf.Clamp(tier, 1, 6);
            if (_armor?.armor != null)
            {
                for (int i = 0; i < _armor.armor.Length; i++)
                {
                    ArmorDefinition row = _armor.armor[i];
                    if (row != null && row.slot == "body" && row.tier == clamped)
                    {
                        return row;
                    }
                }
            }
            return DefaultArmor().armor[clamped - 1];
        }

        static T LoadCatalog<T>(string resourcePath, T fallback, Func<T, bool> validate) where T : class
        {
            try
            {
                TextAsset asset = Resources.Load<TextAsset>(resourcePath);
                if (asset == null || string.IsNullOrWhiteSpace(asset.text))
                {
                    Debug.LogWarning("SharedGameDataLoader: missing Resources/" + resourcePath + ".json, using defaults.");
                    return fallback;
                }

                T parsed = JsonUtility.FromJson<T>(asset.text);
                if (parsed == null || !validate(parsed))
                {
                    Debug.LogWarning("SharedGameDataLoader: invalid " + resourcePath + ".json, using defaults.");
                    return fallback;
                }
                return parsed;
            }
            catch (Exception ex)
            {
                Debug.LogWarning("SharedGameDataLoader: failed to parse " + resourcePath + ".json (" + ex.Message + "), using defaults.");
                return fallback;
            }
        }

        static bool ValidateWeapons(WeaponCatalog catalog)
        {
            if (catalog.weapons == null || catalog.weapons.Length == 0) return false;
            foreach (WeaponDefinition weapon in catalog.weapons)
            {
                if (weapon == null || string.IsNullOrEmpty(weapon.id) || weapon.magCapacity <= 0 || weapon.fireRateRpm <= 0f)
                {
                    return false;
                }
                if (weapon.tacticalReloadSec <= 0f) weapon.tacticalReloadSec = 2.15f;
                if (weapon.emptyReloadSec <= 0f) weapon.emptyReloadSec = 2.85f;
                if (weapon.chamberCapacity < 0) weapon.chamberCapacity = 1;
                if (weapon.inspectDurationSec <= 0f) weapon.inspectDurationSec = 2.05f;
            }
            return true;
        }

        static bool ValidateAmmo(AmmoCatalog catalog)
        {
            if (catalog.ammo == null || catalog.ammo.Length == 0) return false;
            foreach (AmmoDefinition ammo in catalog.ammo)
            {
                if (ammo == null || string.IsNullOrEmpty(ammo.id) || ammo.tier < 1 || ammo.penetration < 0f) return false;
            }
            return true;
        }

        static bool ValidateArmor(ArmorCatalog catalog)
        {
            if (catalog.armor == null || catalog.armor.Length == 0) return false;
            foreach (ArmorDefinition armor in catalog.armor)
            {
                if (armor == null || string.IsNullOrEmpty(armor.id) || armor.tier < 1 || armor.maxDurability <= 0f) return false;
            }
            return true;
        }

        static bool ValidateItems(ItemCatalog catalog)
        {
            return catalog.items != null && catalog.items.Length > 0;
        }

        static bool ValidateFactions(AiFactionCatalog catalog)
        {
            return catalog.factions != null && catalog.factions.Length > 0;
        }

        static bool ValidateEnemies(AiEnemyCatalog catalog)
        {
            return catalog.enemies != null && catalog.enemies.Length >= 16;
        }

        static bool ValidateLootTables(AiLootCatalog catalog)
        {
            return catalog.tables != null && catalog.tables.Length > 0;
        }

        static bool ValidateInventory(InventoryRules rules)
        {
            if (rules.defaultBackpackColumns <= 0) rules.defaultBackpackColumns = 6;
            if (rules.rows <= 0) rules.rows = 8;
            if (rules.maxWeightKg <= 0f) rules.maxWeightKg = 42f;
            if (rules.overweightRatio <= 1f) rules.overweightRatio = 1.15f;
            return true;
        }

        static bool ValidateExtraction(ExtractionRules rules)
        {
            if (rules.raidDurationSec <= 0f) rules.raidDurationSec = 1800f;
            if (rules.extractionCountdownSec <= 0f) rules.extractionCountdownSec = 8f;
            return true;
        }

        static WeaponCatalog DefaultWeapons()
        {
            return new WeaponCatalog
            {
                weapons = new[]
                {
                    new WeaponDefinition
                    {
                        id = "m4a1",
                        displayName = "M4A1",
                        category = "assault_rifle",
                        caliber = "5.56x45mm",
                        defaultAmmoId = "556_m855a1",
                        fireModes = new[] { "semi", "auto" },
                        fireRateRpm = 800f,
                        magCapacity = 30,
                        chamberCapacity = 1,
                        tacticalReloadSec = 2.15f,
                        emptyReloadSec = 2.85f,
                        muzzleVelocityMps = 910f,
                        effectiveRangeM = 500f,
                        baseDamage = 42f,
                        verticalRecoilDeg = 0.92f,
                        horizontalRecoilDeg = 0.28f,
                        recoilRecoveryRate = 9.4f,
                        hipSpreadDeg = 2.35f,
                        adsSpreadDeg = 0.32f,
                        adsFov = 52f,
                        adsTransitionSec = 0.18f,
                        inspectDurationSec = 2.05f,
                        durabilityMax = 100f,
                        durabilityLossPerShot = 0.045f,
                        modelPath = "assets/models/assault_rifle_1.glb"
                    }
                }
            };
        }

        static AmmoCatalog DefaultAmmo()
        {
            return new AmmoCatalog
            {
                ammo = new[]
                {
                    new AmmoDefinition { id = "556_m193", displayName = "5.56x45 M193", caliber = "5.56x45mm", tier = 1, damage = 48f, penetration = 12f, armorDamage = 18f, velocityMultiplier = 1.08f, recoilModifier = 0.92f, unitValue = 42 },
                    new AmmoDefinition { id = "556_hp", displayName = "5.56x45 HP", caliber = "5.56x45mm", tier = 2, damage = 54f, penetration = 16f, armorDamage = 14f, velocityMultiplier = 0.96f, recoilModifier = 0.98f, unitValue = 68 },
                    new AmmoDefinition { id = "556_m855", displayName = "5.56x45 M855", caliber = "5.56x45mm", tier = 3, damage = 46f, penetration = 28f, armorDamage = 32f, velocityMultiplier = 1f, recoilModifier = 1f, unitValue = 95 },
                    new AmmoDefinition { id = "556_m855a1", displayName = "5.56x45 M855A1", caliber = "5.56x45mm", tier = 4, damage = 44f, penetration = 38f, armorDamage = 40f, velocityMultiplier = 1.02f, recoilModifier = 1.04f, unitValue = 168 },
                    new AmmoDefinition { id = "556_m995", displayName = "5.56x45 M995", caliber = "5.56x45mm", tier = 5, damage = 40f, penetration = 52f, armorDamage = 48f, velocityMultiplier = 1.05f, recoilModifier = 1.08f, unitValue = 420 },
                    new AmmoDefinition { id = "556_ssa_ap", displayName = "5.56x45 SSA AP", caliber = "5.56x45mm", tier = 6, damage = 38f, penetration = 64f, armorDamage = 56f, velocityMultiplier = 1.06f, recoilModifier = 1.12f, unitValue = 780 }
                }
            };
        }

        static ArmorCatalog DefaultArmor()
        {
            ArmorDefinition[] rows = new ArmorDefinition[6];
            float[] durability = { 20f, 30f, 40f, 55f, 70f, 85f };
            for (int i = 0; i < 6; i++)
            {
                rows[i] = new ArmorDefinition
                {
                    id = "body_t" + (i + 1),
                    displayName = "Body Armor T" + (i + 1),
                    slot = "body",
                    tier = i + 1,
                    maxDurability = durability[i],
                    bluntDamageRatio = 0.4f - i * 0.04f,
                    movementPenalty = 0.02f * (i + 1),
                    repairEfficiency = 0.8f - i * 0.05f,
                    baseValue = 4000 * (i + 1)
                };
            }
            return new ArmorCatalog { armor = rows };
        }

        static ItemCatalog DefaultItems()
        {
            return new ItemCatalog
            {
                items = new[]
                {
                    new ItemDefinition { id = "medkit_ai2", displayName = "AI-2 Medkit", category = "medical", width = 1, height = 1, weightKg = 0.18f, baseValue = 4200, rarity = "common", stackMax = 1 }
                }
            };
        }

        static AiFactionCatalog DefaultFactions()
        {
            return new AiFactionCatalog
            {
                factions = new[]
                {
                    new AiFactionDefinition { id = "patrol", displayName = "Patrol", hp = 80f, armorTier = 1, visionRangeM = 42f, hearingRangeM = 28f, reactionSec = 0.55f, accuracy = 0.38f, weaponPool = new[] { "mp5", "m9" } }
                }
            };
        }

        static AiEnemyCatalog DefaultEnemies()
        {
            return new AiEnemyCatalog
            {
                mapDifficulty = "normal",
                enemies = new AiEnemyDefinition[0],
                factions = new AiFactionRosterEntry[0]
            };
        }

        static AiLootCatalog DefaultLootTables()
        {
            return new AiLootCatalog { tables = new AiLootTable[0] };
        }

        static bool ValidateContainerLoot(ContainerLootCatalog catalog)
        {
            return catalog.tables != null && catalog.tables.Length > 0;
        }

        static ContainerLootCatalog DefaultContainerLoot()
        {
            return new ContainerLootCatalog { tables = new ContainerLootTable[0] };
        }

        static InventoryRules DefaultInventory()
        {
            return new InventoryRules
            {
                defaultBackpackColumns = 6,
                rows = 8,
                maxWeightKg = 42f,
                overweightRatio = 1.15f,
                allowRotate = true,
                sortOrder = new[] { "weapon", "ammo", "armor", "medical", "valuable" },
                secureContainers = new[]
                {
                    new SecureContainerRule { id = "secure_2x2", columns = 2, rows = 2 },
                    new SecureContainerRule { id = "secure_3x3", columns = 3, rows = 3 },
                    new SecureContainerRule { id = "secure_3x4", columns = 3, rows = 4 }
                }
            };
        }

        static ExtractionRules DefaultExtraction()
        {
            return new ExtractionRules();
        }
    }
}

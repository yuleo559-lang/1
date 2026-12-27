export interface WeaponDefinition {
  id: string;
  displayName: string;
  category: string;
  caliber: string;
  defaultAmmoId: string;
  fireModes: string[];
  fireRateRpm: number;
  magCapacity: number;
  chamberCapacity: number;
  tacticalReloadSec: number;
  emptyReloadSec: number;
  muzzleVelocityMps: number;
  effectiveRangeM: number;
  baseDamage: number;
  verticalRecoilDeg: number;
  horizontalRecoilDeg: number;
  recoilRecoveryRate: number;
  hipSpreadDeg: number;
  adsSpreadDeg: number;
  adsFov: number;
  adsTransitionSec: number;
  inspectDurationSec: number;
  durabilityMax: number;
  durabilityLossPerShot: number;
  modelPath: string;
  inspectStyle?: string;
  pelletCount?: number;
}

export interface AmmoDefinition {
  id: string;
  displayName: string;
  caliber: string;
  tier: number;
  damage: number;
  penetration: number;
  armorDamage: number;
  velocityMultiplier: number;
  recoilModifier: number;
  unitValue: number;
}

export interface ArmorDefinition {
  id: string;
  displayName: string;
  slot: string;
  tier: number;
  maxDurability: number;
  bluntDamageRatio: number;
  movementPenalty: number;
  repairEfficiency: number;
  baseValue: number;
}

export interface ItemDefinition {
  id: string;
  displayName: string;
  category: string;
  width: number;
  height: number;
  weightKg: number;
  baseValue: number;
  rarity: string;
  stackMax: number;
}

export interface DistanceTickTier {
  maxDistanceM: number;
  tickHz: number;
}

export interface AiFactionDefinition {
  id: string;
  displayName: string;
  hp: number;
  armorTier: number;
  visionRangeM: number;
  hearingRangeM: number;
  reactionSec: number;
  accuracy: number;
  weaponPool: string[];
  distanceTickTiers: DistanceTickTier[];
}

export interface InventoryRules {
  defaultBackpackColumns: number;
  rows: number;
  maxWeightKg: number;
  overweightRatio: number;
  allowRotate: boolean;
  sortOrder: string[];
  secureContainers: Array<{ id: string; columns: number; rows: number }>;
}

export interface ExtractionRules {
  raidDurationSec: number;
  extractionCountdownSec: number;
  dropBackpackOnDeath: boolean;
  protectSecureContainer: boolean;
  keepEquippedOnExtract: boolean;
  extractionPoints: Array<{
    id: string;
    displayName: string;
    x: number;
    z: number;
    radiusM: number;
    requiresPower: boolean;
  }>;
}

export interface SharedGameData {
  weapons: WeaponDefinition[];
  ammo: AmmoDefinition[];
  armor: ArmorDefinition[];
  items: ItemDefinition[];
  factions: AiFactionDefinition[];
  inventory: InventoryRules;
  extraction: ExtractionRules;
  enemies: unknown;
  lootTables: unknown;
  source: "json" | "defaults";
}

const DEFAULT_WEAPON: WeaponDefinition = {
  id: "m4a1",
  displayName: "M4A1",
  category: "assault_rifle",
  caliber: "5.56x45mm",
  defaultAmmoId: "556_m855a1",
  fireModes: ["semi", "auto"],
  fireRateRpm: 800,
  magCapacity: 30,
  chamberCapacity: 1,
  tacticalReloadSec: 2.15,
  emptyReloadSec: 2.85,
  muzzleVelocityMps: 910,
  effectiveRangeM: 500,
  baseDamage: 42,
  verticalRecoilDeg: 0.92,
  horizontalRecoilDeg: 0.28,
  recoilRecoveryRate: 9.4,
  hipSpreadDeg: 2.35,
  adsSpreadDeg: 0.32,
  adsFov: 52,
  adsTransitionSec: 0.18,
  inspectDurationSec: 2.05,
  durabilityMax: 100,
  durabilityLossPerShot: 0.045,
  modelPath: "assets/models/assault_rifle_1.glb",
};

const DEFAULT_AMMO: AmmoDefinition = {
  id: "556_m855a1",
  displayName: "5.56x45 M855A1",
  caliber: "5.56x45mm",
  tier: 4,
  damage: 44,
  penetration: 38,
  armorDamage: 40,
  velocityMultiplier: 1.02,
  recoilModifier: 1.04,
  unitValue: 168,
};

const DEFAULT_DATA: SharedGameData = {
  weapons: [DEFAULT_WEAPON],
  ammo: [DEFAULT_AMMO],
  armor: [
    {
      id: "body_t1_scav_vest",
      displayName: "Scav Soft Vest",
      slot: "body",
      tier: 1,
      maxDurability: 20,
      bluntDamageRatio: 0.42,
      movementPenalty: 0.02,
      repairEfficiency: 0.82,
      baseValue: 4200,
    },
  ],
  items: [],
  factions: [],
  inventory: {
    defaultBackpackColumns: 6,
    rows: 8,
    maxWeightKg: 42,
    overweightRatio: 1.15,
    allowRotate: true,
    sortOrder: ["weapon", "ammo", "armor", "medical", "valuable"],
    secureContainers: [
      { id: "secure_2x2", columns: 2, rows: 2 },
      { id: "secure_3x3", columns: 3, rows: 3 },
      { id: "secure_3x4", columns: 3, rows: 4 },
    ],
  },
  extraction: {
    raidDurationSec: 1800,
    extractionCountdownSec: 8,
    dropBackpackOnDeath: true,
    protectSecureContainer: true,
    keepEquippedOnExtract: true,
    extractionPoints: [],
  },
  enemies: { enemies: [] },
  lootTables: { tables: [] },
  source: "defaults",
};

let cached: SharedGameData | null = null;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function asString(value: unknown, fallback: string): string {
  return typeof value === "string" && value.length > 0 ? value : fallback;
}

function asStringArray(value: unknown, fallback: string[]): string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string") ? value : fallback;
}

async function fetchJson(path: string): Promise<unknown> {
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(`${path} HTTP ${response.status}`);
  }
  return response.json() as Promise<unknown>;
}

function parseWeapon(raw: unknown): WeaponDefinition | null {
  if (!isRecord(raw)) return null;
  const id = asString(raw.id, "");
  if (!id) return null;
  const magCapacity = asNumber(raw.magCapacity, 0);
  const fireRateRpm = asNumber(raw.fireRateRpm, 0);
  if (magCapacity <= 0 || fireRateRpm <= 0) return null;
  return {
    id,
    displayName: asString(raw.displayName, id),
    category: asString(raw.category, "assault_rifle"),
    caliber: asString(raw.caliber, "5.56x45mm"),
    defaultAmmoId: asString(raw.defaultAmmoId, DEFAULT_AMMO.id),
    fireModes: asStringArray(raw.fireModes, ["semi", "auto"]),
    fireRateRpm,
    magCapacity,
    chamberCapacity: Math.max(0, asNumber(raw.chamberCapacity, 1)),
    tacticalReloadSec: Math.max(0.2, asNumber(raw.tacticalReloadSec, 2.15)),
    emptyReloadSec: Math.max(0.2, asNumber(raw.emptyReloadSec, 2.85)),
    muzzleVelocityMps: Math.max(1, asNumber(raw.muzzleVelocityMps, 900)),
    effectiveRangeM: Math.max(1, asNumber(raw.effectiveRangeM, 400)),
    baseDamage: Math.max(1, asNumber(raw.baseDamage, 40)),
    verticalRecoilDeg: Math.max(0, asNumber(raw.verticalRecoilDeg, 0.9)),
    horizontalRecoilDeg: Math.max(0, asNumber(raw.horizontalRecoilDeg, 0.28)),
    recoilRecoveryRate: Math.max(0.1, asNumber(raw.recoilRecoveryRate, 9)),
    hipSpreadDeg: Math.max(0, asNumber(raw.hipSpreadDeg, 2.3)),
    adsSpreadDeg: Math.max(0, asNumber(raw.adsSpreadDeg, 0.32)),
    adsFov: Math.max(20, asNumber(raw.adsFov, 52)),
    adsTransitionSec: Math.max(0.05, asNumber(raw.adsTransitionSec, 0.18)),
    inspectDurationSec: Math.max(0.4, asNumber(raw.inspectDurationSec, 2.05)),
    durabilityMax: Math.max(1, asNumber(raw.durabilityMax, 100)),
    durabilityLossPerShot: Math.max(0, asNumber(raw.durabilityLossPerShot, 0.04)),
    modelPath: asString(raw.modelPath, DEFAULT_WEAPON.modelPath),
    inspectStyle: asString(raw.inspectStyle, "ar_mag_chamber"),
    pelletCount: Math.max(1, asNumber(raw.pelletCount, 1)),
  };
}

function parseAmmo(raw: unknown): AmmoDefinition | null {
  if (!isRecord(raw)) return null;
  const id = asString(raw.id, "");
  const tier = asNumber(raw.tier, 0);
  if (!id || tier < 1) return null;
  return {
    id,
    displayName: asString(raw.displayName, id),
    caliber: asString(raw.caliber, "5.56x45mm"),
    tier,
    damage: Math.max(1, asNumber(raw.damage, 40)),
    penetration: Math.max(0, asNumber(raw.penetration, 10)),
    armorDamage: Math.max(0, asNumber(raw.armorDamage, 10)),
    velocityMultiplier: Math.max(0.1, asNumber(raw.velocityMultiplier, 1)),
    recoilModifier: Math.max(0.1, asNumber(raw.recoilModifier, 1)),
    unitValue: Math.max(0, asNumber(raw.unitValue, 1)),
  };
}

function parseArmor(raw: unknown): ArmorDefinition | null {
  if (!isRecord(raw)) return null;
  const id = asString(raw.id, "");
  const tier = asNumber(raw.tier, 0);
  if (!id || tier < 1) return null;
  return {
    id,
    displayName: asString(raw.displayName, id),
    slot: asString(raw.slot, "body"),
    tier,
    maxDurability: Math.max(1, asNumber(raw.maxDurability, 20)),
    bluntDamageRatio: Math.max(0, asNumber(raw.bluntDamageRatio, 0.3)),
    movementPenalty: Math.max(0, asNumber(raw.movementPenalty, 0)),
    repairEfficiency: Math.max(0, asNumber(raw.repairEfficiency, 0.5)),
    baseValue: Math.max(0, asNumber(raw.baseValue, 0)),
  };
}

export async function loadSharedGameData(): Promise<SharedGameData> {
  if (cached) return cached;
  try {
    const [weaponsRaw, ammoRaw, armorRaw, itemsRaw, factionsRaw, inventoryRaw, extractionRaw, enemiesRaw, lootRaw] = await Promise.all([
      fetchJson("./data/weapons.json"),
      fetchJson("./data/ammo.json"),
      fetchJson("./data/armor.json"),
      fetchJson("./data/items.json"),
      fetchJson("./data/ai_factions.json"),
      fetchJson("./data/inventory_rules.json"),
      fetchJson("./data/extraction_rules.json"),
      fetchJson("./data/ai_enemies.json"),
      fetchJson("./data/ai_loot_tables.json"),
    ]);

    const weapons = isRecord(weaponsRaw) && Array.isArray(weaponsRaw.weapons)
      ? weaponsRaw.weapons.map(parseWeapon).filter((item): item is WeaponDefinition => item !== null)
      : [];
    const ammo = isRecord(ammoRaw) && Array.isArray(ammoRaw.ammo)
      ? ammoRaw.ammo.map(parseAmmo).filter((item): item is AmmoDefinition => item !== null)
      : [];
    const armor = isRecord(armorRaw) && Array.isArray(armorRaw.armor)
      ? armorRaw.armor.map(parseArmor).filter((item): item is ArmorDefinition => item !== null)
      : [];

    if (weapons.length === 0 || ammo.length === 0 || armor.length === 0) {
      throw new Error("shared data failed schema validation");
    }

    const inventory = isRecord(inventoryRaw)
      ? {
          defaultBackpackColumns: Math.max(1, asNumber(inventoryRaw.defaultBackpackColumns, 6)),
          rows: Math.max(1, asNumber(inventoryRaw.rows, 8)),
          maxWeightKg: Math.max(1, asNumber(inventoryRaw.maxWeightKg, 42)),
          overweightRatio: Math.max(1, asNumber(inventoryRaw.overweightRatio, 1.15)),
          allowRotate: inventoryRaw.allowRotate !== false,
          sortOrder: asStringArray(inventoryRaw.sortOrder, DEFAULT_DATA.inventory.sortOrder),
          secureContainers: Array.isArray(inventoryRaw.secureContainers)
            ? inventoryRaw.secureContainers.filter(isRecord).map((row) => ({
                id: asString(row.id, "secure"),
                columns: Math.max(1, asNumber(row.columns, 2)),
                rows: Math.max(1, asNumber(row.rows, 2)),
              }))
            : DEFAULT_DATA.inventory.secureContainers,
        }
      : DEFAULT_DATA.inventory;

    const extraction = isRecord(extractionRaw)
      ? {
          raidDurationSec: Math.max(1, asNumber(extractionRaw.raidDurationSec, 1800)),
          extractionCountdownSec: Math.max(1, asNumber(extractionRaw.extractionCountdownSec, 8)),
          dropBackpackOnDeath: extractionRaw.dropBackpackOnDeath !== false,
          protectSecureContainer: extractionRaw.protectSecureContainer !== false,
          keepEquippedOnExtract: extractionRaw.keepEquippedOnExtract !== false,
          extractionPoints: Array.isArray(extractionRaw.extractionPoints)
            ? extractionRaw.extractionPoints.filter(isRecord).map((row) => ({
                id: asString(row.id, "extract"),
                displayName: asString(row.displayName, "Extract"),
                x: asNumber(row.x, 0),
                z: asNumber(row.z, 0),
                radiusM: Math.max(0.5, asNumber(row.radiusM, 4)),
                requiresPower: row.requiresPower === true,
              }))
            : [],
        }
      : DEFAULT_DATA.extraction;

    cached = {
      weapons,
      ammo,
      armor,
      items: isRecord(itemsRaw) && Array.isArray(itemsRaw.items) ? (itemsRaw.items as ItemDefinition[]) : [],
      factions: isRecord(factionsRaw) && Array.isArray(factionsRaw.factions)
        ? (factionsRaw.factions as AiFactionDefinition[])
        : [],
      inventory,
      extraction,
      enemies: enemiesRaw,
      lootTables: lootRaw,
      source: "json",
    };
    return cached;
  } catch (error) {
    console.warn("Shared game data failed to load, using defaults.", error);
    cached = { ...DEFAULT_DATA };
    return cached;
  }
}

export function getWeapon(data: SharedGameData, id: string): WeaponDefinition {
  return data.weapons.find((weapon) => weapon.id === id) ?? data.weapons[0] ?? DEFAULT_WEAPON;
}

export function getAmmo(data: SharedGameData, id: string): AmmoDefinition {
  return data.ammo.find((ammo) => ammo.id === id) ?? data.ammo[0] ?? DEFAULT_AMMO;
}

export function getBodyArmor(data: SharedGameData, tier: number): ArmorDefinition {
  return (
    data.armor.find((armor) => armor.slot === "body" && armor.tier === tier) ??
    data.armor[0] ??
    DEFAULT_DATA.armor[0]
  );
}

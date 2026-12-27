import type { CatalogItem } from "../inventory/types";
import type { EquipmentCatalog, EquipSlotDef, EquipSlotId, LoadoutState, LoadoutStats } from "./types";
import { EMPTY_LOADOUT } from "./types";

export function defaultLoadout(): LoadoutState {
  return { ...EMPTY_LOADOUT };
}

export function slotForItem(item: CatalogItem, equipment: EquipmentCatalog): EquipSlotId | null {
  for (const slot of equipment.slots) {
    if (slot.itemIds.includes(item.id) || slot.usageEffects.includes(item.usageEffect)) return slot.id;
  }
  if (item.category === "medical") return "quickMeds";
  if (item.usageEffect === "equip_primary") return "primary";
  if (item.usageEffect === "equip_sidearm") return "secondary";
  if (item.usageEffect === "equip_melee") return "melee";
  if (item.usageEffect === "equip_helmet") return "helmet";
  if (item.usageEffect === "equip_armor") return "armor";
  if (item.usageEffect === "equip_backpack") return "backpack";
  if (item.usageEffect === "equip_rig") return "rig";
  if (item.usageEffect === "equip_secure") return "secure";
  return null;
}

export function canEquip(item: CatalogItem, slot: EquipSlotDef): boolean {
  if (slot.itemIds.includes(item.id)) return true;
  if (slot.usageEffects.includes(item.usageEffect)) return true;
  return slot.accepts.includes(item.category) && slot.usageEffects.some((effect) => item.usageEffect.startsWith(effect.split("_")[0]));
}

export function computeLoadoutStats(loadout: LoadoutState, equipment: EquipmentCatalog): LoadoutStats {
  const helmet = equipment.stats.helmets.find((row) => row.itemId === loadout.helmet);
  const armor = equipment.stats.armors.find((row) => row.itemId === loadout.armor);
  const pack = equipment.stats.backpacks.find((row) => row.itemId === loadout.backpack) ?? equipment.stats.backpacks[1];
  const rig = equipment.stats.rigs.find((row) => row.itemId === loadout.rig);
  const secure = equipment.stats.secures.find((row) => row.itemId === loadout.secure) ?? equipment.stats.secures[0];
  return {
    helmetTier: helmet?.tier ?? 0,
    armorTier: armor?.tier ?? 0,
    armorHp: (armor?.armorHp ?? 12) + (helmet?.armorHp ?? 0),
    helmetHp: helmet?.armorHp ?? 0,
    backpackId: pack.backpackId,
    backpackColumns: pack.columns,
    backpackRows: pack.rows,
    maxWeightKg: pack.maxWeightKg,
    rigSlots: rig?.slots ?? 0,
    secureSize: secure.secureSize,
    primaryWeaponId: weaponRuntimeId(loadout.primary ?? "weapon_m4a1"),
    secondaryWeaponId: weaponRuntimeId(loadout.secondary ?? "weapon_g17"),
    meleeWeaponId: weaponRuntimeId(loadout.melee ?? "weapon_combat_knife"),
    movePenalty: armor?.movePenalty ?? 0,
  };
}

export function weaponRuntimeId(itemId: string): string {
  const map: Record<string, string> = {
    weapon_m4a1: "m4a1",
    weapon_ak74: "ak74m",
    weapon_ak74m: "ak74m",
    weapon_mp5: "mp5",
    weapon_m24: "m24",
    weapon_vector: "vector",
    weapon_m870: "m870",
    weapon_g17: "g17",
    weapon_m9: "g17",
    weapon_combat_knife: "combat_knife",
  };
  return map[itemId] ?? "m4a1";
}

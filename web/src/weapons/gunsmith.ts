export interface AttachmentDef {
  id: string;
  displayName: string;
  displayNameZh: string;
  slot: "optic" | "muzzle" | "foregrip" | "magazine";
  recoilMul: number;
  adsSpeedMul: number;
  spreadMul: number;
  soundMul: number;
  capacityBonus: number;
  compatible: string[];
}

export interface SkinDef {
  id: string;
  displayName: string;
  displayNameZh: string;
  rarity: string;
  metalness: number;
  roughness: number;
  color: number;
  emissive: number;
  inspectFlourish: string;
  unlock: string;
}

export interface GunsmithState {
  weaponId: string;
  attachments: Partial<Record<AttachmentDef["slot"], string>>;
  durability: Record<string, number>;
  skinByWeapon: Record<string, string>;
  unlockedSkins: string[];
}

const KEY = "ez.gunsmith.v1";

export async function loadAttachments(): Promise<AttachmentDef[]> {
  const response = await fetch("./data/attachments.json");
  const raw = await response.json() as { attachments: AttachmentDef[] };
  return raw.attachments ?? [];
}

export async function loadSkins(): Promise<SkinDef[]> {
  const response = await fetch("./data/skins.json");
  const raw = await response.json() as { skins: SkinDef[] };
  return raw.skins ?? [];
}

export function defaultGunsmith(): GunsmithState {
  return {
    weaponId: "m4a1",
    attachments: {},
    durability: { m4a1: 100, ak74m: 100, mp5: 100, m24: 100, vector: 100, m870: 100, g17: 100, combat_knife: 100 },
    skinByWeapon: {},
    unlockedSkins: ["skin_standard", "skin_urban_camo", "skin_carbon_ops"],
  };
}

export function loadGunsmith(): GunsmithState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultGunsmith();
    return { ...defaultGunsmith(), ...JSON.parse(raw) as GunsmithState };
  } catch {
    return defaultGunsmith();
  }
}

export function saveGunsmith(state: GunsmithState): void {
  localStorage.setItem(KEY, JSON.stringify(state));
  void import("../save").then((mod) => mod.persistOfflineSave()).catch(() => undefined);
}

export function computeMods(state: GunsmithState, catalog: AttachmentDef[]): {
  recoilMul: number; adsSpeedMul: number; spreadMul: number; soundMul: number; capacityBonus: number;
} {
  let recoilMul = 1;
  let adsSpeedMul = 1;
  let spreadMul = 1;
  let soundMul = 1;
  let capacityBonus = 0;
  for (const id of Object.values(state.attachments)) {
    const def = catalog.find((row) => row.id === id);
    if (!def || !def.compatible.includes(state.weaponId)) continue;
    recoilMul *= def.recoilMul;
    adsSpeedMul *= def.adsSpeedMul;
    spreadMul *= def.spreadMul;
    soundMul *= def.soundMul;
    capacityBonus += def.capacityBonus;
  }
  return { recoilMul, adsSpeedMul, spreadMul, soundMul, capacityBonus };
}

export function attachPart(state: GunsmithState, catalog: AttachmentDef[], attachmentId: string): boolean {
  const def = catalog.find((row) => row.id === attachmentId);
  if (!def || !def.compatible.includes(state.weaponId)) return false;
  state.attachments[def.slot] = attachmentId;
  saveGunsmith(state);
  return true;
}

export function detachPart(state: GunsmithState, slot: AttachmentDef["slot"]): void {
  delete state.attachments[slot];
  saveGunsmith(state);
}

export function repairWeapon(state: GunsmithState, weaponId: string, amount = 35): number {
  const current = state.durability[weaponId] ?? 100;
  state.durability[weaponId] = Math.min(100, current + amount);
  saveGunsmith(state);
  return state.durability[weaponId];
}

export function equipSkin(state: GunsmithState, weaponId: string, skinId: string): boolean {
  if (!state.unlockedSkins.includes(skinId)) return false;
  state.skinByWeapon[weaponId] = skinId;
  saveGunsmith(state);
  return true;
}

import type { SavedStack, StashState } from "./types";

const STASH_KEY = "ez.stash.v1";
const LEDGER_KEY = "ez.raid.ledger.v1";
const SETTLED_KEY = "ez.raid.settled.v1";

export function defaultStash(): StashState {
  return {
    credits: 65000,
    xp: 0,
    secureSize: "secure_2x2",
    backpackId: "tactical",
    items: [
      { itemId: "weapon_m4a1", count: 1 },
      { itemId: "ammo_556_m855a1", count: 60 },
      { itemId: "bandage_army", count: 2 },
      { itemId: "loot_gold_chain", count: 1 },
    ],
    secure: [{ itemId: "loot_bitcoin", count: 1 }],
  };
}

export function loadStash(): StashState {
  try {
    const raw = localStorage.getItem(STASH_KEY);
    if (!raw) return defaultStash();
    const parsed = JSON.parse(raw) as StashState;
    if (!parsed || !Array.isArray(parsed.items)) return defaultStash();
    return { ...defaultStash(), ...parsed };
  } catch {
    return defaultStash();
  }
}

export function saveStash(stash: StashState): void {
  localStorage.setItem(STASH_KEY, JSON.stringify(stash));
  persistSoon();
}

export function loadLedger(): import("./types").RaidLedger | null {
  try {
    const raw = localStorage.getItem(LEDGER_KEY);
    return raw ? JSON.parse(raw) as import("./types").RaidLedger : null;
  } catch {
    return null;
  }
}

export function writeLedgerAtomic(ledger: import("./types").RaidLedger): void {
  const tempKey = `${LEDGER_KEY}.tmp`;
  localStorage.setItem(tempKey, JSON.stringify(ledger));
  localStorage.setItem(LEDGER_KEY, localStorage.getItem(tempKey) ?? JSON.stringify(ledger));
  localStorage.removeItem(tempKey);
  persistSoon();
}

export function clearLedger(): void {
  localStorage.removeItem(LEDGER_KEY);
  localStorage.removeItem(`${LEDGER_KEY}.tmp`);
}

export function alreadySettled(settlementId: string): boolean {
  try {
    const raw = localStorage.getItem(SETTLED_KEY);
    const list = raw ? JSON.parse(raw) as string[] : [];
    return list.includes(settlementId);
  } catch {
    return false;
  }
}

export function markSettled(settlementId: string): void {
  const raw = localStorage.getItem(SETTLED_KEY);
  const list = raw ? JSON.parse(raw) as string[] : [];
  if (!list.includes(settlementId)) list.push(settlementId);
  localStorage.setItem(SETTLED_KEY, JSON.stringify(list.slice(-40)));
  persistSoon();
}

function persistSoon(): void {
  void import("../save").then((mod) => mod.persistOfflineSave()).catch(() => undefined);
}

export function stacksValue(stacks: SavedStack[], valueOf: (id: string) => number): number {
  return stacks.reduce((sum, row) => sum + valueOf(row.itemId) * row.count, 0);
}

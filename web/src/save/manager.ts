export const SAVE_VERSION = 2;
export const PRIMARY_KEY = "ez.save.v2";
export const BACKUP_KEY = "ez.save.v2.bak";

export const TRACKED_KEYS = [
  "ez.meta.v1",
  "ez.stash.v1",
  "ez.progress.v1",
  "extraction-zero-phase1-settings",
  "ez.raid.ledger.v1",
  "ez.raid.settled.v1",
  "ez.gunsmith.v1",
] as const;

export interface OfflineSaveBlob {
  version: number;
  savedAt: number;
  checksum: string;
  profile: unknown;
  stash: unknown;
  equipment: unknown;
  quests: unknown;
  traders: unknown;
  currency: number;
  mapUnlocks: unknown;
  settings: unknown;
  ledger: unknown;
  settledIds: unknown;
  gunsmith: unknown;
  raw: Record<string, string | null>;
}

export interface SaveProbe {
  version: number;
  checksum: string;
  recoveredFromBackup: boolean;
  primaryOk: boolean;
  backupOk: boolean;
  currency: number;
  hasLedger: boolean;
  settledCount: number;
}

let recoveredFromBackup = false;
let lastChecksum = "";

export function checksumOf(text: string): string {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function readJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function snapshotRaw(): Record<string, string | null> {
  const raw: Record<string, string | null> = {};
  for (const key of TRACKED_KEYS) raw[key] = localStorage.getItem(key);
  return raw;
}

function buildBlob(): OfflineSaveBlob {
  const meta = readJson("ez.meta.v1") as { credits?: number; loadout?: unknown; traders?: unknown; stashGrid?: unknown } | null;
  const stash = readJson("ez.stash.v1") as { credits?: number } | null;
  const progress = readJson("ez.progress.v1") as { unlockedMaps?: unknown; quests?: unknown } | null;
  const payload = {
    version: SAVE_VERSION,
    savedAt: Date.now(),
    profile: meta,
    stash: stash ?? meta?.stashGrid ?? null,
    equipment: meta?.loadout ?? null,
    quests: progress?.quests ?? null,
    traders: meta?.traders ?? null,
    currency: meta?.credits ?? stash?.credits ?? 0,
    mapUnlocks: progress?.unlockedMaps ?? null,
    settings: readJson("extraction-zero-phase1-settings"),
    ledger: readJson("ez.raid.ledger.v1"),
    settledIds: readJson("ez.raid.settled.v1"),
    gunsmith: readJson("ez.gunsmith.v1"),
    raw: snapshotRaw(),
  };
  const checksum = checksumOf(JSON.stringify({ ...payload, checksum: "" }));
  return { ...payload, checksum };
}

function validate(blob: OfflineSaveBlob | null): blob is OfflineSaveBlob {
  if (!blob || blob.version !== SAVE_VERSION || !blob.raw) return false;
  const { checksum, ...rest } = blob;
  return checksumOf(JSON.stringify({ ...rest, checksum: "" })) === checksum;
}

function parseBlob(raw: string | null): OfflineSaveBlob | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as OfflineSaveBlob;
  } catch {
    return null;
  }
}

function hydrate(blob: OfflineSaveBlob): void {
  for (const key of TRACKED_KEYS) {
    const value = blob.raw[key];
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  }
}

export function persistOfflineSave(): OfflineSaveBlob {
  const blob = buildBlob();
  const previous = localStorage.getItem(PRIMARY_KEY);
  if (previous && validate(parseBlob(previous))) {
    localStorage.setItem(BACKUP_KEY, previous);
  }
  const encoded = JSON.stringify(blob);
  localStorage.setItem(`${PRIMARY_KEY}.tmp`, encoded);
  localStorage.setItem(PRIMARY_KEY, localStorage.getItem(`${PRIMARY_KEY}.tmp`) ?? encoded);
  localStorage.removeItem(`${PRIMARY_KEY}.tmp`);
  lastChecksum = blob.checksum;
  return blob;
}

export function recoverOfflineSave(): SaveProbe {
  recoveredFromBackup = false;
  const primary = parseBlob(localStorage.getItem(PRIMARY_KEY));
  const backup = parseBlob(localStorage.getItem(BACKUP_KEY));
  const primaryOk = validate(primary);
  const backupOk = validate(backup);
  if (primaryOk && primary) {
    hydrate(primary);
    lastChecksum = primary.checksum;
  } else if (backupOk && backup) {
    hydrate(backup);
    localStorage.setItem(PRIMARY_KEY, JSON.stringify(backup));
    recoveredFromBackup = true;
    lastChecksum = backup.checksum;
  }
  return probeOfflineSave();
}

export function corruptPrimarySave(): void {
  localStorage.setItem(PRIMARY_KEY, "{not-valid-json");
}

export function probeOfflineSave(): SaveProbe {
  const primary = parseBlob(localStorage.getItem(PRIMARY_KEY));
  const backup = parseBlob(localStorage.getItem(BACKUP_KEY));
  const meta = readJson("ez.meta.v1") as { credits?: number } | null;
  const settled = readJson("ez.raid.settled.v1");
  return {
    version: SAVE_VERSION,
    checksum: lastChecksum || primary?.checksum || "",
    recoveredFromBackup,
    primaryOk: validate(primary),
    backupOk: validate(backup),
    currency: meta?.credits ?? 0,
    hasLedger: Boolean(localStorage.getItem("ez.raid.ledger.v1")),
    settledCount: Array.isArray(settled) ? settled.length : 0,
  };
}

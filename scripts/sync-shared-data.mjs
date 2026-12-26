#!/usr/bin/env node
import { copyFileSync, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const sourceDir = join(root, "shared/data");
const unityDir = join(root, "unity/ExtractionZero/Assets/Resources/Data");
const webDir = join(root, "web/public/data");

const GUIDS = {
  "Assets/Resources": "a1c4e8b27d6f4a91b0e3c5d8f2a17460",
  "Assets/Resources/Data": "b2d5f9c38e704ba2c1f4d6e9a3b28571",
  "weapons.json": "c3e60ad49f815cb3d205e7f0b4c39682",
  "ammo.json": "d4f71be5a0926dc4e316f801c5d4a793",
  "armor.json": "e5082cf6b1a37ed5f4270912d6e5b8a4",
  "items.json": "f6193d07c2b48fe605381a23e7f6c9b5",
  "ai_factions.json": "072a4e18d3c590f716492b34f807dac6",
  "inventory_rules.json": "183b5f29e4d6a108275a3c450918ebd7",
  "extraction_rules.json": "294c603af5e7b219386b4d561a29fce8",
};

function folderMeta(guid) {
  return `fileFormatVersion: 2
guid: ${guid}
folderAsset: yes
DefaultImporter:
  externalObjects: {}
  userData: 
  assetBundleName: 
  assetBundleVariant: 
`;
}

function jsonMeta(guid) {
  return `fileFormatVersion: 2
guid: ${guid}
TextScriptImporter:
  externalObjects: {}
  userData: 
  assetBundleName: 
  assetBundleVariant: 
`;
}

function ensureDir(path) {
  mkdirSync(path, { recursive: true });
}

function writeIfMissing(path, contents) {
  if (!existsSync(path)) writeFileSync(path, contents);
}

ensureDir(join(root, "unity/ExtractionZero/Assets/Resources"));
ensureDir(unityDir);
ensureDir(webDir);

writeIfMissing(join(root, "unity/ExtractionZero/Assets/Resources.meta"), folderMeta(GUIDS["Assets/Resources"]));
writeIfMissing(join(root, "unity/ExtractionZero/Assets/Resources/Data.meta"), folderMeta(GUIDS["Assets/Resources/Data"]));

const files = readdirSync(sourceDir).filter((name) => name.endsWith(".json")).sort();
if (files.length === 0) {
  console.error("No JSON files found in shared/data");
  process.exit(1);
}

for (const name of files) {
  const src = join(sourceDir, name);
  copyFileSync(src, join(unityDir, name));
  copyFileSync(src, join(webDir, name));
  const guid = GUIDS[name] ?? createHash("md5").update(`extraction-zero:${name}`).digest("hex");
  writeIfMissing(join(unityDir, `${name}.meta`), jsonMeta(guid));
}

console.log(`Synced ${files.length} shared data files to Unity Resources and web/public/data`);

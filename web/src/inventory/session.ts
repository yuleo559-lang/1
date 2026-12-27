import type { ArtAssets } from "../assets";
import type * as THREE from "three";
import { itemMap, loadItemCatalog } from "./catalog";
import { corpseToContainer, spawnWorldContainers, type WorldContainer } from "./containers";
import { GridInventory } from "./grid";
import { loadLootTables } from "./lootTables";
import type { CatalogItem } from "./types";

export interface BackpackTier {
  id: string;
  columns: number;
  rows: number;
  maxWeightKg: number;
}

export class RaidInventorySession {
  catalog: CatalogItem[] = [];
  catalogMap = new Map<string, CatalogItem>();
  backpack: GridInventory;
  secure: GridInventory;
  containers: WorldContainer[] = [];
  activeContainer: WorldContainer | null = null;
  backpackId = "tactical";
  maxWeightKg = 42;
  sortOrder = ["weapon", "ammo", "armor", "medical", "food_water", "attachment", "material", "valuable", "quest"];
  tiers: BackpackTier[] = [
    { id: "small", columns: 4, rows: 4, maxWeightKg: 28 },
    { id: "tactical", columns: 5, rows: 6, maxWeightKg: 42 },
    { id: "military", columns: 6, rows: 8, maxWeightKg: 56 },
  ];
  searching = 0;
  searchTarget: WorldContainer | null = null;
  private tables: Awaited<ReturnType<typeof loadLootTables>> = [];
  private scene: THREE.Scene | null = null;
  private art: ArtAssets | null = null;

  constructor() {
    this.backpack = new GridInventory(5, 6, this.catalogMap);
    this.secure = new GridInventory(2, 2, this.catalogMap);
  }

  async load(scene: THREE.Scene, art: ArtAssets, difficulty = "normal"): Promise<void> {
    this.catalog = await loadItemCatalog();
    this.catalogMap = itemMap(this.catalog);
    this.backpack = new GridInventory(5, 6, this.catalogMap);
    this.secure = new GridInventory(2, 2, this.catalogMap);
    const rules = await fetch("./data/inventory_rules.json").then((res) => res.json()) as {
      backpacks?: BackpackTier[];
      defaultBackpackId?: string;
      sortOrder?: string[];
      maxWeightKg?: number;
    };
    if (rules.backpacks?.length) this.tiers = rules.backpacks;
    if (rules.sortOrder) this.sortOrder = rules.sortOrder;
    this.applyBackpack(rules.defaultBackpackId ?? "tactical");
    const tables = await loadLootTables();
    this.tables = tables;
    this.scene = scene;
    this.art = art;
    this.containers = spawnWorldContainers(scene, art, this.catalogMap, tables, difficulty);
    this.backpack.tryAdd("weapon_m4a1", 1);
    this.backpack.tryAdd("ammo_556_m855a1", 30);
    this.backpack.tryAdd("bandage_army", 2);
  }

  respawnContainers(difficulty: string, placements?: Parameters<typeof spawnWorldContainers>[5]): void {
    if (!this.scene || !this.art) return;
    for (const box of this.containers) this.scene.remove(box.mesh);
    this.containers = spawnWorldContainers(this.scene, this.art, this.catalogMap, this.tables, difficulty, placements);
    this.activeContainer = null;
  }

  applyBackpack(id: string): void {
    const tier = this.tiers.find((row) => row.id === id) ?? this.tiers[1];
    this.backpackId = tier.id;
    this.maxWeightKg = tier.maxWeightKg;
    const previous = this.backpack.snapshot();
    this.backpack = new GridInventory(tier.columns, tier.rows, this.catalogMap);
    for (const item of previous) this.backpack.tryAdd(item.itemId, item.count, item.rotated);
  }

  nearest(position: THREE.Vector3, radius = 2.3): WorldContainer | null {
    let best: WorldContainer | null = null;
    let bestDist = radius;
    for (const box of this.containers) {
      const dist = box.position.distanceTo(position);
      if (dist < bestDist) {
        best = box;
        bestDist = dist;
      }
    }
    return best;
  }

  addCorpse(id: string, position: THREE.Vector3, items: Array<{ itemId: string; count: number }>, mesh: THREE.Object3D): void {
    if (this.containers.some((row) => row.id === id)) return;
    this.containers.push(corpseToContainer(this.catalogMap, id, position, items, mesh));
  }

  carriedWeight(): number {
    return this.backpack.weightKg() + this.secure.weightKg();
  }

  encumbranceMul(): number {
    const ratio = this.carriedWeight() / Math.max(1, this.maxWeightKg);
    if (ratio <= 1) return 1;
    return Math.max(0.45, 1 - (ratio - 1) * 0.7);
  }

  probe(): Record<string, unknown> {
    return {
      backpackId: this.backpackId,
      columns: this.backpack.columns,
      rows: this.backpack.rows,
      items: this.backpack.snapshot(),
      secure: this.secure.snapshot(),
      weight: this.carriedWeight(),
      value: this.backpack.totalValue() + this.secure.totalValue(),
      containers: this.containers.map((box) => ({
        id: box.id,
        kind: box.kind,
        searched: box.searched,
        items: box.grid.snapshot(),
        pos: box.position.toArray(),
      })),
      active: this.activeContainer?.id ?? null,
    };
  }
}

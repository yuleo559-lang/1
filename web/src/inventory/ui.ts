import { GridInventory, transfer } from "./grid";
import { RARITY_COLOR, type CatalogItem, type GridId, type GridStack } from "./types";

export interface InventoryUiBindings {
  getBackpack: () => GridInventory;
  getSecure: () => GridInventory;
  getContainer: () => GridInventory | null;
  getContainerLabel: () => string;
  sortOrder: string[];
  onChanged: () => void;
  onClose: () => void;
}

const CELL = 42;

export class InventoryPanel {
  readonly root: HTMLElement;
  private drag: { from: GridId; uid: string; item: GridStack } | null = null;
  private open = false;

  constructor(private readonly bind: InventoryUiBindings) {
    this.root = document.getElementById("inventory-panel")!;
    this.root.querySelector("#btn-inv-close")?.addEventListener("click", () => this.bind.onClose());
    this.root.querySelector("#btn-inv-sort")?.addEventListener("click", () => {
      this.bind.getBackpack().autoSort(this.bind.sortOrder);
      this.bind.onChanged();
      this.render();
    });
    this.root.querySelector("#btn-inv-rotate")?.addEventListener("click", () => this.rotateDragOrSelected());
    this.root.querySelector("#btn-inv-split")?.addEventListener("click", () => this.splitSelected());
    window.addEventListener("keydown", (event) => {
      if (!this.open) return;
      if (event.code === "KeyR") {
        event.preventDefault();
        this.rotateDragOrSelected();
      }
    });
  }

  setOpen(open: boolean): void {
    this.open = open;
    this.root.classList.toggle("hidden", !open);
    if (open) this.render();
  }

  isOpen(): boolean {
    return this.open;
  }

  render(): void {
    this.paintGrid("grid-backpack", this.bind.getBackpack(), "backpack");
    this.paintGrid("grid-secure", this.bind.getSecure(), "secure");
    const container = this.bind.getContainer();
    const wrap = document.getElementById("container-column");
    if (wrap) wrap.classList.toggle("hidden", !container);
    if (container) this.paintGrid("grid-container", container, "container");
    const label = document.getElementById("container-title");
    if (label) label.textContent = this.bind.getContainerLabel();
    const weight = document.getElementById("inv-weight");
    const value = document.getElementById("inv-value");
    if (weight) weight.textContent = `${this.bind.getBackpack().weightKg().toFixed(1)} kg`;
    if (value) value.textContent = `${Math.round(this.bind.getBackpack().totalValue() + this.bind.getSecure().totalValue())}`;
  }

  rotateDragOrSelected(): void {
    if (this.drag) {
      const grid = this.gridOf(this.drag.from);
      grid?.rotate(this.drag.uid);
      const item = grid?.get(this.drag.uid);
      if (item) this.drag.item = item;
    } else {
      const first = this.bind.getBackpack().items.find((item) => item.w !== item.h);
      if (first) this.bind.getBackpack().rotate(first.uid);
    }
    this.bind.onChanged();
    this.render();
  }

  splitSelected(): void {
    const stack = this.bind.getBackpack().items.find((item) => item.count > 1) ?? this.bind.getContainer()?.items.find((item) => item.count > 1);
    if (!stack) return;
    if (this.bind.getBackpack().get(stack.uid)) this.bind.getBackpack().split(stack.uid);
    else this.bind.getContainer()?.split(stack.uid);
    this.bind.onChanged();
    this.render();
  }

  mergeSelected(): void {
    const items = this.bind.getBackpack().items;
    for (let i = 0; i < items.length; i += 1) {
      for (let j = i + 1; j < items.length; j += 1) {
        if (items[i].itemId === items[j].itemId) {
          this.bind.getBackpack().merge(items[j].uid, items[i].uid);
          this.bind.onChanged();
          this.render();
          return;
        }
      }
    }
  }

  private paintGrid(id: string, grid: GridInventory, gridId: GridId): void {
    const el = document.getElementById(id);
    if (!el) return;
    el.style.width = `${grid.columns * CELL}px`;
    el.style.height = `${grid.rows * CELL}px`;
    el.innerHTML = "";
    for (let y = 0; y < grid.rows; y += 1) {
      for (let x = 0; x < grid.columns; x += 1) {
        const cell = document.createElement("div");
        cell.className = "inv-cell";
        cell.style.left = `${x * CELL}px`;
        cell.style.top = `${y * CELL}px`;
        cell.dataset.x = String(x);
        cell.dataset.y = String(y);
        cell.addEventListener("dragover", (event) => event.preventDefault());
        cell.addEventListener("drop", (event) => {
          event.preventDefault();
          this.dropOn(gridId, x, y);
        });
        el.appendChild(cell);
      }
    }
    for (const item of grid.items) {
      const def = grid.def(item.itemId);
      const node = document.createElement("button");
      node.type = "button";
      node.className = `inv-item rarity-${def.rarity}`;
      node.draggable = true;
      node.style.left = `${item.x * CELL + 2}px`;
      node.style.top = `${item.y * CELL + 2}px`;
      node.style.width = `${item.w * CELL - 4}px`;
      node.style.height = `${item.h * CELL - 4}px`;
      node.style.borderColor = RARITY_COLOR[def.rarity];
      node.dataset.uid = item.uid;
      node.innerHTML = `<span class="inv-icon">${iconGlyph(def)}</span><span class="inv-name">${def.nameZh}</span>${item.count > 1 ? `<span class="inv-count">${item.count}</span>` : ""}`;
      node.addEventListener("dragstart", () => {
        this.drag = { from: gridId, uid: item.uid, item };
      });
      node.addEventListener("dblclick", () => {
        const other = gridId === "container" ? this.bind.getBackpack() : this.bind.getContainer();
        if (!other) return;
        transfer(grid, other, item.uid);
        this.bind.onChanged();
        this.render();
      });
      node.addEventListener("click", (event) => {
        if (event.shiftKey) {
          grid.split(item.uid);
          this.bind.onChanged();
          this.render();
        }
      });
      el.appendChild(node);
    }
  }

  private dropOn(to: GridId, x: number, y: number): void {
    if (!this.drag) return;
    const fromGrid = this.gridOf(this.drag.from);
    const toGrid = this.gridOf(to);
    if (!fromGrid || !toGrid) return;
    if (this.drag.from === to) {
      const target = toGrid.occupies(x, y, this.drag.uid);
      if (target) toGrid.merge(this.drag.uid, target.uid);
      else toGrid.move(this.drag.uid, x, y);
    } else {
      transfer(fromGrid, toGrid, this.drag.uid, x, y);
    }
    this.drag = null;
    this.bind.onChanged();
    this.render();
  }

  private gridOf(id: GridId): GridInventory | null {
    if (id === "backpack") return this.bind.getBackpack();
    if (id === "secure") return this.bind.getSecure();
    if (id === "container") return this.bind.getContainer();
    return null;
  }
}

function iconGlyph(def: CatalogItem): string {
  const glyphs: Record<string, string> = {
    weapon: "▣",
    ammo: "▤",
    armor: "⛨",
    medical: "✚",
    food_water: "◉",
    attachment: "⌘",
    material: "⬡",
    valuable: "◆",
    quest: "⚑",
  };
  return glyphs[def.category] ?? "▢";
}

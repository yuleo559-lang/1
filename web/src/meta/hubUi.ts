import { RARITY_COLOR, type CatalogItem } from "../inventory/types";
import { canEquip, computeLoadoutStats, slotForItem } from "./loadout";
import type { MetaSession } from "./profile";
import { buyFromTrader, buyPrice, sellPrice, sellToTrader, traderDef } from "./traders";
import { SLOT_ORDER, type EquipSlotId } from "./types";

const CELL = 28;

export class HubPanel {
  selectedUid: string | null = null;
  selectedSlot: EquipSlotId | null = null;

  constructor(
    private readonly meta: MetaSession,
    private readonly onChanged: () => void,
  ) {
    this.bind();
  }

  bind(): void {
    document.getElementById("btn-stash-sort")?.addEventListener("click", () => {
      this.meta.stashGrid.autoSort(["weapon", "ammo", "armor", "medical", "food_water", "attachment", "material", "valuable", "quest"]);
      this.meta.persistGrid();
      this.render();
    });
    document.getElementById("btn-stash-rotate")?.addEventListener("click", () => this.rotateSelected());
    document.getElementById("btn-stash-expand")?.addEventListener("click", () => {
      this.meta.expandStash();
      this.render();
      this.onChanged();
    });
    document.getElementById("stash-search")?.addEventListener("input", (event) => {
      this.meta.profile.search = (event.target as HTMLInputElement).value;
      this.meta.save();
      this.render();
    });
    document.getElementById("stash-filter")?.addEventListener("change", (event) => {
      this.meta.profile.filter = (event.target as HTMLSelectElement).value;
      this.meta.save();
      this.render();
    });
    document.getElementById("btn-trader-refresh")?.addEventListener("click", () => {
      const trader = this.meta.profile.traders.find((row) => row.id === this.meta.profile.selectedTraderId);
      if (trader) trader.lastRefresh = 0;
      this.meta.tickTraders();
      this.render();
    });
    document.getElementById("btn-stash-sell")?.addEventListener("click", () => this.sellSelected());
    document.getElementById("btn-stash-equip")?.addEventListener("click", () => this.equipSelected());
    document.getElementById("btn-stash-unequip")?.addEventListener("click", () => this.unequipSelected());
    window.addEventListener("keydown", (event) => {
      const screen = document.getElementById("stash-screen");
      if (!screen || screen.classList.contains("hidden")) return;
      if (event.code === "KeyR") {
        event.preventDefault();
        this.rotateSelected();
      }
    });
  }

  render(): void {
    this.meta.tickTraders();
    const credits = document.getElementById("stash-credits");
    if (credits) {
      credits.textContent = `Credits ${this.meta.profile.credits} · XP ${this.meta.profile.xp} · LV ${this.meta.profile.level} · 仓库 ${this.meta.profile.stashColumns}×${this.meta.profile.stashRows}`;
    }
    this.renderGrid();
    this.renderLoadout();
    this.renderTraders();
    this.renderLog();
    const list = document.getElementById("stash-list");
    if (list) {
      list.innerHTML = this.meta.stashGrid.items.map((row) => `<div data-stash-item="${row.uid}">${row.itemId} × ${row.count}</div>`).join("") || "<div>仓库为空</div>";
    }
  }

  private renderGrid(): void {
    const root = document.getElementById("stash-grid");
    if (!root) return;
    const grid = this.meta.stashGrid;
    root.style.gridTemplateColumns = `repeat(${grid.columns}, ${CELL}px)`;
    root.style.gridTemplateRows = `repeat(${grid.rows}, ${CELL}px)`;
    root.innerHTML = "";
    for (let y = 0; y < grid.rows; y += 1) {
      for (let x = 0; x < grid.columns; x += 1) {
        const cell = document.createElement("button");
        cell.type = "button";
        cell.className = "stash-cell";
        cell.dataset.x = String(x);
        cell.dataset.y = String(y);
        cell.addEventListener("click", () => this.onCell(x, y));
        root.appendChild(cell);
      }
    }
    const visible = new Set(this.meta.visibleItems().map((item) => item.uid));
    for (const item of grid.items) {
      const def = grid.def(item.itemId);
      const el = document.createElement("button");
      el.type = "button";
      el.className = `stash-item${this.selectedUid === item.uid ? " selected" : ""}${visible.has(item.uid) ? "" : " dimmed"}`;
      el.dataset.uid = item.uid;
      el.dataset.itemId = item.itemId;
      el.style.gridColumn = `${item.x + 1} / span ${item.w}`;
      el.style.gridRow = `${item.y + 1} / span ${item.h}`;
      el.style.borderColor = RARITY_COLOR[def.rarity];
      el.innerHTML = `<span>${def.nameZh}</span><small>${item.count > 1 ? `×${item.count}` : `${item.w}×${item.h}`}</small>`;
      el.addEventListener("click", (event) => {
        event.stopPropagation();
        this.selectedUid = item.uid;
        this.render();
      });
      root.appendChild(el);
    }
  }

  private renderLoadout(): void {
    const root = document.getElementById("loadout-slots");
    if (!root) return;
    const stats = computeLoadoutStats(this.meta.profile.loadout, this.meta.equipment);
    root.innerHTML = "";
    for (const slotId of SLOT_ORDER) {
      const def = this.meta.equipment.slots.find((row) => row.id === slotId);
      const itemId = this.meta.profile.loadout[slotId];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `loadout-slot${this.selectedSlot === slotId ? " selected" : ""}`;
      btn.dataset.slot = slotId;
      btn.innerHTML = `<strong>${def?.displayNameZh ?? slotId}</strong><span>${itemId ?? "空"}</span>`;
      btn.addEventListener("click", () => {
        this.selectedSlot = slotId;
        if (this.selectedUid) this.equipSelected(slotId);
        else this.render();
      });
      root.appendChild(btn);
    }
    const statsEl = document.getElementById("loadout-stats");
    if (statsEl) {
      statsEl.textContent = `头盔 T${stats.helmetTier} · 护甲 T${stats.armorTier} · 背包 ${stats.backpackColumns}×${stats.backpackRows} · 背心 ${stats.rigSlots} 格 · 安全箱 ${stats.secureSize} · 主武器 ${stats.primaryWeaponId}`;
    }
  }

  private renderTraders(): void {
    const tabs = document.getElementById("trader-tabs");
    const stock = document.getElementById("trader-stock");
    const bars = document.getElementById("trader-bars");
    if (!tabs || !stock) return;
    tabs.innerHTML = "";
    for (const trader of this.meta.traders.traders) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = this.meta.profile.selectedTraderId === trader.id ? "active" : "";
      btn.dataset.trader = trader.id;
      btn.textContent = trader.displayNameZh;
      btn.addEventListener("click", () => {
        this.meta.profile.selectedTraderId = trader.id;
        this.meta.save();
        this.render();
      });
      tabs.appendChild(btn);
    }
    const runtime = this.meta.profile.traders.find((row) => row.id === this.meta.profile.selectedTraderId) ?? this.meta.profile.traders[0];
    const def = traderDef(this.meta.traders, runtime.id);
    if (bars) {
      bars.innerHTML = `<div>忠诚等级 LL${runtime.level}</div><div class="bar"><i style="width:${Math.round(runtime.reputation * 100)}%"></i></div><div>声望 ${(runtime.reputation * 100).toFixed(0)} · 消费 ${runtime.spend}</div>`;
    }
    stock.innerHTML = "";
    for (const offer of runtime.stock) {
      const item = this.meta.catalog.get(offer.itemId);
      const price = buyPrice(def, runtime, offer.price);
      const row = document.createElement("div");
      row.className = "trader-offer";
      row.dataset.itemId = offer.itemId;
      row.innerHTML = `<span>${item?.nameZh ?? offer.itemId}</span><span>${price} CR · ×${offer.remaining}</span>`;
      const buy = document.createElement("button");
      buy.type = "button";
      buy.dataset.buy = offer.itemId;
      buy.textContent = "购买";
      buy.disabled = offer.remaining <= 0 || offer.price <= 0;
      buy.addEventListener("click", () => {
        buyFromTrader(this.meta.profile, this.meta.traders, this.meta.stashGrid, runtime.id, offer.itemId);
        this.meta.persistGrid();
        this.render();
        this.onChanged();
      });
      row.appendChild(buy);
      stock.appendChild(row);
    }
  }

  private renderLog(): void {
    const root = document.getElementById("trader-log");
    if (!root) return;
    root.innerHTML = this.meta.profile.log.slice(0, 8).map((row) => `<div>${row.note}</div>`).join("") || "<div>暂无交易记录</div>";
  }

  private onCell(x: number, y: number): void {
    if (!this.selectedUid) return;
    this.meta.stashGrid.move(this.selectedUid, x, y);
    this.meta.persistGrid();
    this.render();
  }

  rotateSelected(): void {
    if (!this.selectedUid) return;
    this.meta.stashGrid.rotate(this.selectedUid);
    this.meta.persistGrid();
    this.render();
  }

  equipSelected(slotId?: EquipSlotId): void {
    if (!this.selectedUid) return;
    const stack = this.meta.stashGrid.get(this.selectedUid);
    if (!stack) return;
    const def = this.meta.stashGrid.def(stack.itemId);
    const slot = slotId ?? slotForItem(def, this.meta.equipment);
    if (!slot) return;
    const slotDef = this.meta.equipment.slots.find((row) => row.id === slot);
    if (!slotDef) return;
    if (!slotDef.itemIds.includes(def.id) && slotForItem(def, this.meta.equipment) !== slot && !canEquip(def, slotDef)) return;
    const previous = this.meta.profile.loadout[slot];
    this.meta.stashGrid.remove(stack.uid);
    if (previous) this.meta.stashGrid.tryAdd(previous, 1);
    this.meta.profile.loadout[slot] = stack.itemId;
    this.selectedUid = null;
    this.meta.persistGrid();
    this.render();
    this.onChanged();
  }

  unequipSelected(): void {
    const slot = this.selectedSlot;
    if (!slot) return;
    const itemId = this.meta.profile.loadout[slot];
    if (!itemId) return;
    if (!this.meta.stashGrid.tryAdd(itemId, 1)) return;
    this.meta.profile.loadout[slot] = null;
    this.meta.persistGrid();
    this.render();
    this.onChanged();
  }

  sellSelected(): void {
    if (!this.selectedUid) return;
    sellToTrader(this.meta.profile, this.meta.traders, this.meta.stashGrid, this.meta.profile.selectedTraderId, this.selectedUid);
    this.selectedUid = null;
    this.meta.persistGrid();
    this.render();
    this.onChanged();
  }

  probe(): Record<string, unknown> {
    const stats = computeLoadoutStats(this.meta.profile.loadout, this.meta.equipment);
    return {
      credits: this.meta.profile.credits,
      xp: this.meta.profile.xp,
      level: this.meta.profile.level,
      stash: this.meta.stashGrid.snapshot(),
      columns: this.meta.stashGrid.columns,
      rows: this.meta.stashGrid.rows,
      loadout: { ...this.meta.profile.loadout },
      stats,
      traders: this.meta.profile.traders,
      log: this.meta.profile.log,
      filter: this.meta.profile.filter,
      search: this.meta.profile.search,
      visible: this.meta.visibleItems().map((item) => item.itemId),
    };
  }
}

export function sellValuePreview(meta: MetaSession, item: CatalogItem): number {
  const runtime = meta.profile.traders.find((row) => row.id === meta.profile.selectedTraderId) ?? meta.profile.traders[0];
  return sellPrice(traderDef(meta.traders, runtime.id), runtime, item);
}

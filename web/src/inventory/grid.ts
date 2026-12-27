import type { CatalogItem, GridSize, GridStack } from "./types";

let uidSeq = 1;
export function nextUid(): string {
  uidSeq += 1;
  return `itm_${uidSeq}_${Math.floor(Math.random() * 1e6)}`;
}

export class GridInventory {
  items: GridStack[] = [];

  constructor(
    public columns: number,
    public rows: number,
    private readonly catalog: Map<string, CatalogItem>,
  ) {}

  resize(size: GridSize): void {
    this.columns = size.columns;
    this.rows = size.rows;
    this.items = this.items.filter((item) => this.fits(item, item.x, item.y, item.uid));
  }

  def(itemId: string): CatalogItem {
    const found = this.catalog.get(itemId);
    if (!found) {
      return {
        id: itemId,
        name: itemId,
        nameZh: itemId,
        icon: "icon_generic",
        modelId: "crate",
        rarity: "common",
        weightKg: 0.1,
        gridW: 1,
        gridH: 1,
        baseValue: 0,
        category: "material",
        maxStack: 1,
        sellPrice: 0,
        usageEffect: "none",
      };
    }
    return found;
  }

  occupies(x: number, y: number, ignoreUid?: string): GridStack | null {
    for (const item of this.items) {
      if (ignoreUid && item.uid === ignoreUid) continue;
      if (x >= item.x && x < item.x + item.w && y >= item.y && y < item.y + item.h) return item;
    }
    return null;
  }

  fits(item: Pick<GridStack, "w" | "h">, x: number, y: number, ignoreUid?: string): boolean {
    if (x < 0 || y < 0 || x + item.w > this.columns || y + item.h > this.rows) return false;
    for (let yy = y; yy < y + item.h; yy += 1) {
      for (let xx = x; xx < x + item.w; xx += 1) {
        if (this.occupies(xx, yy, ignoreUid)) return false;
      }
    }
    return true;
  }

  findSlot(w: number, h: number): { x: number; y: number } | null {
    for (let y = 0; y <= this.rows - h; y += 1) {
      for (let x = 0; x <= this.columns - w; x += 1) {
        if (this.fits({ w, h }, x, y)) return { x, y };
      }
    }
    return null;
  }

  tryAdd(itemId: string, count = 1, rotated = false): GridStack | null {
    const def = this.def(itemId);
    let remaining = count;
    if (def.maxStack > 1) {
      for (const stack of this.items) {
        if (stack.itemId !== itemId || stack.count >= def.maxStack) continue;
        const take = Math.min(def.maxStack - stack.count, remaining);
        stack.count += take;
        remaining -= take;
        if (remaining <= 0) return stack;
      }
    }
    let last: GridStack | null = null;
    while (remaining > 0) {
      const w = rotated ? def.gridH : def.gridW;
      const h = rotated ? def.gridW : def.gridH;
      let slot = this.findSlot(w, h);
      let useRot = rotated;
      if (!slot && w !== h) {
        slot = this.findSlot(h, w);
        useRot = !rotated;
      }
      if (!slot) return last;
      const put = Math.min(def.maxStack, remaining);
      last = {
        uid: nextUid(),
        itemId,
        x: slot.x,
        y: slot.y,
        w: useRot ? def.gridH : def.gridW,
        h: useRot ? def.gridW : def.gridH,
        rotated: useRot,
        count: put,
      };
      this.items.push(last);
      remaining -= put;
    }
    return last;
  }

  remove(uid: string): GridStack | null {
    const idx = this.items.findIndex((item) => item.uid === uid);
    if (idx < 0) return null;
    return this.items.splice(idx, 1)[0] ?? null;
  }

  get(uid: string): GridStack | undefined {
    return this.items.find((item) => item.uid === uid);
  }

  move(uid: string, x: number, y: number): boolean {
    const item = this.get(uid);
    if (!item || !this.fits(item, x, y, uid)) return false;
    item.x = x;
    item.y = y;
    return true;
  }

  rotate(uid: string): boolean {
    const item = this.get(uid);
    if (!item || item.w === item.h) return false;
    const next = { w: item.h, h: item.w };
    if (!this.fits(next, item.x, item.y, uid)) {
      const slot = this.findSlot(next.w, next.h);
      if (!slot) return false;
      item.x = slot.x;
      item.y = slot.y;
    }
    item.w = next.w;
    item.h = next.h;
    item.rotated = !item.rotated;
    return true;
  }

  split(uid: string, amount?: number): GridStack | null {
    const item = this.get(uid);
    if (!item || item.count < 2) return null;
    const take = Math.max(1, Math.min(item.count - 1, amount ?? Math.floor(item.count / 2)));
    const slot = this.findSlot(item.w, item.h);
    if (!slot) return null;
    item.count -= take;
    const created: GridStack = { ...item, uid: nextUid(), x: slot.x, y: slot.y, count: take };
    this.items.push(created);
    return created;
  }

  merge(fromUid: string, toUid: string): boolean {
    const from = this.get(fromUid);
    const to = this.get(toUid);
    if (!from || !to || from.uid === to.uid || from.itemId !== to.itemId) return false;
    const max = this.def(to.itemId).maxStack;
    const space = max - to.count;
    if (space <= 0) return false;
    const moved = Math.min(space, from.count);
    to.count += moved;
    from.count -= moved;
    if (from.count <= 0) this.remove(from.uid);
    return true;
  }

  autoSort(order: string[]): void {
    const packed = [...this.items].sort((a, b) => {
      const da = this.def(a.itemId);
      const db = this.def(b.itemId);
      const ia = order.indexOf(da.category);
      const ib = order.indexOf(db.category);
      if (ia !== ib) return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
      return db.gridW * db.gridH - da.gridW * da.gridH;
    });
    this.items = [];
    for (const item of packed) {
      const slot = this.findSlot(item.w, item.h) ?? (item.w !== item.h ? this.findSlot(item.h, item.w) : null);
      if (!slot) {
        this.items.push(item);
        continue;
      }
      if (!this.fits(item, slot.x, slot.y) && item.w !== item.h) {
        item.w = item.h;
        item.h = packed.find((row) => row.uid === item.uid)?.w ?? item.w;
        item.rotated = !item.rotated;
      }
      item.x = slot.x;
      item.y = slot.y;
      this.items.push(item);
    }
  }

  weightKg(): number {
    return this.items.reduce((sum, item) => sum + this.def(item.itemId).weightKg * item.count, 0);
  }

  totalValue(): number {
    return this.items.reduce((sum, item) => sum + this.def(item.itemId).baseValue * item.count, 0);
  }

  clear(): void {
    this.items = [];
  }

  snapshot(): GridStack[] {
    return this.items.map((item) => ({ ...item }));
  }
}

export function transfer(
  from: GridInventory,
  to: GridInventory,
  uid: string,
  x?: number,
  y?: number,
): boolean {
  const item = from.get(uid);
  if (!item) return false;
  if (x !== undefined && y !== undefined) {
    if (!to.fits(item, x, y)) return false;
    from.remove(uid);
    to.items.push({ ...item, x, y });
    return true;
  }
  const slot = to.findSlot(item.w, item.h);
  if (!slot) return false;
  from.remove(uid);
  to.items.push({ ...item, x: slot.x, y: slot.y });
  return true;
}

import { expect, test } from "@playwright/test";
import { assertNoPageErrors, bootGame, debug } from "./helpers";

test.describe("Phase 2.3 grid inventory", () => {
  test("containers, rotate, split/merge, sort, weight and value", async ({ page }) => {
    await bootGame(page);
    const inv = await debug<{
      containers: Array<{ id: string; kind: string; items: unknown[] }>;
      items: Array<{ uid: string; itemId: string; w: number; h: number; count: number }>;
      weight: number;
      value: number;
    }>(page, "(api) => api.inventory()");
    const kinds = new Set(inv.containers.map((row) => row.kind));
    for (const kind of ["wooden_crate", "military_supply", "weapon_box", "medkit", "ammo_box", "safe", "locker", "rare_supply"]) {
      expect(kinds.has(kind)).toBeTruthy();
    }

    const crate = inv.containers.find((row) => row.kind === "wooden_crate")!;
    await debug(page, `(api) => api.searchContainer(${JSON.stringify(crate.id)})`);
    await expect(page.locator("#inventory-panel")).toBeVisible();
    const looted = await debug<{ items: unknown[]; weight: number; value: number }>(
      page,
      `(api) => api.lootIntoBackpack(${JSON.stringify(crate.id)})`,
    );
    expect(looted.items.length).toBeGreaterThan(inv.items.length);

    await debug(page, "(api) => api.upgradeBackpack('military')");
    const rotated = await debug<boolean>(page, "(api) => api.rotateBackpackItem()");
    expect(rotated).toBeTruthy();

    const split = await debug<{ count: number } | null>(page, "(api) => api.splitBackpackStack()");
    expect(split).toBeTruthy();
    await debug(page, "(api) => api.mergeBackpackStacks()");
    const sorted = await debug<{ items: Array<{ itemId: string }>; weight: number; value: number }>(page, "(api) => api.sortBackpack()");
    expect(sorted.weight).toBeGreaterThan(0);
    expect(sorted.value).toBeGreaterThan(0);

    await debug(page, "(api) => api.closeInventory()");
    await assertNoPageErrors(page);
  });
});

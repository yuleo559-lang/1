import { expect, test } from "@playwright/test";
import { assertNoPageErrors, bootGame, debug } from "./helpers";

test.describe("Phase 2.4 extraction loop", () => {
  test("Loop A extracts loot into persistent stash", async ({ page }) => {
    await page.addInitScript(() => {
      if (!sessionStorage.getItem("ez-cleared-a")) {
        localStorage.clear();
        sessionStorage.setItem("ez-cleared-a", "1");
      }
    });
    await bootGame(page);
    await debug(page, "(api) => api.beginRaid()");
    const crate = await debug<{ containers: Array<{ id: string; kind: string }> }>(page, "(api) => api.inventory()");
    const wooden = crate.containers.find((row) => row.kind === "wooden_crate")!;
    await debug(page, `(api) => { api.searchContainer(${JSON.stringify(wooden.id)}); api.lootIntoBackpack(${JSON.stringify(wooden.id)}); api.putSecure("loot_gold_chain"); api.closeInventory(); }`);
    await debug(page, "(api) => api.killEnemy(0)");
    await debug(page, "(api) => { api.teleport(0, 32); api.setRaidTime(5); }");
    const extract = await debug<{ summary: { success: boolean; lootValue: number } | null }>(page, "(api) => api.extractTick(8.4)");
    expect(extract.summary?.success).toBeTruthy();
    expect((extract.summary?.lootValue ?? 0) > 0).toBeTruthy();
    const stash = await debug<{ items: Array<{ itemId: string }>; secure: Array<{ itemId: string }>; xp: number }>(page, "(api) => api.stash()");
    expect(stash.xp).toBeGreaterThan(0);
    expect(stash.items.length + stash.secure.length).toBeGreaterThan(0);
    await expect(page.locator("#raid-summary")).toBeVisible();
    await assertNoPageErrors(page);
  });

  test("Loop B death and reload preserve only the secure container", async ({ page }) => {
    await page.addInitScript(() => {
      if (!sessionStorage.getItem("ez-cleared-b")) {
        localStorage.clear();
        sessionStorage.setItem("ez-cleared-b", "1");
      }
    });
    await bootGame(page);
    await debug(page, "(api) => api.beginRaid()");
    await debug(page, "(api) => { api.putBackpack('loot_gpu', 1); api.putSecure('loot_bitcoin'); }");
    const death = await debug<{ success: boolean; kept: Array<{ itemId: string }>; lost: Array<{ itemId: string }> }>(page, "(api) => api.killPlayer()");
    expect(death.success).toBeFalsy();
    expect(death.kept.some((row) => row.itemId === "loot_bitcoin")).toBeTruthy();
    expect(death.lost.some((row) => row.itemId === "loot_gpu" || row.itemId === "weapon_m4a1")).toBeTruthy();
    const stashAfterDeath = await debug<{ items: unknown[]; secure: Array<{ itemId: string }> }>(page, "(api) => api.stash()");
    expect(stashAfterDeath.secure.some((row) => row.itemId === "loot_bitcoin")).toBeTruthy();
    expect(stashAfterDeath.items.length).toBe(0);

    await debug(page, "(api) => api.beginRaid()");
    await debug(page, "(api) => { api.putBackpack('weapon_ak74', 1); api.putSecure('valuable_watch'); api.extractTick(0.3); }");
    await page.reload();
    await bootGame(page);
    const summary = await debug<{ success: boolean; kept: Array<{ itemId: string }> } | null>(page, "(api) => api.summary()");
    const stashReload = await debug<{ items: unknown[]; secure: Array<{ itemId: string }> }>(page, "(api) => api.stash()");
    expect(summary?.success ?? false).toBeFalsy();
    expect(stashReload.secure.some((row) => row.itemId === "valuable_watch" || row.itemId === "loot_bitcoin")).toBeTruthy();
    expect(stashReload.items.length).toBe(0);
    const stashAgain = await debug<{ secure: Array<{ itemId: string; count: number }> }>(page, "(api) => api.stash()");
    const bitcoinCount = stashAgain.secure.filter((row) => row.itemId === "valuable_watch").reduce((sum, row) => sum + row.count, 0);
    expect(bitcoinCount).toBeLessThanOrEqual(1);
    await assertNoPageErrors(page);
  });
});

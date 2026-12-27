import { expect, test } from "@playwright/test";
import { assertNoPageErrors, debug } from "./helpers";

async function bootHub(page: import("@playwright/test").Page): Promise<void> {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await page.goto("/");
  await page.waitForFunction(() => {
    const debugApi = (window as Window & { __EZ_DEBUG__?: { meta?: () => unknown } }).__EZ_DEBUG__;
    return Boolean(debugApi?.meta?.());
  }, null, { timeout: 90000 });
  await page.click("#btn-stash");
  await expect(page.locator("#stash-screen")).toBeVisible();
  (page as typeof page & { ezErrors?: string[] }).ezErrors = errors;
}

test.describe("Phase 3 stash, loadout, traders", () => {
  test("grid stash, equip, buy/sell, credits, persistence", async ({ page }) => {
    await page.addInitScript(() => {
      if (!sessionStorage.getItem("ez-cleared-p3")) {
        localStorage.clear();
        sessionStorage.setItem("ez-cleared-p3", "1");
      }
    });
    await bootHub(page);

    const before = await debug<{
      stash: Array<{ uid: string; itemId: string; x: number; y: number; w: number; h: number }>;
      credits: number;
      columns: number;
      rows: number;
    }>(page, "(api) => api.meta()");
    expect(before.columns).toBe(10);
    expect(before.rows).toBe(14);
    expect(before.stash.length).toBeGreaterThan(0);

    const movable = before.stash.find((row) => row.itemId === "loot_gold_chain") ?? before.stash[0];
    const moved = await debug<boolean>(page, `(api) => api.stashMove(${JSON.stringify(movable.uid)}, 8, 10)`);
    expect(moved).toBeTruthy();

    const rotated = await debug<boolean>(page, "(api) => api.stashRotate()");
    expect(rotated).toBeTruthy();

    const filtered = await debug<string[]>(page, "(api) => api.stashFilter('weapon')");
    expect(filtered.every((id) => id.startsWith("weapon_"))).toBeTruthy();
    await debug(page, "(api) => api.stashFilter('all')");

    const searched = await debug<string[]>(page, "(api) => api.stashSearch('gold')");
    expect(searched.some((id) => id.includes("gold"))).toBeTruthy();
    await debug(page, "(api) => api.stashSearch('')");

    const sorted = await debug<Array<{ itemId: string }>>(page, "(api) => api.stashSort()");
    expect(sorted.length).toBeGreaterThan(0);

    await debug(page, "(api) => api.traderBuy('weapon_mp5', 'weapons')");
    const afterBuy = await debug<{ credits: number; stash: Array<{ itemId: string }>; loadout: { primary: string | null } }>(page, "(api) => api.meta()");
    expect(afterBuy.credits).toBeLessThan(before.credits);
    expect(afterBuy.stash.some((row) => row.itemId === "weapon_mp5")).toBeTruthy();

    await debug(page, "(api) => api.stashEquip('weapon_mp5', 'primary')");
    const equipped = await debug<{ loadout: { primary: string | null }; stats: { primaryWeaponId: string } }>(page, "(api) => api.meta()");
    expect(equipped.loadout.primary).toBe("weapon_mp5");
    expect(equipped.stats.primaryWeaponId).toBe("mp5");

    const creditsAfterEquip = (await debug<{ credits: number }>(page, "(api) => api.meta()")).credits;
    await debug(page, "(api) => api.traderSell('loot_gold_chain')");
    const afterSell = await debug<{ credits: number; stash: Array<{ itemId: string }> }>(page, "(api) => api.meta()");
    expect(afterSell.credits).toBeGreaterThan(creditsAfterEquip);

    await debug(page, "(api) => api.traderRefresh()");
    const persistedCredits = afterSell.credits;
    await page.reload();
    await bootHub(page);
    const reloaded = await debug<{ credits: number; loadout: { primary: string | null }; stash: Array<{ itemId: string }> }>(page, "(api) => api.meta()");
    expect(reloaded.credits).toBe(persistedCredits);
    expect(reloaded.loadout.primary).toBe("weapon_mp5");
    await expect(page.locator("#trader-tabs")).toContainText("武器商人");
    await expect(page.locator("#trader-tabs")).toContainText("装备商人");
    await expect(page.locator("#trader-tabs")).toContainText("医疗商人");
    await expect(page.locator("#trader-tabs")).toContainText("材料商人");
    await assertNoPageErrors(page);
  });
});

import { expect, test } from "@playwright/test";
import { assertNoPageErrors, debug } from "./helpers";

async function bootHub(page: import("@playwright/test").Page): Promise<void> {
  await page.goto("/");
  await page.waitForFunction(() => {
    const debugApi = (window as Window & { __EZ_DEBUG__?: { meta?: () => unknown; progression?: () => unknown } }).__EZ_DEBUG__;
    return Boolean(debugApi?.meta?.() && debugApi?.progression?.());
  }, null, { timeout: 90000 });
  await page.click("#btn-stash");
  await expect(page.locator("#stash-screen")).toBeVisible();
}

test.describe("Phase 3.1 quests, progression, maps", () => {
  test("quest turn-in, XP level, and distinct map squads", async ({ page }) => {
    await page.addInitScript(() => {
      if (!sessionStorage.getItem("ez-cleared-p31")) {
        localStorage.clear();
        sessionStorage.setItem("ez-cleared-p31", "1");
      }
    });
    await bootHub(page);

    await debug(page, "(api) => api.acceptQuest('q_kill_scavs')");
    const accepted = await debug<{ quests: Array<{ id: string; accepted: boolean; current: number }> }>(page, "(api) => api.progression()");
    expect(accepted.quests.some((row) => row.id === "q_kill_scavs" && row.accepted)).toBeTruthy();

    await debug(page, "(api) => api.bumpQuest('q_kill_scavs', 3)");
    const progressed = await debug<{ quests: Array<{ id: string; completed: boolean; current: number }> }>(page, "(api) => api.progression()");
    expect(progressed.quests.find((row) => row.id === "q_kill_scavs")?.completed).toBeTruthy();

    const before = await debug<{ credits: number }>(page, "(api) => api.meta()");
    const turned = await debug<{ ok: boolean }>(page, "(api) => api.turnInQuest('q_kill_scavs')");
    expect(turned.ok).toBeTruthy();
    const afterQuest = await debug<{ xp: number; credits: number }>(page, "(api) => ({ xp: api.progression().xp, credits: api.meta().credits })");
    expect(afterQuest.xp).toBeGreaterThan(0);
    expect(afterQuest.credits).toBeGreaterThan(before.credits);

    await debug(page, "(api) => api.addXp(900)");
    const leveled = await debug<{ level: number; xp: number }>(page, "(api) => api.progression()");
    expect(leveled.level).toBeGreaterThan(1);

    await debug(page, "(api) => api.unlockMaps()");
    const forest = await debug<{ signature: string; enemyIds: string[]; layout: string }>(page, "async (api) => api.loadMap('forest_outskirts')");
    const industrial = await debug<{ signature: string; enemyIds: string[]; layout: string; enemyCount: number }>(page, "async (api) => api.loadMap('abandoned_industrial')");
    const bunker = await debug<{ signature: string; enemyIds: string[]; layout: string; enemyCount: number }>(page, "async (api) => api.loadMap('underground_facility')");
    expect(forest.layout).not.toBe(industrial.layout);
    expect(industrial.signature).not.toBe(bunker.signature);
    expect(industrial.enemyIds.join(",")).not.toBe(bunker.enemyIds.join(","));
    expect(bunker.enemyCount).toBeGreaterThan(industrial.enemyCount);
    await expect(page.locator("#map-select")).toContainText("废弃工业区");
    await expect(page.locator("#quest-list")).toContainText("清剿拾荒者");
    await assertNoPageErrors(page);
  });
});

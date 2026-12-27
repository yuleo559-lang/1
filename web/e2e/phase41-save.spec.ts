import { expect, test } from "@playwright/test";
import { assertNoPageErrors, bootGame, debug } from "./helpers";

test.describe("Phase 4.1 offline save reliability", () => {
  test("corruption fallback, mid-raid reload death, idempotent settlement", async ({ page }) => {
    await page.addInitScript(() => {
      if (!sessionStorage.getItem("ez-cleared-p41")) {
        localStorage.clear();
        sessionStorage.setItem("ez-cleared-p41", "1");
      }
    });
    await bootGame(page);
    await debug(page, "(api) => api.persistSave()");
    await debug(page, "(api) => api.addXp(25)");
    await debug(page, "(api) => api.persistSave()");
    const before = await debug<{ currency: number; primaryOk: boolean }>(page, "(api) => api.saveProbe()");
    expect(before.primaryOk).toBeTruthy();

    await debug(page, "(api) => api.corruptSave()");
    await page.reload();
    await bootGame(page);
    const recovered = await debug<{ recoveredFromBackup: boolean; primaryOk: boolean }>(page, "(api) => api.saveProbe()");
    expect(recovered.recoveredFromBackup || recovered.primaryOk).toBeTruthy();
    const progress = await debug<{ xp: number }>(page, "(api) => api.progression()");
    expect(progress.xp).toBeGreaterThanOrEqual(0);

    await debug(page, "(api) => api.beginRaid()");
    await debug(page, "(api) => { api.putBackpack('loot_gpu', 1); api.putSecure('loot_bitcoin'); api.extractTick(0.2); }");
    await debug(page, "(api) => api.persistSave()");
    await page.reload();
    await bootGame(page);
    const afterReload = await debug<{ items: Array<{ itemId: string }>; secure: Array<{ itemId: string }> }>(page, "(api) => api.stash()");
    expect(afterReload.items.some((row) => row.itemId === "loot_gpu")).toBeFalsy();
    expect(afterReload.secure.some((row) => row.itemId === "loot_bitcoin")).toBeTruthy();

    await debug(page, "(api) => api.beginRaid()");
    await debug(page, "(api) => { api.putSecure('valuable_watch'); api.teleport(0, 32); api.setRaidTime(5); }");
    const first = await debug<{ summary: { success: boolean; settlementId: string } | null }>(page, "(api) => api.extractTick(8.4)");
    expect(first.summary?.success).toBeTruthy();
    const stashOnce = await debug<{ items: unknown[]; secure: Array<{ itemId: string }> }>(page, "(api) => api.stash()");
    await debug(page, "(api) => api.settleAgain()");
    await debug(page, "(api) => api.settleAgain()");
    const stashTwice = await debug<{ items: unknown[]; secure: Array<{ itemId: string }> }>(page, "(api) => api.stash()");
    expect(stashTwice.items.length).toBe(stashOnce.items.length);
    expect(stashTwice.secure.length).toBe(stashOnce.secure.length);
    await assertNoPageErrors(page);
  });
});

import { expect, test } from "@playwright/test";
import { debug } from "./helpers";

async function bootHub(page: import("@playwright/test").Page): Promise<void> {
  await page.goto("/");
  await page.waitForFunction(() => {
    const debugApi = (window as Window & { __EZ_DEBUG__?: { gunsmith?: () => unknown; meta?: () => unknown } }).__EZ_DEBUG__;
    return Boolean(debugApi?.gunsmith?.() && debugApi?.meta?.());
  }, null, { timeout: 90000 });
  await page.click("#btn-stash");
  await expect(page.locator("#stash-screen")).toBeVisible();
}

test.describe("Phase 3.2 gunsmith, skins, inspect", () => {
  test("switch weapons, attach, repair, skins, unique inspect", async ({ page }) => {
    await page.addInitScript(() => {
      if (!sessionStorage.getItem("ez-cleared-p32")) {
        localStorage.clear();
        sessionStorage.setItem("ez-cleared-p32", "1");
      }
    });
    await bootHub(page);
    await page.screenshot({ path: "/opt/cursor/artifacts/phase3_hub_stash_traders.png" });

    await debug(page, "(api) => api.switchWeapon('m24')");
    const sniper = await debug<{ weaponId: string }>(page, "(api) => api.gunsmith()");
    expect(sniper.weaponId).toBe("m24");

    const attached = await debug<boolean>(page, "(api) => api.attach('attach_scope_4x')");
    expect(attached).toBeTruthy();
    const afterAttach = await debug<{ attachments: { optic?: string } }>(page, "(api) => api.gunsmith()");
    expect(afterAttach.attachments.optic).toBe("attach_scope_4x");

    await debug(page, "(api) => api.wearGun(30)");
    const worn = await debug<number>(page, "(api) => api.gunsmith().durability.m24");
    expect(worn).toBeLessThan(100);
    const repaired = await debug<number>(page, "(api) => api.repairGun()");
    expect(repaired).toBeGreaterThan(worn);

    await debug(page, "(api) => api.unlockSkin('skin_desert_gold')");
    const skinned = await debug<boolean>(page, "(api) => api.equipSkin('skin_desert_gold')");
    expect(skinned).toBeTruthy();

    await debug(page, "(api) => api.beginRaid()");
    await debug(page, "(api) => { api.setFirstPerson(true); api.switchWeapon('m4a1'); api.inspect(); }");
    await page.waitForTimeout(250);
    const arInspect = await debug<string>(page, "(api) => api.inspectProbe()");
    await debug(page, "(api) => { api.switchWeapon('m870'); api.inspect(); }");
    await page.waitForTimeout(250);
    const shotgunInspect = await debug<string>(page, "(api) => api.inspectProbe()");
    await debug(page, "(api) => { api.switchWeapon('combat_knife'); api.inspect(); }");
    await page.waitForTimeout(250);
    const knifeInspect = await debug<string>(page, "(api) => api.inspectProbe()");
    expect(arInspect).toContain("ar_mag_chamber");
    expect(shotgunInspect).toContain("shotgun_pump");
    expect(knifeInspect).toContain("knife_flip");
    expect(arInspect.split(":")[1]).not.toBe(shotgunInspect.split(":")[1]);

    await page.evaluate(() => {
      document.getElementById("raid-summary")?.classList.add("hidden");
      document.getElementById("stash-screen")?.classList.remove("hidden");
    });
    await debug(page, "(api) => { api.switchWeapon('m4a1'); api.unlockSkin('skin_desert_gold'); api.equipSkin('skin_desert_gold'); api.openStash(); }");
    await page.screenshot({ path: "/opt/cursor/artifacts/phase3_gunsmith_skins.png" });
    await expect(page.locator("#gunsmith-stats")).toContainText("SKIN");
    await expect(page.locator("#skin-gallery")).toContainText("沙漠金");
  });
});

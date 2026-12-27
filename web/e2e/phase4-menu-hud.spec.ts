import { expect, test } from "@playwright/test";
import { assertNoPageErrors, debug } from "./helpers";

test.describe("Phase 4 main menu, HUD, settings", () => {
  test("menu entries, clean HUD, settings persist", async ({ page }) => {
    await page.addInitScript(() => {
      if (!sessionStorage.getItem("ez-cleared-p4")) {
        localStorage.clear();
        sessionStorage.setItem("ez-cleared-p4", "1");
      }
    });
    await page.goto("/");
    await page.waitForFunction(() => Boolean((window as Window & { __EZ_DEBUG__?: { meta?: () => unknown } }).__EZ_DEBUG__?.meta?.()), null, { timeout: 90000 });
    await expect(page.locator("#boot-screen")).toBeVisible();
    for (const id of ["btn-deploy", "btn-continue", "btn-stash", "btn-menu-loadout", "btn-menu-traders", "btn-menu-quests", "btn-menu-gunsmith", "btn-menu-settings", "btn-menu-exit"]) {
      await expect(page.locator(`#${id}`)).toBeVisible();
    }

    await page.click("#btn-menu-settings");
    await expect(page.locator("#settings-modal")).toBeVisible();
    await page.locator("#sens-general").fill("1.4");
    await page.locator("#sens-general").dispatchEvent("input");
    await page.locator("#vol-master").fill("0.4");
    await page.locator("#vol-master").dispatchEvent("input");
    await page.locator("#default-fp").check();
    await page.click("#quality-mode button[data-quality='low']");
    await page.click("#btn-close-settings");

    await page.reload();
    await page.waitForFunction(() => Boolean((window as Window & { __EZ_DEBUG__?: { settingsProbe?: () => unknown } }).__EZ_DEBUG__?.settingsProbe?.()), null, { timeout: 90000 });
    const persisted = await debug<{ generalSensitivity: number; masterVolume: number; defaultFirstPerson: boolean; quality: string; showFps: boolean }>(
      page,
      "(api) => api.settingsProbe()",
    );
    expect(persisted.generalSensitivity).toBeCloseTo(1.4, 2);
    expect(persisted.masterVolume).toBeCloseTo(0.4, 2);
    expect(persisted.defaultFirstPerson).toBeTruthy();
    expect(persisted.quality).toBe("low");
    expect(persisted.showFps).toBeFalsy();

    await page.click("#btn-menu-gunsmith");
    await expect(page.locator("#stash-screen")).toBeVisible();
    await expect(page.locator("#gunsmith-stats")).toBeVisible();
    await page.evaluate(() => document.getElementById("btn-stash-deploy")?.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    await expect(page.locator("#hud")).toBeVisible();
    await expect(page.locator("#fps-hud")).toBeHidden();
    await expect(page.locator("#hp-fill")).toBeVisible();
    await expect(page.locator("#armor-fill")).toBeVisible();
    await expect(page.locator("#stamina-fill")).toBeVisible();
    await expect(page.locator("#weapon-ammo")).toBeVisible();
    await expect(page.locator("#weapon-mode")).toBeVisible();
    await expect(page.locator("#weapon-name")).toBeVisible();
    await expect(page.locator("#minimap-canvas")).toBeVisible();
    const hud = await debug<{ fpsHidden: boolean; weapon: string; ammo: string }>(page, "(api) => api.hudProbe()");
    expect(hud.fpsHidden).toBeTruthy();
    expect(hud.weapon.length).toBeGreaterThan(0);
    expect(hud.ammo).toContain("/");
    await page.evaluate(() => document.getElementById("btn-map-toggle")?.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    await expect(page.locator("#minimap")).toHaveClass(/collapsed/);
    const bodyText = await page.locator("body").innerText();
    expect(bodyText).not.toMatch(/FPS \d+/);
    await assertNoPageErrors(page);
  });
});

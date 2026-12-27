import { expect, test } from "@playwright/test";
import { assertNoPageErrors, bootGame, debug } from "./helpers";

test.describe("Phase 3.3 environment and art upgrade", () => {
  test("enterable interior, lighting, loot, weather, prone grounding", async ({ page }) => {
    await bootGame(page);
    const outdoor = await debug<{ indoor: boolean; landmarkCount: number; weatherParticles: number; doorColliderCount: number; elevationCount: number }>(
      page,
      "(api) => api.environment()",
    );
    expect(outdoor.landmarkCount).toBeGreaterThan(0);
    expect(outdoor.weatherParticles).toBeGreaterThan(100);
    expect(outdoor.doorColliderCount).toBeGreaterThan(0);
    expect(outdoor.elevationCount).toBeGreaterThan(0);
    expect(outdoor.indoor).toBeFalsy();

    await debug(page, "(api) => { api.teleport(0.1, 18.4); }");
    await page.waitForTimeout(200);
    await debug(page, "(api) => { api.teleport(0.05, 0.2); }");
    await page.waitForTimeout(1400);
    const indoor = await debug<{ indoor: boolean; indoorBlend: number; sunIntensity: number; interiorLight: number }>(
      page,
      "(api) => api.environment()",
    );
    expect(indoor.indoor).toBeTruthy();
    expect(indoor.indoorBlend).toBeGreaterThan(0.2);
    expect(indoor.interiorLight).toBeGreaterThan(4);

    const inv = await debug<{ containers: Array<{ kind: string; pos: number[]; label?: string }> }>(page, "(api) => api.inventory()");
    const interiorLoot = inv.containers.filter((row) => Math.abs(row.pos[0]) < 5.2 && row.pos[2] > -8.5 && row.pos[2] < 8.5);
    expect(interiorLoot.length).toBeGreaterThanOrEqual(3);

    await debug(page, "(api) => { api.setFirstPerson(false); api.setStance('prone'); api.capturePose('prone'); }");
    await page.waitForTimeout(350);
    const prone = await debug<{ lowestY: number; stance: string }>(page, "(api) => api.proneGround()");
    expect(prone.stance).toBe("prone");
    expect(Math.abs(prone.lowestY)).toBeLessThan(0.08);

    const canvas = await page.evaluate(() => {
      const el = document.getElementById("game-canvas") as HTMLCanvasElement | null;
      return { w: el?.width ?? 0, h: el?.height ?? 0 };
    });
    expect(canvas.w).toBeGreaterThan(100);
    expect(canvas.h).toBeGreaterThan(100);
    await assertNoPageErrors(page);
  });
});

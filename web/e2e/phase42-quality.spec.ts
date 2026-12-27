import { expect, test } from "@playwright/test";
import { assertNoPageErrors, bootGame, debug } from "./helpers";

test.describe("Phase 4.2 quality presets", () => {
  test("Low Medium High change renderer and camera runtime values", async ({ page }) => {
    await bootGame(page);
    const low = await debug<{ pixelRatio: number; shadowMapSize: number; cameraFar: number; aiTickScale: number; postProcessing: boolean }>(
      page,
      "(api) => api.setQuality('low')",
    );
    const high = await debug<{ pixelRatio: number; shadowMapSize: number; cameraFar: number; aiTickScale: number; postProcessing: boolean }>(
      page,
      "(api) => api.setQuality('high')",
    );
    const medium = await debug<{ pixelRatio: number; shadowMapSize: number; cameraFar: number; aiTickScale: number }>(
      page,
      "(api) => api.setQuality('medium')",
    );
    expect(low.shadowMapSize).toBe(512);
    expect(high.shadowMapSize).toBe(2048);
    expect(medium.shadowMapSize).toBe(1024);
    expect(low.cameraFar).toBe(140);
    expect(high.cameraFar).toBe(280);
    expect(low.aiTickScale).toBeLessThan(high.aiTickScale);
    expect(low.postProcessing).toBeFalsy();
    expect(high.postProcessing).toBeTruthy();
    expect(low.pixelRatio).toBeLessThanOrEqual(high.pixelRatio);
    await assertNoPageErrors(page);
  });
});

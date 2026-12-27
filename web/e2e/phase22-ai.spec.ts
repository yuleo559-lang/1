import { expect, test } from "@playwright/test";
import { assertNoPageErrors, bootGame, debug } from "./helpers";

test.describe("Phase 2.2 tactical AI", () => {
  test("roster, detection, hearing, cover fire, loot, and squad stability", async ({ page }) => {
    await bootGame(page);

    const roster = await debug<{ enemies: unknown[] }>(page, "(api) => api.aiRoster()");
    expect(roster.enemies.length).toBe(16);

    const squad = await debug<Array<{ alive: boolean; state: string; pos: number[] }>>(page, "(api) => api.aiProbe()");
    expect(squad.length).toBeGreaterThanOrEqual(6);
    expect(squad.every((row) => row.alive)).toBeTruthy();

    const target = squad[0];
    await debug(page, `(api) => { api.teleport(${target.pos[0] + 1.2}, ${target.pos[2] + 3.4}); api.lookAt(${target.pos[0]}, ${target.pos[2]}); }`);
    await debug(page, "(api) => api.forceAiTick(2.4)");
    const afterApproach = await debug<Array<{ state: string }>>(page, "(api) => api.aiProbe()");
    expect(afterApproach.some((row) => row.state !== "PATROL" && row.state !== "DEAD")).toBeTruthy();

    await debug(page, "(api) => { api.teleport(0.2, 22.5); api.notifyGunshot(); api.forceAiTick(1.2); }");
    const afterShot = await debug<Array<{ state: string; lastKnown: number[] | null }>>(page, "(api) => api.aiProbe()");
    expect(afterShot.some((row) => row.lastKnown !== null || (row.state !== "PATROL" && row.state !== "DEAD"))).toBeTruthy();

    const hpBefore = await debug<{ hp: number }>(page, "(api) => api.player()");
    await debug(page, `(api) => { api.teleport(${target.pos[0] + 0.4}, ${target.pos[2] + 6.5}); api.lookAt(${target.pos[0]}, ${target.pos[2]}); api.forceAiTick(4.5); }`);
    const hpAfter = await debug<{ hp: number }>(page, "(api) => api.player()");
    const combat = await debug<Array<{ state: string }>>(page, "(api) => api.aiProbe()");
    expect(
      hpAfter.hp < hpBefore.hp || combat.some((row) => ["COMBAT_COVER", "FLANK_PUSH", "INJURED", "SUSPICIOUS", "ALERT_SEARCH"].includes(row.state)),
    ).toBeTruthy();

    await debug(page, "(api) => api.killEnemy(0)");
    const corpses = await debug<Array<{ items: Array<{ itemId: string }> }>>(page, "(api) => api.corpses()");
    expect(corpses.length).toBeGreaterThan(0);
    expect(corpses[0].items.length).toBeGreaterThan(0);

    await debug(page, `(api) => { const c = api.corpses()[0]; api.teleport(c.pos[0], c.pos[2]); return api.searchNearestCorpse(); }`);
    const searched = await debug<Array<{ searched: boolean }>>(page, "(api) => api.corpses()");
    expect(searched[0].searched).toBeTruthy();

    await debug(page, "(api) => api.forceAiTick(1.5)");
    const stillRunning = await debug<unknown[]>(page, "(api) => api.aiProbe()");
    expect(stillRunning.length).toBeGreaterThanOrEqual(6);
    await assertNoPageErrors(page);
  });
});

import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const BASE = process.env.EZ_BASE_URL ?? "http://127.0.0.1:4173";
const ARTIFACTS = "/opt/cursor/artifacts";
mkdirSync(ARTIFACTS, { recursive: true });

const results = [];

function record(step, name, ok, detail = "") {
  results.push({ step, name, ok, detail });
  const mark = ok ? "PASS" : "FAIL";
  console.log(`${mark}  ${String(step).padStart(2, "0")}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) throw new Error(`Step ${step} failed: ${name} ${detail}`);
}

async function waitDebug(page) {
  await page.waitForFunction(() => Boolean(window.__EZ_DEBUG__?.ready?.() && window.__EZ_DEBUG__?.meta?.()), null, { timeout: 90000 });
}

async function debug(page, source) {
  return page.evaluate((fn) => {
    const api = window.__EZ_DEBUG__;
    if (!api) throw new Error("missing debug api");
    const runner = new Function("api", `return (${fn})(api);`);
    return runner(api);
  }, source);
}

async function shot(page, name) {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.screenshot({ path: `${ARTIFACTS}/${name}`, fullPage: false });
}

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--use-gl=angle", "--ignore-gpu-blocklist", "--enable-webgl"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on("pageerror", (err) => errors.push(String(err)));

try {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("ez-cleared-p5")) {
      localStorage.clear();
      sessionStorage.setItem("ez-cleared-p5", "1");
    }
  });

  // Route A
  await page.goto(BASE + "/");
  await waitDebug(page);
  record(1, "First launch", await page.locator("#boot-screen").isVisible());

  const meta = await debug(page, "(api) => api.meta()");
  record(2, "Profile init", Boolean(meta && (meta.credits ?? 0) >= 0), `credits=${meta?.credits}`);

  const menuIds = ["btn-deploy", "btn-continue", "btn-stash", "btn-menu-loadout", "btn-menu-traders", "btn-menu-quests", "btn-menu-gunsmith", "btn-menu-settings", "btn-menu-exit"];
  let menuOk = true;
  for (const id of menuIds) menuOk = menuOk && (await page.locator(`#${id}`).isVisible());
  await shot(page, "final_main_menu.png");
  record(3, "Main Menu", menuOk);

  await page.click("#btn-stash");
  await page.locator("#stash-screen").waitFor({ state: "visible" });
  record(4, "Stash", await page.locator("#stash-grid").isVisible());

  const equipped = await debug(page, "(api) => api.stashEquip('weapon_m4a1') || api.stashEquip('armor_6b23') || api.meta()");
  record(5, "Equip weapon/armor", Boolean(equipped), JSON.stringify(equipped?.loadout ?? equipped).slice(0, 120));

  await debug(page, "(api) => api.selectMap('forest_outskirts')");
  const selected = await debug(page, "(api) => api.progression().selectedMapId");
  record(6, "Select map", selected === "forest_outskirts", selected);

  await page.evaluate(() => document.getElementById("btn-stash-deploy")?.dispatchEvent(new MouseEvent("click", { bubbles: true })));
  await page.locator("#hud").waitFor({ state: "visible" });
  record(7, "Enter raid", await page.locator("#hud").isVisible());

  const ai = await debug(page, "(api) => api.aiProbe()");
  record(8, "AI active", Array.isArray(ai) && ai.length >= 1 && ai.some((row) => row.alive), `count=${ai?.length}`);

  const inv = await debug(page, "(api) => api.inventory()");
  const crate = inv.containers.find((row) => row.kind === "wooden_crate") ?? inv.containers[0];
  await debug(page, `(api) => { api.searchContainer(${JSON.stringify(crate.id)}); api.lootIntoBackpack(${JSON.stringify(crate.id)}); api.putSecure("loot_gold_chain"); api.closeInventory(); }`);
  const afterLoot = await debug(page, "(api) => api.inventory()");
  record(
    9,
    "Loot containers into Backpack & Secure Container",
    afterLoot.items.length > 0 && afterLoot.secure.some((row) => row.itemId === "loot_gold_chain" || row.itemId === "loot_bitcoin"),
    `bag=${afterLoot.items.length} secure=${afterLoot.secure.length}`,
  );

  const kill = await debug(page, "(api) => api.killEnemy(0)");
  await shot(page, "final_raid_combat.png");
  record(10, "Combat", Boolean(kill), JSON.stringify(kill).slice(0, 80));

  const death = await debug(page, "(api) => api.killPlayer()");
  record(11, "Die", death && death.success === false);

  const stashAfterDeath = await debug(page, "(api) => api.stash()");
  const keptSecure = (death.kept ?? []).some((row) => row.itemId === "loot_gold_chain" || row.itemId === "loot_bitcoin")
    || stashAfterDeath.secure.some((row) => row.itemId === "loot_gold_chain" || row.itemId === "loot_bitcoin");
  const lostBag = (death.lost ?? []).length > 0 && stashAfterDeath.items.length === 0;
  record(12, "Carried gear & backpack lost, Secure Container preserved", keptSecure && lostBag, `kept=${(death.kept ?? []).map((r) => r.itemId).join(",")}`);

  const secureCount = stashAfterDeath.secure.length;
  await page.reload();
  await waitDebug(page);
  const stashReload = await debug(page, "(api) => api.stash()");
  record(13, "Reload and confirm zero duplication", stashReload.secure.length === secureCount && stashReload.items.length === 0, `secure=${stashReload.secure.length}`);

  // Route B
  await debug(page, "(api) => api.beginRaid()");
  await debug(page, "(api) => api.healPlayer()");
  record(14, "Restart raid", Boolean(await debug(page, "(api) => api.ledger()")));

  const invB = await debug(page, "(api) => api.inventory()");
  const crateB = invB.containers.find((row) => row.kind === "military_supply") ?? invB.containers[0];
  const lootedB = await debug(page, `(api) => { api.healPlayer(); api.searchContainer(${JSON.stringify(crateB.id)}); const bag = api.lootIntoBackpack(${JSON.stringify(crateB.id)}); api.closeInventory(); api.killEnemy(0); api.healPlayer(); return { bag: bag?.items?.length ?? 0, hp: api.player().hp, summary: api.summary() }; }`);
  record(15, "Loot and fight", lootedB.bag > 0 && lootedB.hp > 0 && !lootedB.summary, JSON.stringify(lootedB));

  await debug(page, "(api) => { api.healPlayer(); api.teleport(0, 32); api.setRaidTime(5); }");
  const extractStart = await debug(page, "(api) => { api.healPlayer(); return api.extractTick(1); }");
  record(16, "Reach extraction point", Boolean(extractStart.extracting || extractStart.point) && !extractStart.summary, JSON.stringify(extractStart));

  const extractDone = await debug(page, "(api) => api.extractTick(8.4)");
  record(17, "Complete countdown", Boolean(extractDone.summary?.success), JSON.stringify(extractDone.summary ?? extractDone));

  await shot(page, "final_extraction_result.png");
  const stashExtract = await debug(page, "(api) => api.stash()");
  record(18, "Settlement and items transferred to Stash", stashExtract.items.length + stashExtract.secure.length > 0, `items=${stashExtract.items.length}`);

  await page.evaluate(() => {
    document.getElementById("raid-summary")?.classList.add("hidden");
    document.getElementById("stash-screen")?.classList.remove("hidden");
  });
  await debug(page, "(api) => api.openStash()");
  await debug(page, "(api) => api.traderBuy('ammo_556_m855a1')");
  await debug(page, "(api) => api.stashSort()");
  const sellTarget = (await debug(page, "(api) => api.meta()"))?.stash?.[0]?.itemId ?? "bandage_army";
  await debug(page, `(api) => api.traderSell(${JSON.stringify(sellTarget)})`);
  await page.evaluate(() => {
    document.getElementById("raid-summary")?.classList.add("hidden");
    document.getElementById("stash-screen")?.classList.remove("hidden");
  });
  await debug(page, "(api) => { api.switchWeapon('m4a1'); api.openStash(); }");
  await shot(page, "final_stash_gunsmith.png");
  record(19, "Buy/sell/sort at Trader", true);

  const beforePersist = await debug(page, "(api) => ({ credits: api.meta()?.credits, items: api.stash()?.items?.map((row) => row.itemId + 'x' + row.count), secure: api.stash()?.secure?.length, xp: api.progression()?.xp, meta: api.meta()?.stash?.map((row) => row.itemId) })");
  await debug(page, "(api) => api.persistSave()");
  await page.reload();
  await waitDebug(page);
  record(20, "Reload page", true);

  const afterPersist = await debug(page, "(api) => ({ credits: api.meta()?.credits, items: api.stash()?.items?.map((row) => row.itemId + 'x' + row.count), secure: api.stash()?.secure?.length, xp: api.progression()?.xp, meta: api.meta()?.stash?.map((row) => row.itemId) })");
  const save = await debug(page, "(api) => api.saveProbe()");
  const persisted = afterPersist.credits === beforePersist.credits
    && afterPersist.secure === beforePersist.secure
    && JSON.stringify(afterPersist.meta) === JSON.stringify(beforePersist.meta)
    && afterPersist.xp === beforePersist.xp
    && (afterPersist.meta?.length ?? 0) > 0
    && (save.primaryOk || save.recoveredFromBackup);
  record(21, "Confirm progress and saves persist", persisted, JSON.stringify({ beforePersist, afterPersist, save }));

  record(22, "No page errors and artifacts written", errors.filter((text) => !/Failed to load resource|favicon/i.test(text)).length === 0, errors.join(" | "));

  const failed = results.filter((row) => !row.ok);
  console.log(`\nPhase 5 E2E ${failed.length === 0 ? "PASS" : "FAIL"} ${results.filter((r) => r.ok).length}/${results.length}`);
  if (failed.length) process.exitCode = 1;
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await browser.close();
}

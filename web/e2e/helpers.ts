import { expect, type Page } from "@playwright/test";

export async function bootGame(page: Page): Promise<void> {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await page.goto("/?capture=slice_3p_outpost");
  await page.waitForFunction(() => {
    const debug = (window as Window & { __EZ_DEBUG__?: { aiProbe?: () => unknown[] | undefined; aiRoster?: () => { enemies?: unknown[] } | null } }).__EZ_DEBUG__;
    const squad = debug?.aiProbe?.();
    const roster = debug?.aiRoster?.();
    const inventory = (debug as { inventory?: () => unknown } | undefined)?.inventory?.();
    return Array.isArray(squad) && squad.length >= 6 && Boolean(roster?.enemies?.length) && Boolean(inventory);
  }, null, { timeout: 90000 });
  await page.waitForTimeout(400);
  (page as Page & { ezErrors?: string[] }).ezErrors = errors;
}

export function debug<T>(page: Page, fn: string): Promise<T> {
  return page.evaluate((source) => {
    const api = (window as Window & { __EZ_DEBUG__?: Record<string, unknown> }).__EZ_DEBUG__;
    if (!api) throw new Error("missing debug api");
    const runner = new Function("api", `return (${source})(api);`);
    return runner(api);
  }, fn) as Promise<T>;
}

export async function assertNoPageErrors(page: Page): Promise<void> {
  const errors = ((page as Page & { ezErrors?: string[] }).ezErrors ?? []).filter(
    (text) => !/Failed to load resource|net::ERR|favicon/i.test(text),
  );
  expect(errors, errors.join("\n")).toEqual([]);
}

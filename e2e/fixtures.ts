import { test as base, expect, type Locator, type Page } from "@playwright/test";

/* Stable seed ids — keep in sync with e2e/mock/seed.js. */
const g = (n: number) => "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
export const ID = {
  regionKsa: g(1), regionEgypt: g(2),
  buKsa: g(11), buEgypt: g(12), buHospKsa: g(13), buHospEgypt: g(14), buGroupHq: g(15),
  deptFinance: g(21), deptOps: g(22),
  funcRevenue: g(31), funcAccounting: g(32), funcPatient: g(33),
  roleFinMgr: g(41), roleBi: g(42),
  procClaims: g(81), procReview: g(82), procOps: g(83),
  kpiCollection: g(101), kpiClaims: g(102), kpiDenial: g(103), kpiBlank: g(104), kpiWait: g(105),
  drvClaimsToCollection: g(121),
  pcr1: g(171),
  outRevenue: g(201), outcFinancial: g(211),
  ocKsa: g(221), oo1: g(231),
};

type Row = Record<string, unknown>;

/* Thin wrapper over window.__dv (the in-memory Dataverse in e2e/mock/store.js). */
export class Dataverse {
  private readonly page: Page;
  constructor(page: Page) {
    this.page = page;
  }
  rows(table: string): Promise<Row[]> {
    return this.page.evaluate((t) => (window as unknown as { __dv: { rows: (t: string) => Row[] } }).__dv.rows(t), table);
  }
  find(table: string, id: string): Promise<Row | null> {
    return this.page.evaluate(([t, i]) => (window as unknown as { __dv: { find: (t: string, i: string) => Row | null } }).__dv.find(t, i), [table, id] as const);
  }
  /** The next matching call (op: list|get|create|update|delete|metadata) returns success:false. */
  failNext(op: string, table?: string, message = "Simulated Dataverse failure"): Promise<void> {
    return this.page.evaluate(([o, t, m]) => (window as unknown as { __dv: { failNext: (o: string, t?: string, m?: string) => void } }).__dv.failNext(o, t || undefined, m), [op, table ?? "", message] as const);
  }
}

export const test = base.extend<{ dv: Dataverse; pageErrors: string[] }>({
  pageErrors: [
    async ({ page }, use) => {
      // Only the app under test is served; third-party requests (Google Fonts is render-blocking
      // in index.html) would make timings depend on the network.
      await page.route((url) => /^https?:$/.test(url.protocol) && url.hostname !== "localhost", (route) => route.abort().catch(() => undefined));
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await use(errors);
      expect(errors, "uncaught errors in the page").toEqual([]);
    },
    { auto: true },
  ],
  dv: async ({ page }, use) => {
    await use(new Dataverse(page));
  },
});
export { expect };

/* Downloads: the app saves files with a temporary <a download href="blob:…">.click(). Native
   downloads in Edge leave extra targets behind (the .xlsx Office viewer) that break later tests in
   the same worker, so the file is taken at that click instead: same name, same bytes. */
type Captured = { name: string; b64: string };
type DownloadWindow = { __downloads?: Captured[] };

export async function captureDownloads(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as DownloadWindow;
    w.__downloads = [];
    const native = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
      if (!this.download || !this.href.startsWith("blob:")) return native.call(this);
      const name = this.download;
      fetch(this.href).then((r) => r.arrayBuffer()).then((ab) => {
        let s = "";
        new Uint8Array(ab).forEach((b) => { s += String.fromCharCode(b); });
        (w.__downloads as Captured[]).push({ name, b64: btoa(s) });
      });
    };
  });
}

/** The next file the app downloaded (after captureDownloads). */
export async function nextDownload(page: Page): Promise<{ name: string; bytes: Buffer }> {
  await expect.poll(() => page.evaluate(() => ((window as unknown as DownloadWindow).__downloads || []).length)).toBeGreaterThan(0);
  const d = await page.evaluate(() => ((window as unknown as DownloadWindow).__downloads as Captured[]).shift() as Captured);
  return { name: d.name, bytes: Buffer.from(d.b64, "base64") };
}

/** Load the app on a route and wait until the screen has finished loading. */
export async function open(page: Page, hash: string): Promise<void> {
  await page.goto("/" + hash);
  await expect(page.locator(".app-shell")).toBeVisible();
  await waitIdle(page);
}

export async function waitIdle(page: Page): Promise<void> {
  await expect(page.locator("#view .loading")).toHaveCount(0);
}

/** Navigate inside the running app (keeps in-memory data and app state). */
export async function goHash(page: Page, hash: string): Promise<void> {
  await page.evaluate((h) => { location.hash = h; }, hash);
  await waitIdle(page);
}

/** Choose an option in one of the app's searchable selects, the way a user does: type, then click the match. */
export async function pick(page: Page, select: string | Locator, optionText: string, opts: { verify?: boolean } = {}): Promise<void> {
  const sel = typeof select === "string" ? page.locator(select) : select;
  const input = sel.locator("xpath=..").locator(".cmb-input");
  await input.click();
  await input.fill(optionText);
  const option = page.locator(".cmb-opt:visible", { hasText: optionText }).first();
  try {
    await option.click({ timeout: 2_000 });
  } catch {
    await input.press("Enter"); // the combo's own "apply typed text" path
  }
  if (opts.verify !== false) await expect(sel.locator("option:checked")).toContainText(optionText);
}

/** The option labels a searchable select offers when its list is opened. */
export async function offered(page: Page, select: string | Locator): Promise<string[]> {
  const sel = typeof select === "string" ? page.locator(select) : select;
  const input = sel.locator("xpath=..").locator(".cmb-input");
  await input.click();
  await expect(page.locator(".cmb-opt:visible").first()).toBeVisible();
  const labels = await page.locator(".cmb-opt:visible").allTextContents();
  await input.press("Escape");
  return labels;
}

/** Clear a searchable select with its × button (back to its blank "All …" option). */
export async function clearPick(page: Page, select: string): Promise<void> {
  const sel = page.locator(select);
  await sel.locator("xpath=..").locator(".cmb-clear").click();
  await expect(sel).toHaveValue("");
}

/** Set the top-bar Department / Function filters. */
export async function setScope(page: Page, dept?: string, func?: string): Promise<void> {
  if (dept) { await pick(page, "#ctxDept", dept); await waitIdle(page); }
  if (func) { await pick(page, "#ctxFunc", func); await waitIdle(page); }
}

/** The newest toast with this title (toasts stay ~4s, so earlier ones may still be on screen). */
export function toast(page: Page, title: string | RegExp): Locator {
  return page.locator(".toast", { hasText: title }).last();
}
export function errorToast(page: Page, title: string | RegExp): Locator {
  return page.locator(".toast.err", { hasText: title }).last();
}

export function overlay(page: Page): Locator {
  return page.locator(".overlay").last();
}

/** Confirm the app's confirmModal. */
export async function confirm(page: Page, okLabel: string): Promise<void> {
  await page.locator(".modal-overlay .modal").last().getByRole("button", { name: okLabel, exact: true }).click();
}

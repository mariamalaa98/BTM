import { test, expect, open, setScope, ID } from "./fixtures";

const ROUTES = ["#/setup/kpis", "#/setup/bindings", "#/setup/orglinkage", "#/processes", "#/processes/" + ID.procClaims, "#/kpis", "#/kpis/" + ID.kpiCollection];

test.describe("Responsive layout", () => {
  for (const width of [1366, 1024, 768, 390]) {
    test(`no page scrolls sideways at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const r of ROUTES) {
        await page.goto("about:blank");
        await open(page, r);
        const { doc, vw } = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, vw: document.documentElement.clientWidth }));
        expect(doc, r).toBeLessThanOrEqual(vw);
      }
    });
  }

  test("editable table cells stay usable on a tablet", async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 900 });
    await open(page, "#/setup/kpis");
    await setScope(page, undefined, "Revenue Cycle");
    await page.locator("#setup-kpi-body tr", { hasText: "Collection Rate" }).getByRole("button", { name: "Edit" }).click();
    await expect(page.locator("#setup-kpi-body tr.kc-editing td .cmb")).toHaveCount(5); // Record Type, Type, Aggregation, Function, Process
    const widths = await page.locator("#setup-kpi-body td .cmb").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width));
    expect(Math.min(...widths)).toBeGreaterThanOrEqual(140);

    await page.goto("about:blank");
    await open(page, "#/setup/bindings");
    await setScope(page, undefined, "Revenue Cycle");
    const row = page.locator("#setup-bind-body tbody tr").first();
    for (const w of await row.locator("input[type=number]").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width))) {
      expect(w).toBeGreaterThanOrEqual(72);
    }
    await row.locator(".lnk-del").scrollIntoViewIfNeeded();
    await expect(row.locator(".lnk-del")).toBeInViewport();
  });

  test("a long KPI Catalogue is never clipped: the page scrolls to the last row", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 520 });
    await open(page, "#/setup/kpis");
    await setScope(page, undefined, "Revenue Cycle");
    const table = page.locator("#setup-kpi-body .table-wrap");
    const [full, shown] = await table.evaluate((e) => [e.scrollHeight, e.clientHeight]);
    expect(shown).toBe(full);
    const view = page.locator("#view");
    const [content, box] = await view.evaluate((e) => [e.scrollHeight, e.clientHeight]);
    expect(content).toBeGreaterThan(box);
    await page.locator("#setup-kpi-body .table-foot").scrollIntoViewIfNeeded();
    await expect(page.locator("#setup-kpi-body .table-foot")).toBeInViewport();
  });

  test("on a phone the menu starts closed, opens solid, and closes after picking a page", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, "#/setup/kpis");
    await expect(page.locator(".app-shell")).toHaveClass(/is-collapsed/);
    await expect(page.locator(".side-nav")).toBeHidden();

    await page.locator(".nav-toggle").click();
    await expect(page.locator(".side-nav")).toBeVisible();
    const bg = await page.locator(".side-nav").evaluate((e) => getComputedStyle(e).backgroundColor);
    expect(bg).toBe("rgb(255, 255, 255)");

    await page.locator(".side-item", { hasText: "Processes" }).click();
    await expect(page.locator(".page-head h1")).toHaveText("Processes");
    await expect(page.locator(".app-shell")).toHaveClass(/is-collapsed/);
  });

  test("the menu stays open by default on a desktop", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 900 });
    await open(page, "#/setup/kpis");
    await expect(page.locator(".app-shell")).not.toHaveClass(/is-collapsed/);
    await page.locator(".side-item", { hasText: "Processes" }).click();
    await expect(page.locator(".app-shell")).not.toHaveClass(/is-collapsed/);
  });
});

import { test, expect, open, goHash, setScope, pick, clearPick, waitIdle, ID } from "./fixtures";

test.describe("App shell & navigation", () => {
  test("boots connected and shows the signed-in user", async ({ page }) => {
    await open(page, "#/setup/kpis");
    await expect(page.locator(".app-title")).toHaveText("Business Transformation Manager");
    await expect(page.locator(".profile-chip")).toContainText("E2E Tester");
    await expect(page.locator(".profile-chip")).toContainText("e2e.tester@example.com");
    await expect(page.locator("#env-tag")).toBeHidden();
    await expect(page.getByText("Not connected to Dataverse")).toHaveCount(0);
  });

  test("shows the app version at the bottom of the menu", async ({ page }) => {
    await open(page, "#/setup/kpis");
    await expect(page.locator(".side-nav .app-version")).toHaveText(/^Version \d+\.\d+\.\d+$/);
  });

  test("an empty hash opens the KPI Catalogue", async ({ page }) => {
    await open(page, "");
    await expect(page).toHaveURL(/#\/setup\/kpis$/);
    await expect(page.locator(".page-head h1")).toHaveText("KPI Catalogue");
  });

  test("an unknown route falls back to the KPI Catalogue", async ({ page }) => {
    await open(page, "#/does/not/exist");
    await expect(page).toHaveURL(/#\/setup\/kpis$/);
  });

  const pages = [
    { label: "KPI Catalogue", hash: "#/setup/kpis", title: "KPI Catalogue" },
    { label: "Driver Bindings", hash: "#/setup/bindings", title: "Driver Bindings" },
    { label: "Org Linkage", hash: "#/setup/orglinkage", title: "Org Linkage" },
    { label: "Processes", hash: "#/processes", title: "Processes" },
  ];

  test("sidebar reaches every page and marks the current one", async ({ page }) => {
    await open(page, "#/setup/kpis");
    await expect(page.locator(".side-item")).toHaveText(pages.map((p) => p.label)); // KPI Setup was removed
    for (const p of pages) {
      await page.locator(".side-item", { hasText: p.label }).click();
      await expect(page).toHaveURL(new RegExp(p.hash.replace(/\//g, "\\/") + "$"));
      await expect(page.locator(".page-head h1")).toHaveText(p.title);
      await expect(page.locator(".side-item.is-current")).toHaveText(p.label);
    }
  });

  test("Region and Business Unit filters only appear on pages that use them", async ({ page }) => {
    await open(page, "#/setup/kpis");
    await expect(page.locator("#ctxRegion")).toHaveCount(1);
    await goHash(page, "#/setup/bindings");
    await expect(page.locator("#ctxRegion")).toHaveCount(0);
    await goHash(page, "#/setup/orglinkage");
    await expect(page.locator("#ctxBu")).toHaveCount(1);
    await goHash(page, "#/processes");
    await expect(page.locator("#ctxRegion")).toHaveCount(0);
  });

  test("menu button collapses and reopens the sidebar", async ({ page }) => {
    await open(page, "#/processes");
    const toggle = page.locator(".nav-toggle");
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await toggle.click();
    await expect(page.locator(".app-shell")).toHaveClass(/is-collapsed/);
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await toggle.click();
    await expect(page.locator(".app-shell")).not.toHaveClass(/is-collapsed/);
  });

  test("each page remembers its own filters after a reload", async ({ page }) => {
    await open(page, "#/setup/kpis");
    await setScope(page, undefined, "Revenue Cycle");
    await pick(page, "#ctxRegion", "KSA");
    await waitIdle(page);
    await goHash(page, "#/processes");
    await setScope(page, "Operations");
    await page.reload();
    await expect(page.locator(".app-shell")).toBeVisible();
    await waitIdle(page);
    await expect(page.locator("#ctxDept")).toHaveValue(ID.deptOps);
    await goHash(page, "#/setup/kpis");
    await expect(page.locator("#ctxFunc")).toHaveValue(ID.funcRevenue);
    await expect(page.locator("#ctxRegion")).toHaveValue(ID.regionKsa);
  });

  test("saved filters that no longer fit the data are dropped", async ({ page }) => {
    await open(page, "#/processes");
    await page.evaluate((ids) => {
      const key = Object.keys(localStorage).find((k) => k.startsWith("btm.scope.")) || "btm.scope.x";
      localStorage.setItem(key, JSON.stringify({
        processes: { dept: ids.deptOps, func: ids.funcRevenue, region: ids.regionKsa, bu: "", pinned: false },
        setupLinks: { dept: "", func: "", region: ids.regionEgypt, bu: ids.buKsa, pinned: false },
        setupBind: { dept: "00000000-0000-4000-8000-999999999999", func: "", region: "", bu: "", pinned: false },
      }));
    }, ID);
    await page.reload();
    await expect(page.locator(".app-shell")).toBeVisible();
    await waitIdle(page);
    // Revenue Cycle is a Finance function, so it cannot stay under Operations.
    await expect(page.locator("#ctxDept")).toHaveValue(ID.deptOps);
    await expect(page.locator("#ctxFunc")).toHaveValue("");
    // A KSA Business Unit cannot stay under Egypt.
    await goHash(page, "#/setup/orglinkage");
    await expect(page.locator("#ctxRegion")).toHaveValue(ID.regionEgypt);
    await expect(page.locator("#ctxBu")).toHaveValue("");
    // A Department that no longer exists is dropped (a Setup page then opens on its first department).
    await goHash(page, "#/setup/bindings");
    await expect(page.locator(".ctx-chip").filter({ has: page.locator("#ctxDept") }).locator(".cmb-input")).toHaveValue("Finance");
  });

  test("the filter lists start with All …, with no empty row (Bug 84649)", async ({ page }) => {
    await open(page, "#/processes");
    for (const [id, first] of [["#ctxDept", "All departments"], ["#ctxFunc", "All functions"]]) {
      await page.locator(id).locator("xpath=..").locator(".cmb-input").click();
      await expect(page.locator(".cmb-opt:visible").first()).toHaveText(first);
      expect((await page.locator(".cmb-opt:visible").allTextContents()).filter((l) => !l.trim())).toEqual([]);
    }
  });

  test("× clears the Function filter on every page, and it stays cleared", async ({ page }) => {
    for (const hash of ["#/setup/kpis", "#/setup/bindings", "#/setup/orglinkage", "#/processes"]) {
      await open(page, hash);
      await setScope(page, "Finance", "Revenue Cycle");
      await clearPick(page, "#ctxFunc");
      await waitIdle(page);
      await expect(page.locator("#ctxFunc")).toHaveValue("");
      await expect(page.locator("#ctxDept")).toHaveValue(ID.deptFinance);
      // Leaving and coming back must not fill the first Function back in.
      await goHash(page, hash === "#/processes" ? "#/setup/bindings" : "#/processes");
      await goHash(page, hash);
      await expect(page.locator("#ctxFunc")).toHaveValue("");
    }
  });

  test("picking a Department leaves Function on All functions on every page (Bug 84526)", async ({ page }) => {
    for (const hash of ["#/setup/kpis", "#/setup/bindings", "#/setup/orglinkage", "#/processes"]) {
      await open(page, hash);
      await setScope(page, "Operations");
      await expect(page.locator("#ctxDept")).toHaveValue(ID.deptOps);
      await expect(page.locator("#ctxFunc")).toHaveValue("");
      // Only Operations' functions are offered, and the user can still pick one.
      expect(await page.locator("#ctxFunc option").allInnerTexts()).toEqual(["All functions", "Patient Services"]);
      await setScope(page, undefined, "Patient Services");
      await expect(page.locator("#ctxFunc")).toHaveValue(ID.funcPatient);
    }
  });

  test("Setup pages open on the first department that has functions, with Function on All functions (Bug 84526)", async ({ page }) => {
    // "Account Management" sorts first but has no functions, so it is skipped.
    await open(page, "#/setup/bindings");
    await expect(page.locator("#ctxDept")).toHaveValue(/.+/);
    await expect(page.locator(".ctx-chip").filter({ has: page.locator("#ctxDept") }).locator(".cmb-input")).toHaveValue("Finance");
    await expect(page.locator("#ctxFunc")).toHaveValue("");
  });
});

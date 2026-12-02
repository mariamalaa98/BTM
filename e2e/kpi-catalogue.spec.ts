import { test, expect, open, setScope, pick, toast, errorToast, overlay, ID } from "./fixtures";

test.describe("1 · Setup — KPI Catalogue", () => {
  test.beforeEach(async ({ page }) => {
    await open(page, "#/setup/kpis");
  });

  test("a function with no KPIs shows the empty state", async ({ page }) => {
    await expect(page.locator(".section-toolbar h2")).toContainText("KPIs in Finance");
    await expect(page.locator("#setup-kpi-body")).toContainText("No KPIs match");
  });

  test("lists the KPIs of the chosen function with their values", async ({ page }) => {
    await setScope(page, undefined, "Revenue Cycle");
    const body = page.locator("#setup-kpi-body");
    await expect(body.locator("tbody tr")).toHaveCount(4);
    await expect(body.locator(".table-foot")).toHaveText("4 KPI(s)");
    const row = body.locator("tr", { hasText: "Collection Rate" });
    await expect(row.locator("select").nth(0)).toHaveValue("620930000"); // Type: Outcome
    await expect(row.locator("select").nth(1)).toHaveValue("989230000"); // Aggregation: Percentage
    await expect(row.locator("select").nth(2)).toHaveValue("3"); // Layer: Effect
  });

  test("empty Type / Aggregation / Layer / Process show '— not set —' instead of a fake value", async ({ page }) => {
    await setScope(page, undefined, "Revenue Cycle");
    const row = page.locator("#setup-kpi-body tr", { hasText: "Unclassified KPI" });
    for (const i of [0, 1, 2, 4]) {
      await expect(row.locator("select").nth(i)).toHaveValue("");
      await expect(row.locator("select").nth(i).locator("option:checked")).toHaveText("— not set —");
    }
  });

  test("changing a cell saves immediately", async ({ page, dv }) => {
    await setScope(page, undefined, "Revenue Cycle");
    const row = page.locator("#setup-kpi-body tr", { hasText: "Unclassified KPI" });
    await pick(page, row.locator("select").nth(2), "Driver");
    await expect(toast(page, "Saved")).toBeVisible();
    expect((await dv.find("strategy_kpis", ID.kpiBlank))?.btm_kpilayer).toBe(2);
    await expect(page.locator("#setup-kpi-body tr", { hasText: "Unclassified KPI" }).locator("select").nth(2)).toHaveValue("2");
  });

  test("a failed cell save tells the user", async ({ page, dv }) => {
    await setScope(page, undefined, "Revenue Cycle");
    await dv.failNext("update", "strategy_kpis", "Privilege check failed");
    const row = page.locator("#setup-kpi-body tr", { hasText: "Collection Rate" });
    await pick(page, row.locator("select").nth(1), "Value", { verify: false });
    await expect(errorToast(page, "Save failed")).toContainText("Privilege check failed");
    expect((await dv.find("strategy_kpis", ID.kpiCollection))?.strategy_aggregatetype).toBe(989230000);
  });

  test("Region filter keeps KPIs with no region and drops other regions", async ({ page, dv }) => {
    await setScope(page, undefined, "Revenue Cycle");
    await pick(page, "#ctxRegion", "Egypt");
    await expect(page.locator("#view .loading")).toHaveCount(0);
    const body = page.locator("#setup-kpi-body");
    // Collection Rate is tagged KSA; the other three have no region.
    await expect(body.locator("tbody tr")).toHaveCount(3);
    await expect(body).not.toContainText("Collection Rate");
    await pick(page, "#ctxRegion", "KSA");
    await expect(body.locator("tbody tr")).toHaveCount(4);
    expect(await dv.rows("strategy_kpis")).toHaveLength(6);
  });

  test.describe("Org KPI", () => {
    test("requires a name", async ({ page, dv }) => {
      await page.getByRole("button", { name: "Org KPI" }).click();
      await overlay(page).getByRole("button", { name: "Create" }).click();
      await expect(errorToast(page, "Name required")).toBeVisible();
      await expect(overlay(page)).toBeVisible();
      expect(await dv.rows("pm_orgoutput")).toHaveLength(1);
    });

    test("creates an Org Output", async ({ page, dv }) => {
      await page.getByRole("button", { name: "Org KPI" }).click();
      await page.locator("#ok_name").fill("Market Share");
      await overlay(page).getByRole("button", { name: "Create" }).click();
      await expect(toast(page, "Created")).toContainText("Org Output added");
      await expect(page.locator(".modal-overlay")).toHaveCount(0);
      const rows = await dv.rows("pm_orgoutput");
      expect(rows.map((r) => r.pm_name)).toContain("Market Share");
    });

    test("creates an Org Outcome", async ({ page, dv }) => {
      await page.getByRole("button", { name: "Org KPI" }).click();
      await pick(page, "#ok_type", "Org Outcome");
      await expect(page.locator("#ok_region_row")).toBeHidden();
      await page.locator("#ok_name").fill("Patient Trust");
      await overlay(page).getByRole("button", { name: "Create" }).click();
      await expect(toast(page, "Created")).toContainText("Org Outcome added");
      expect((await dv.rows("pm_orgoutcome")).map((r) => r.pm_name)).toContain("Patient Trust");
    });

    test("a failed create keeps the dialog open and shows the error", async ({ page, dv }) => {
      await dv.failNext("create", "pm_orgoutput", "Duplicate name");
      await page.getByRole("button", { name: "Org KPI" }).click();
      await page.locator("#ok_name").fill("Market Share");
      await overlay(page).getByRole("button", { name: "Create" }).click();
      await expect(errorToast(page, "Create failed")).toContainText("Duplicate name");
      await expect(overlay(page)).toBeVisible();
      await expect(toast(page, "Region not saved")).toHaveCount(0);
    });

    test("Cancel closes the dialog without saving", async ({ page, dv }) => {
      await page.getByRole("button", { name: "Org KPI" }).click();
      await page.locator("#ok_name").fill("Never saved");
      await overlay(page).getByRole("button", { name: "Cancel" }).click();
      await expect(page.locator(".modal-overlay")).toHaveCount(0);
      expect(await dv.rows("pm_orgoutput")).toHaveLength(1);
    });
  });
});

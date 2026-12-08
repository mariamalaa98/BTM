import { test, expect, open, setScope, pick, toast, errorToast, overlay, ID } from "./fixtures";
import type { Page } from "@playwright/test";

/** Unlocks one catalogue row for editing (rows are read-only until their Edit is clicked). */
const unlock = async (page: Page, kpi: string) => {
  await page.locator("#setup-kpi-body tr", { hasText: kpi }).getByRole("button", { name: "Edit" }).click();
  const row = page.locator("#setup-kpi-body tr.kc-editing", { hasText: kpi });
  await expect(row).toBeVisible();
  return row;
};
const step = (page: Page, name: string) => overlay(page).locator(".steps button", { hasText: name }).click();

test.describe("1 · Setup — KPI Catalogue", () => {
  test.beforeEach(async ({ page }) => {
    await open(page, "#/setup/kpis");
  });

  test("a function with no KPIs shows the empty state", async ({ page }) => {
    await expect(page.locator(".section-toolbar h2")).toContainText("KPIs in Finance");
    await expect(page.locator("#setup-kpi-body")).toContainText("No KPIs match");
  });

  test("shows each parent KPI with its child KPIs nested under it", async ({ page }) => {
    await setScope(page, undefined, "Revenue Cycle");
    const body = page.locator("#setup-kpi-body");
    const parent = body.locator("tr.kc-root", { hasText: "Collection Rate" });
    await expect(parent.locator(".kpitree-child-count")).toHaveText("1");
    // The child row comes right after its parent and is indented.
    const next = parent.locator("xpath=following-sibling::tr[1]");
    await expect(next).toHaveClass(/kc-child/);
    await expect(next).toContainText("Claims Submitted");
    await parent.locator(".kpitree-expander").click();
    await expect(body.locator("tr", { hasText: "Claims Submitted" })).toHaveCount(0);
    await expect(body.locator(".table-foot")).toHaveText("4 record(s) · 3 KPI · 1 Data");
    await page.getByRole("button", { name: "Expand all" }).click();
    await expect(body.locator("tr.kc-child", { hasText: "Claims Submitted" })).toHaveCount(1);
    await page.getByRole("button", { name: "Collapse all" }).click();
    await expect(body.locator("tbody tr")).toHaveCount(3);
  });

  test("lists the KPIs of the chosen function with their values", async ({ page }) => {
    await setScope(page, undefined, "Revenue Cycle");
    const body = page.locator("#setup-kpi-body");
    await expect(body.locator("tbody tr")).toHaveCount(4);
    await expect(body.locator(".table-foot")).toHaveText("4 record(s) · 3 KPI · 1 Data");
    // View mode: values are shown as plain text, nothing is editable.
    const locked = body.locator("tr", { hasText: "Collection Rate" });
    await expect(locked.locator("td").nth(1)).toHaveText("KPI");
    await expect(locked.locator("td").nth(2)).toHaveText("Outcome");
    await expect(locked.locator("td").nth(3)).toHaveText("Percentage");
    await expect(locked.locator("td").nth(4)).toHaveText("Effect");
    await expect(body.locator("select, input")).toHaveCount(0);
    const row = await unlock(page, "Collection Rate");
    await expect(row.locator("select").nth(0)).toHaveValue("1"); // Record Type: KPI
    await expect(row.locator("select").nth(1)).toHaveValue("620930000"); // Type: Outcome
    await expect(row.locator("select").nth(2)).toHaveValue("989230000"); // Aggregation: Percentage
    await expect(row.locator("select").nth(3)).toHaveValue("3"); // Layer: Effect
  });

  test("empty Type / Aggregation / Layer / Process show '— not set —' instead of a fake value", async ({ page }) => {
    await setScope(page, undefined, "Revenue Cycle");
    const locked = page.locator("#setup-kpi-body tr", { hasText: "Unclassified KPI" });
    for (const i of [2, 3, 4, 6]) await expect(locked.locator("td").nth(i)).toHaveText("— not set —");
    const row = await unlock(page, "Unclassified KPI");
    for (const i of [1, 2, 3, 5]) {
      await expect(row.locator("select").nth(i)).toHaveValue("");
      await expect(row.locator("select").nth(i).locator("option:checked")).toHaveText("— not set —");
    }
  });

  test("changing a cell saves immediately", async ({ page, dv }) => {
    await setScope(page, undefined, "Revenue Cycle");
    const row = await unlock(page, "Unclassified KPI");
    await pick(page, row.locator("select").nth(3), "Driver");
    await expect(toast(page, "Saved")).toBeVisible();
    expect((await dv.find("strategy_kpis", ID.kpiBlank))?.btm_kpilayer).toBe(2);
    // The row stays unlocked after a save; Done locks it again and shows the new value.
    await expect(row.locator("select").nth(3)).toHaveValue("2");
    await row.getByRole("button", { name: "Done" }).click();
    const locked = page.locator("#setup-kpi-body tr", { hasText: "Unclassified KPI" });
    await expect(locked.locator("td").nth(4)).toHaveText("Driver");
    await expect(page.locator("#setup-kpi-body select")).toHaveCount(0);
  });

  test("Record Type: KPI / Data tag, filter tabs and inline change", async ({ page, dv }) => {
    await setScope(page, undefined, "Revenue Cycle");
    const body = page.locator("#setup-kpi-body");
    await expect(body.locator("tr", { hasText: "Claims Submitted" }).locator(".rec-pill")).toHaveText("Data");
    // A KPI saved before the column existed counts as a KPI.
    await expect(body.locator("tr", { hasText: "Unclassified KPI" }).locator(".rec-pill")).toHaveText("KPI");
    const tabs = body.locator(".rec-filter button");
    await expect(tabs).toHaveText(["All (4)", "KPIs (3)", "Data (1)"]);
    await tabs.filter({ hasText: "Data" }).click();
    await expect(body.locator("tbody tr")).toHaveCount(1);
    await expect(body.locator("tbody tr")).toContainText("Claims Submitted");
    await tabs.filter({ hasText: "KPIs" }).click();
    await expect(body.locator("tbody tr")).toHaveCount(3);
    await expect(body).not.toContainText("Claims Submitted");
    await tabs.filter({ hasText: "All" }).click();
    const row = await unlock(page, "Unclassified KPI");
    await pick(page, row.locator("select").nth(0), "Data");
    await expect(toast(page, "Saved")).toBeVisible();
    expect((await dv.find("strategy_kpis", ID.kpiBlank))?.cr18c_recordtype).toBe(2);
    await expect(tabs).toHaveText(["All (4)", "KPIs (2)", "Data (2)"]);
  });

  test("only one row is editable at a time", async ({ page }) => {
    await setScope(page, undefined, "Revenue Cycle");
    await unlock(page, "Collection Rate");
    await unlock(page, "Unclassified KPI");
    await expect(page.locator("#setup-kpi-body tr.kc-editing")).toHaveCount(1);
    await expect(page.locator("#setup-kpi-body tr.kc-editing")).toContainText("Unclassified KPI");
  });

  test("a failed cell save tells the user", async ({ page, dv }) => {
    await setScope(page, undefined, "Revenue Cycle");
    await dv.failNext("update", "strategy_kpis", "Privilege check failed");
    const row = await unlock(page, "Collection Rate");
    await pick(page, row.locator("select").nth(2), "Value", { verify: false });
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

  test.describe("KPI Setup inside the catalogue", () => {
    test.beforeEach(async ({ page }) => {
      await setScope(page, undefined, "Revenue Cycle");
    });

    test("+ New KPI opens the KPI builder and the new KPI appears in the catalogue", async ({ page, dv }) => {
      await page.getByRole("button", { name: "+ New KPI" }).click();
      await expect(overlay(page).locator("h2")).toHaveText("New KPI");
      await page.locator("#k_name").fill("First Pass Claim Rate");
      await page.locator("#k_bname").fill("Clean claims");
      await page.locator("#k_def").fill("Claims accepted on first submission");
      await step(page, "Process & Paths");
      await pick(page, "#k_proc", "Claims Submission");
      await step(page, "Formula");
      await page.locator("#k_formula").fill("Accepted / Submitted");
      await overlay(page).getByRole("button", { name: "Save Draft" }).click();
      await expect(toast(page, "Draft saved")).toBeVisible();
      await expect(page).toHaveURL(/#\/setup\/kpis$/);
      await expect(page.locator(".page-head h1")).toHaveText("KPI Catalogue");
      await expect(page.locator("#setup-kpi-body tbody tr")).toHaveCount(5);
      await expect(page.locator("#setup-kpi-body")).toContainText("First Pass Claim Rate");
      const kpi = (await dv.rows("strategy_kpis")).find((k) => k.strategy_name === "First Pass Claim Rate");
      expect(kpi).toMatchObject({ btm_status: 1, cr18c_recordtype: 1, _strategy_function_value: ID.funcRevenue });
    });

    test("List / Hierarchy tabs switch views inside the catalogue", async ({ page }) => {
      const tabs = page.locator(".page-head .view-toggle button");
      await expect(tabs).toHaveText(["List", "Hierarchy"]);
      await expect(tabs.filter({ hasText: "List" })).toHaveClass(/active/);

      await tabs.filter({ hasText: "Hierarchy" }).click();
      await expect(page).toHaveURL(/#\/setup\/kpis\/hierarchy$/);
      await expect(page.locator(".page-head h1")).toHaveText("KPI Catalogue");
      await expect(page.locator(".side-item.is-current")).toHaveText("KPI Catalogue");
      await expect(tabs.filter({ hasText: "Hierarchy" })).toHaveClass(/active/);
      await expect(page.locator(".hier-node")).toHaveCount(4);
      await expect(page.getByRole("button", { name: "+ New KPI" })).toBeVisible();

      // Double-clicking a KPI opens it in the catalogue.
      await page.locator(`.hier-node[data-kpi-id="${ID.kpiCollection}"]`).dblclick();
      await expect(page).toHaveURL(new RegExp("#/setup/kpis/" + ID.kpiCollection + "$"));
      await expect(page.locator(".record-head h1")).toHaveText("Collection Rate");

      await page.goBack();
      await page.locator(".page-head .view-toggle button", { hasText: "List" }).click();
      await expect(page).toHaveURL(/#\/setup\/kpis$/);
      await expect(page.locator("#setup-kpi-body tbody tr")).toHaveCount(4);
    });

    test("View opens the KPI page without leaving the catalogue, and Back returns", async ({ page }) => {
      await page.locator("#setup-kpi-body tr", { hasText: "Collection Rate" }).getByRole("button", { name: "View" }).click();
      await expect(page).toHaveURL(new RegExp("#/setup/kpis/" + ID.kpiCollection + "$"));
      await expect(page.locator(".record-head h1")).toHaveText("Collection Rate");
      await expect(page.locator(".side-item.is-current")).toHaveText("KPI Catalogue");
      await page.getByRole("button", { name: "← Back to KPI Catalogue" }).click();
      await expect(page).toHaveURL(/#\/setup\/kpis$/);
      await expect(page.locator("#setup-kpi-body tbody tr")).toHaveCount(4);
    });

    test("All fields on an unlocked row opens the KPI builder; saving returns to the catalogue", async ({ page, dv }) => {
      const row = await unlock(page, "Collection Rate");
      await row.getByRole("button", { name: "All fields" }).click();
      await expect(overlay(page).locator(".kpi-editing-banner")).toContainText("Collection Rate");
      await page.locator("#k_name").fill("Collection Rate (Net)");
      await overlay(page).getByRole("button", { name: "Save", exact: true }).click();
      await expect(toast(page, "Saved")).toBeVisible();
      await expect(page).toHaveURL(/#\/setup\/kpis$/);
      await expect(page.locator("#setup-kpi-body")).toContainText("Collection Rate (Net)");
      expect((await dv.find("strategy_kpis", ID.kpiCollection))?.strategy_name).toBe("Collection Rate (Net)");
    });
  });
});

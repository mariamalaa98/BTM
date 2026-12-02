import { test, expect, open, goHash, setScope, pick, toast, errorToast, overlay, confirm, ID } from "./fixtures";
import type { Page } from "@playwright/test";

const step = (page: Page, name: string) => overlay(page).locator(".steps button", { hasText: name }).click();

test.describe("Foundation — KPI Setup list", () => {
  test.beforeEach(async ({ page }) => {
    await open(page, "#/kpis");
  });

  test("asks for a Department first; New KPI needs a full scope", async ({ page }) => {
    await expect(page.locator("#view")).toContainText("Select a Department");
    await page.getByRole("button", { name: "+ New KPI" }).click();
    await expect(errorToast(page, "Pick scope first")).toBeVisible();
    await expect(page.locator(".overlay")).toHaveCount(0);
  });

  test("lists the department's KPIs with summary counts", async ({ page }) => {
    await setScope(page, "Finance");
    const summary = page.locator(".kpi-summary");
    await expect(summary).toContainText("Total4");
    await expect(summary).toContainText("Active1");
    await expect(summary).toContainText("Draft1");
    await expect(page.locator(".kpitree-node")).toHaveCount(4);
    // Claims Submitted drives Collection Rate, so it is nested under it.
    const parent = page.locator(".kpitree-node", { hasText: "Collection Rate" });
    await expect(parent.locator(".kpitree-child-count")).toHaveText("1");
  });

  test("search narrows the tree", async ({ page }) => {
    await setScope(page, "Finance");
    await page.locator("#kpiSearch").fill("denial");
    await expect(page.locator(".kpitree-node")).toHaveCount(1);
    await expect(page.locator(".kpitree-node")).toContainText("Denial Rate & Rework");
  });

  test("List / Hierarchy / BI Review switch, including back from Hierarchy", async ({ page }) => {
    await setScope(page, "Finance");
    await page.locator(".view-toggle button", { hasText: "Hierarchy" }).click();
    await expect(page.locator(".page-head h1")).toHaveText("KPI Hierarchy");
    await expect(page.locator(".view-toggle button", { hasText: "Hierarchy" })).toHaveClass(/active/);

    await page.locator(".view-toggle button", { hasText: "List" }).click();
    await expect(page.locator(".page-head h1")).toHaveText("KPI Setup");
    await expect(page.locator(".kpitree-node")).toHaveCount(4);

    await page.locator(".view-toggle button", { hasText: "Hierarchy" }).click();
    await page.locator(".view-toggle button", { hasText: "BI Review" }).click();
    await expect(page.locator("#kpi-body")).toContainText("need BI review");
  });

  test("the direct Hierarchy link can switch back to List", async ({ page }) => {
    await setScope(page, "Finance");
    await goHash(page, "#/kpis/hierarchy");
    await expect(page.locator(".page-head h1")).toHaveText("KPI Hierarchy");
    await page.locator(".view-toggle button", { hasText: "List" }).click();
    await expect(page).toHaveURL(/#\/kpis$/);
    await expect(page.locator(".kpitree-node")).toHaveCount(4);
  });

  test("clicking a KPI opens its detail page", async ({ page }) => {
    await setScope(page, "Finance");
    await page.locator(".kpitree-node", { hasText: "Denial Rate" }).click();
    await expect(page).toHaveURL(new RegExp(ID.kpiDenial));
    await expect(page.locator(".record-head h1")).toHaveText("Denial Rate & Rework");
  });

  test("BI Review lists KPIs needing review and bulk-marks Drafts as Pending", async ({ page, dv }) => {
    await setScope(page, "Finance");
    await page.locator(".view-toggle button", { hasText: "BI Review" }).click();
    await expect(page.locator("#kpi-body tbody tr")).toHaveCount(4);
    await page.getByRole("button", { name: "Mark 1 missing as Pending BI Review" }).click();
    await confirm(page, "Mark Pending");
    await expect(toast(page, "Done")).toContainText("1 marked Pending BI Review");
    expect((await dv.find("strategy_kpis", ID.kpiClaims))?.btm_status).toBe(2);
  });
});

test.describe("Foundation — KPI detail & BI review", () => {
  test("shows choice labels, drivers and decision rules", async ({ page }) => {
    await open(page, "#/kpis/" + ID.kpiCollection);
    await expect(page.locator(".record-head h1")).toHaveText("Collection Rate");
    await expect(page.locator(".record-head .badge")).toHaveText("Active");
    const view = page.locator("#view");
    await expect(view).toContainText("Higher is Better");
    await expect(view).toContainText("Effect");
    const drivers = page.locator(".surface", { hasText: "Driver Bindings" }).locator("tbody tr");
    await expect(drivers).toHaveCount(1);
    await expect(drivers).toContainText("Claims Submitted");
    await expect(drivers).toContainText("Positive");
    await expect(drivers).toContainText("60%");
    const rules = page.locator(".surface", { hasText: "Decision Rules" }).locator("tbody tr");
    await expect(rules).toContainText("Below 80 · 2");
    await expect(rules).toContainText("Investigate");
    await expect(view).not.toContainText(/undefined|null%|nulld|NaN/);
  });

  test("a KPI with empty fields shows dashes, never undefined/null", async ({ page }) => {
    await open(page, "#/kpis/" + ID.kpiBlank);
    await expect(page.locator(".record-head h1")).toHaveText("Unclassified KPI");
    await expect(page.locator("#view")).not.toContainText(/undefined|null%|nulld|NaN/);
    await expect(page.locator("#view")).toContainText("No drivers bound.");
  });

  test("Submit for BI Review moves a Draft to Pending", async ({ page, dv }) => {
    await open(page, "#/kpis/" + ID.kpiClaims);
    await page.getByRole("button", { name: "Submit for BI Review" }).click();
    await confirm(page, "Submit");
    await expect(toast(page, "Submitted")).toBeVisible();
    await expect(page.locator(".record-head .badge")).toHaveText("Pending BI Review");
    expect((await dv.find("strategy_kpis", ID.kpiClaims))?.btm_status).toBe(2);
  });

  test("BI approval requires the BI fields, then activates", async ({ page, dv }) => {
    await open(page, "#/kpis/" + ID.kpiDenial);
    await page.getByRole("button", { name: "Open BI Review" }).click();
    await expect(overlay(page).locator("h2")).toHaveText("BI Review — Denial Rate & Rework");
    const approve = overlay(page).getByRole("button", { name: "Approve & Activate" });
    await approve.click();
    await expect(errorToast(page, "Missing required field")).toContainText("Data Source (Fact)");
    await page.locator("#b_dsfact").fill("fact_claims");
    await approve.click();
    await expect(toast(page, "Approved")).toBeVisible();
    await expect(page.locator(".record-head .badge")).toHaveText("Active");
    expect(await dv.find("strategy_kpis", ID.kpiDenial)).toMatchObject({ btm_status: 3, btm_pmhandoffstatus: 1, btm_datasourcefact: "fact_claims" });
  });

  test("BI rejection needs a comment and returns the KPI to Draft", async ({ page, dv }) => {
    await open(page, "#/kpis/" + ID.kpiDenial);
    await page.getByRole("button", { name: "Open BI Review" }).click();
    await overlay(page).getByRole("button", { name: "Reject → Draft" }).click();
    const reject = overlay(page).getByRole("button", { name: "Reject → Draft" });
    await reject.click();
    await expect(errorToast(page, "Comment required")).toBeVisible();
    await page.locator("#rej").fill("Formula unclear");
    await reject.click();
    await expect(toast(page, "Rejected")).toBeVisible();
    expect(await dv.find("strategy_kpis", ID.kpiDenial)).toMatchObject({ btm_status: 1, btm_bireviewcomment: "Formula unclear" });
  });
});

test.describe("Foundation — KPI builder", () => {
  test("creates a KPI with a driver and a decision rule", async ({ page, dv }) => {
    await open(page, "#/kpis");
    await setScope(page, "Finance", "Revenue Cycle");
    await page.getByRole("button", { name: "+ New KPI" }).click();
    await expect(overlay(page).locator("h2")).toHaveText("New KPI");
    const save = overlay(page).getByRole("button", { name: "Save Draft" });

    await save.click();
    await expect(errorToast(page, "Missing required field")).toContainText("KPI Name");
    await page.locator("#k_name").fill("First Pass Claim Rate");
    await page.locator("#k_bname").fill("Clean claims");
    await page.locator("#k_def").fill("Claims accepted on first submission");

    await save.click();
    await expect(errorToast(page, "Missing required field")).toContainText("Primary Process");
    await expect(overlay(page).locator(".steps button.active")).toContainText("Process & Paths");
    await pick(page, "#k_proc", "Claims Submission");

    await save.click();
    await expect(errorToast(page, "Missing required field")).toContainText("KPI Formula");
    await page.locator("#k_formula").fill("Accepted / Submitted");

    await step(page, "Thresholds & Rules");
    await page.locator("#ru_name").fill("Drop below 90");
    await page.locator("#ru_val").fill("90");
    await page.locator("#ru_dur").fill("1 week");
    await page.locator("#ru_due").fill("3");
    await overlay(page).locator(".rel-add").getByRole("button", { name: "Add" }).click();
    await expect(overlay(page).locator(".rel-block tbody tr")).toContainText("Drop below 90");

    await step(page, "Drivers");
    // Only same-department KPIs are offered as drivers.
    const driverOpts = await page.locator("#dr_kpi option").allInnerTexts();
    expect(driverOpts).toContain("Claims Submitted");
    expect(driverOpts).not.toContain("Average Wait Time");
    await pick(page, "#dr_kpi", "Claims Submitted");
    await page.locator("#dr_weight").fill("70");
    await page.locator("#dr_order").fill("1");
    await overlay(page).locator(".rel-add").getByRole("button", { name: "Add" }).click();
    await expect(overlay(page).locator(".rel-block tbody tr")).toContainText("Claims Submitted");

    await save.click();
    await expect(toast(page, "Draft saved")).toBeVisible();
    await expect(page.locator(".overlay")).toHaveCount(0);

    const kpi = (await dv.rows("strategy_kpis")).find((k) => k.strategy_name === "First Pass Claim Rate");
    expect(kpi).toMatchObject({ btm_status: 1, btm_setupphase: 1, _strategy_process_value: ID.procClaims, _strategy_function_value: ID.funcRevenue });
    expect(String(kpi?.btm_kpicontextid)).toMatch(/^KPI_Context_KPI-/);
    const kid = String(kpi?.strategy_kpisid);
    const drv = (await dv.rows("btm_kpidriverbinding")).filter((b) => b._btm_kpi_value === kid);
    expect(drv).toHaveLength(1);
    expect(drv[0]).toMatchObject({ _btm_driverkpi_value: ID.kpiClaims, btm_driverweight: 70, btm_investigationorder: 1 });
    const rules = (await dv.rows("btm_decisionrule")).filter((r) => r._btm_kpi_value === kid);
    expect(rules).toHaveLength(1);
    expect(rules[0]).toMatchObject({ btm_thresholdvalue: 90, btm_duedays: 3 });
  });

  test("editing a KPI and removing a driver deletes the binding", async ({ page, dv }) => {
    await open(page, "#/kpis/" + ID.kpiCollection);
    await page.locator(".record-head").getByRole("button", { name: "Edit" }).click();
    await expect(overlay(page).locator(".kpi-editing-banner")).toContainText("Collection Rate");
    await step(page, "Drivers");
    // The KPI being edited is never offered as its own driver.
    expect(await page.locator("#dr_kpi option").allInnerTexts()).not.toContain("Collection Rate");
    await overlay(page).locator(".rel-block .lnk-del").click();
    await expect(overlay(page).locator(".rel-block")).toContainText("None added yet.");
    await overlay(page).getByRole("button", { name: "Save", exact: true }).click();
    await expect(toast(page, "Saved")).toBeVisible();
    expect(await dv.find("btm_kpidriverbinding", ID.drvClaimsToCollection)).toBeNull();
    await expect(page.locator(".surface", { hasText: "Driver Bindings" })).toContainText("No drivers bound.");
  });

  test("a failed related-record delete is reported", async ({ page, dv }) => {
    await open(page, "#/kpis/" + ID.kpiCollection);
    await page.locator(".record-head").getByRole("button", { name: "Edit" }).click();
    await step(page, "Drivers");
    await overlay(page).locator(".rel-block .lnk-del").click();
    await dv.failNext("delete", "btm_kpidriverbinding", "Locked");
    await overlay(page).getByRole("button", { name: "Save", exact: true }).click();
    await expect(errorToast(page, "Some removals failed")).toContainText("1 related record(s)");
    expect(await dv.find("btm_kpidriverbinding", ID.drvClaimsToCollection)).not.toBeNull();
  });

  test("Back from a KPI returns to the list", async ({ page }) => {
    await open(page, "#/kpis/" + ID.kpiCollection);
    await page.getByRole("button", { name: "← Back to KPI Setup" }).click();
    await expect(page).toHaveURL(/#\/kpis$/);
    await goHash(page, "#/kpis/hierarchy");
    await expect(page.locator(".page-head h1")).toHaveText("KPI Hierarchy");
  });
});

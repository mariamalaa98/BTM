import { test, expect, open, goHash, setScope, pick, toast, errorToast, overlay, confirm, ID } from "./fixtures";
import type { Page } from "@playwright/test";

const step = (page: Page, name: string) => overlay(page).locator(".steps button", { hasText: name }).click();

test.describe("KPI Setup is hidden for now (SHOW_KPI_SETUP = false)", () => {
  test("no menu entry; its addresses open the KPI Catalogue, which has the Excel buttons", async ({ page }) => {
    await open(page, "#/kpis");
    await expect(page).toHaveURL(/#\/setup\/kpis$/);
    await expect(page.locator(".page-head h1")).toHaveText("KPI Catalogue");
    await expect(page.locator(".side-item", { hasText: "KPI Setup" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "⤓ Export" })).toBeVisible();
    await expect(page.getByRole("button", { name: "⤒ Import" })).toBeVisible();
    await goHash(page, "#/kpis/hierarchy");
    await expect(page).toHaveURL(/#\/setup\/kpis\/hierarchy$/);
    await goHash(page, "#/kpis/" + ID.kpiCollection);
    await expect(page).toHaveURL(new RegExp("#/setup/kpis/" + ID.kpiCollection + "$"));
    await expect(page.locator(".record-head h1")).toHaveText("Collection Rate");
  });
});

// The KPI Setup page itself is hidden; these run again when SHOW_KPI_SETUP is set back to true.
test.describe.skip("Foundation — KPI Setup list", () => {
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

  test("List / Hierarchy switch, including back from Hierarchy; no BI Review tab", async ({ page }) => {
    await setScope(page, "Finance");
    await page.locator(".view-toggle button", { hasText: "Hierarchy" }).click();
    await expect(page.locator(".page-head h1")).toHaveText("KPI Hierarchy");
    await expect(page.locator(".view-toggle button", { hasText: "Hierarchy" })).toHaveClass(/active/);

    await page.locator(".view-toggle button", { hasText: "List" }).click();
    await expect(page.locator(".page-head h1")).toHaveText("KPI Setup");
    await expect(page.locator(".kpitree-node")).toHaveCount(4);

    await expect(page.locator(".view-toggle button")).toHaveText(["List", "Hierarchy"]);
    await page.locator(".view-toggle button", { hasText: "Hierarchy" }).click();
    await expect(page.locator(".view-toggle button")).toHaveText(["List", "Hierarchy"]);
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
});

test.describe("Foundation — KPI detail & BI review", () => {
  test("shows choice labels and drivers, but not thresholds or decision rules", async ({ page }) => {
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
    // Thresholds & Decision Rules are hidden from KPI Setup.
    await expect(view).not.toContainText("Decision Rules");
    await expect(view.locator("dt", { hasText: /^Threshold$/ })).toHaveCount(0);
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
  test("RACI and Thresholds & Rules are hidden: no steps, Next/Back skip them, detail shows no owners", async ({ page }) => {
    await open(page, "#/kpis");
    await setScope(page, "Finance", "Revenue Cycle");
    await page.getByRole("button", { name: "+ New KPI" }).click();
    const steps = overlay(page).locator(".steps button");
    await expect(steps).toHaveCount(6);
    await expect(steps.filter({ hasText: "RACI" })).toHaveCount(0);
    await expect(steps.filter({ hasText: "Thresholds" })).toHaveCount(0);
    await step(page, "Formula");
    await overlay(page).getByRole("button", { name: "Next →" }).click();
    await expect(overlay(page).locator(".steps button.active")).toContainText("Drivers");
    await overlay(page).getByRole("button", { name: "← Back" }).click();
    await expect(overlay(page).locator(".steps button.active")).toContainText("Formula");

    await open(page, "#/kpis/" + ID.kpiCollection);
    await expect(page.locator(".record-head h1")).toHaveText("Collection Rate");
    await expect(page.locator(".surface h3", { hasText: "Scope" })).toHaveText("Scope");
    await expect(page.locator("#view")).not.toContainText("RACI");
    await expect(page.locator("#view")).not.toContainText("Owner (R)");
  });

  test("creates a KPI with a driver, without asking for a threshold", async ({ page, dv }) => {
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

    await step(page, "Drivers");
    // Only same-department KPIs are offered as drivers.
    const driverOpts = await page.locator("#dr_kpi option").allInnerTexts();
    expect(driverOpts).toContain("Claims Submitted");
    expect(driverOpts).not.toContain("Average Wait Time");
    await pick(page, "#dr_kpi", "Claims Submitted");
    await page.locator("#dr_weight").fill("70");
    // Investigation Order is hidden (SHOW_INV_ORDER = false): no field, not required.
    await expect(page.locator("#dr_order")).toHaveCount(0);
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
    expect(drv[0]).toMatchObject({ _btm_driverkpi_value: ID.kpiClaims, btm_driverweight: 70 });
    expect(drv[0].btm_investigationorder ?? null).toBeNull();
    // No threshold is defaulted in and no decision rules are created.
    expect(kpi?.btm_thresholdseverity ?? null).toBeNull();
    expect((await dv.rows("btm_decisionrule")).filter((r) => r._btm_kpi_value === kid)).toHaveLength(0);
  });

  test("Record Type defaults to KPI; a Data record is saved as Data and tagged on its page", async ({ page, dv }) => {
    await open(page, "#/kpis");
    await setScope(page, "Finance", "Revenue Cycle");
    await page.getByRole("button", { name: "+ New KPI" }).click();
    await expect(page.locator("#k_rtype")).toHaveValue("1");
    await expect(overlay(page)).toContainText("Choose Data if it is not a KPI type");
    // A KPI shows its KPI-only fields; text typed there is dropped if the record becomes Data.
    for (const f of ["#k_def", "#k_ktype", "#k_layer"]) await expect(page.locator(f)).toHaveCount(1);
    await page.locator("#k_def").fill("Typed before switching to Data");
    await pick(page, "#k_rtype", "Data");
    // Data needs only Name, Business Name, Polarity, Process, Unit, Aggregation (+ scope).
    // Business Definition, KPI Type, KPI Layer and Formula are hidden.
    const label = (text: string) => overlay(page).locator(".field span", { hasText: text });
    for (const f of ["#k_def", "#k_ktype", "#k_layer"]) await expect(page.locator(f)).toHaveCount(0);
    // No Drivers step for Data.
    await expect(overlay(page).locator(".steps button")).toHaveText([/Identity/, /Scope/, /Process & Paths/, /Formula/, /Cross-Function/]);
    await expect(label("KPI Business Name").locator("b")).toHaveCount(1);
    await expect(label("Polarity").locator("b")).toHaveCount(1);
    const save = overlay(page).getByRole("button", { name: "Save Draft" });
    await save.click();
    await expect(errorToast(page, "Missing required field")).toContainText("KPI Name");
    await page.locator("#k_name").fill("Claims Received");
    await save.click();
    await expect(errorToast(page, "Missing required field")).toContainText("KPI Business Name");
    await page.locator("#k_bname").fill("Claims count");
    await save.click();
    await expect(errorToast(page, "Missing required field")).toContainText("Primary Process");
    await pick(page, "#k_proc", "Claims Submission");
    await step(page, "Formula");
    await expect(page.locator("#k_formula")).toHaveCount(0);
    await expect(label("Unit of Measure").locator("b")).toHaveCount(1);
    await expect(label("Aggregation Rule").locator("b")).toHaveCount(1);
    await save.click();
    await expect(toast(page, "Draft saved")).toBeVisible();
    const kpi = (await dv.rows("strategy_kpis")).find((k) => k.strategy_name === "Claims Received");
    expect(kpi).toMatchObject({ cr18c_recordtype: 2, btm_unitofmeasure: 1, strategy_aggregatetype: 989230000, btm_polarity: 1, _strategy_process_value: ID.procClaims });
    // KPI-only values (including the defaults and the text typed earlier) are not kept on a Data record.
    expect(kpi?.strategy_kpitype ?? null).toBeNull();
    expect(kpi?.btm_kpilayer ?? null).toBeNull();
    expect(kpi?.btm_businessdefinition ?? null).toBeNull();
    expect(kpi?.btm_kpiformula ?? null).toBeNull();

    await goHash(page, "#/kpis/" + String(kpi?.strategy_kpisid));
    await expect(page.locator(".record-head .rec-pill")).toHaveText("Data");
    await expect(page.locator("dt", { hasText: "Record Type" }).locator("xpath=following-sibling::dd[1]")).toHaveText("Data");
    for (const t of ["KPI Type", "Layer", "Formula"]) await expect(page.locator("dt", { hasText: new RegExp("^" + t + "$") })).toHaveCount(0);
    // Editing keeps the saved Record Type.
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await expect(page.locator("#k_rtype")).toHaveValue("2");
    await expect(page.locator("#k_ktype")).toHaveCount(0);
    // Switching back to KPI brings the KPI fields back.
    await pick(page, "#k_rtype", "KPI");
    await expect(overlay(page).locator(".steps button", { hasText: "Drivers" })).toHaveCount(1);
    for (const f of ["#k_def", "#k_ktype", "#k_layer"]) await expect(page.locator(f)).toHaveCount(1);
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
    // The hidden threshold and decision rules are left as they were.
    expect(await dv.find("strategy_kpis", ID.kpiCollection)).toMatchObject({ btm_thresholdseverity: 3 });
    expect((await dv.rows("btm_decisionrule")).filter((r) => r._btm_kpi_value === ID.kpiCollection).length).toBeGreaterThan(0);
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

  test("an empty Primary Process list explains why and names the functions that have processes", async ({ page }) => {
    await open(page, "#/kpis");
    await setScope(page, "Finance", "Accounting");
    await page.getByRole("button", { name: "+ New KPI" }).click();
    await step(page, "Process & Paths");
    expect(await page.locator("#k_proc option").count()).toBe(1); // only "— select —"
    const note = overlay(page).locator(".inline-note", { hasText: "No processes in" });
    await expect(note).toContainText("Finance / Accounting");
    await expect(note).toContainText("Revenue Cycle");

    await page.goto("about:blank");
    await open(page, "#/kpis");
    await setScope(page, "Finance", "Revenue Cycle");
    await page.getByRole("button", { name: "+ New KPI" }).click();
    await step(page, "Process & Paths");
    await expect(overlay(page).locator(".inline-note", { hasText: "No processes in" })).toHaveCount(0);
  });

  test("Back from a KPI returns to the KPI Catalogue", async ({ page }) => {
    await open(page, "#/kpis/" + ID.kpiCollection);
    await page.getByRole("button", { name: "← Back to KPI Catalogue" }).click();
    await expect(page).toHaveURL(/#\/setup\/kpis$/);
  });
});

import { test, expect, open, goHash, setScope, pick, toast, errorToast, overlay, ID } from "./fixtures";
import type { Page } from "@playwright/test";

const step = (page: Page, name: string) => overlay(page).locator(".steps button", { hasText: name }).click();

test.describe("KPI Setup page is removed", () => {
  test("no menu entry; its old addresses open the KPI Catalogue, which has the Excel buttons", async ({ page }) => {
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

test.describe("Foundation — KPI detail", () => {
  test("shows choice labels and drivers, but not thresholds or decision rules", async ({ page }) => {
    await open(page, "#/kpis/" + ID.kpiCollection);
    await expect(page.locator(".record-head h1")).toHaveText("Collection Rate");
    await expect(page.locator(".record-head .badge")).toHaveText("Active");
    const view = page.locator("#view");
    await expect(view).toContainText("Higher is Better");
    await expect(view).not.toContainText("Effect"); // KPI Layer was removed from KPI setup
    const drivers = page.locator(".surface", { hasText: "Driver Bindings" }).locator("tbody tr");
    await expect(drivers).toHaveCount(1);
    await expect(drivers).toContainText("Claims Submitted");
    await expect(drivers).toContainText("Positive");
    await expect(drivers).toContainText("60%");
    // Thresholds & Decision Rules are hidden.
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

  // BI Review was removed from BTM (PBI 79303). Its stored data is kept until its disposition is confirmed.
  test("a Draft KPI has no BI Review action", async ({ page }) => {
    await open(page, "#/kpis/" + ID.kpiClaims);
    await expect(page.locator(".record-head h1")).toHaveText("Claims Submitted");
    await expect(page.getByRole("button", { name: /BI Review/ })).toHaveCount(0);
    await expect(page.locator(".surface h3", { hasText: /^Measurement$/ })).toHaveCount(1);
    await expect(page.locator("#view")).not.toContainText("BI Review");
    await expect(page.locator("#view")).not.toContainText("Pending BI");
  });

  test("a KPI already Pending BI Review shows no review card or actions, and keeps its stored status", async ({ page, dv }) => {
    await open(page, "#/kpis/" + ID.kpiDenial);
    await expect(page.locator(".record-head h1")).toHaveText("Denial Rate & Rework");
    await expect(page.locator(".route-card")).toHaveCount(0);
    for (const name of ["Open BI Review", "Approve & Activate", "Reject → Draft", "Submit for BI Review"])
      await expect(page.getByRole("button", { name })).toHaveCount(0);
    await expect(page.locator("#view dt", { hasText: /^Reviewed$/ })).toHaveCount(0);
    expect((await dv.find("strategy_kpis", ID.kpiDenial))?.btm_status).toBe(2);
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
    // A Data record is not a KPI, so it is not offered (Bug 86207).
    expect(driverOpts).not.toContain("Unclassified KPI");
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
    // The generated Context ID is cut to its column's limit instead of failing the save (Bug 85585).
    expect(String(kpi?.btm_kpicontextid).length).toBeLessThanOrEqual(30);
    const kid = String(kpi?.strategy_kpisid);
    const drv = (await dv.rows("btm_kpidriverbinding")).filter((b) => b._btm_kpi_value === kid);
    expect(drv).toHaveLength(1);
    expect(drv[0]).toMatchObject({ _btm_driverkpi_value: ID.kpiClaims, btm_driverweight: 70 });
    expect(drv[0].btm_investigationorder ?? null).toBeNull();
    // No threshold is defaulted in and no decision rules are created.
    expect(kpi?.btm_thresholdseverity ?? null).toBeNull();
    expect((await dv.rows("btm_decisionrule")).filter((r) => r._btm_kpi_value === kid)).toHaveLength(0);
  });

  test("Save Draft writes nothing when any staged text is too long (Bug 85585 / 84563)", async ({ page, dv }) => {
    await open(page, "#/kpis");
    await setScope(page, "Finance", "Revenue Cycle");
    await page.getByRole("button", { name: "+ New KPI" }).click();
    await expect(page.locator("#k_name")).toHaveAttribute("maxlength", "842");
    await page.locator("#k_name").fill("Partial Save Check");
    await page.locator("#k_bname").fill("Partial");
    await page.locator("#k_def").fill("Definition");
    await step(page, "Process & Paths");
    await pick(page, "#k_proc", "Claims Submission");
    await step(page, "Formula");
    await page.locator("#k_formula").fill("A / B");
    await step(page, "Drivers");
    await expect(page.locator("#dr_desc")).toHaveAttribute("maxlength", "50");
    await pick(page, "#dr_kpi", "Claims Submitted");
    await page.locator("#dr_weight").fill("40");
    // A script-set value skips maxlength, the way a stale form or pasted import would.
    await page.locator("#dr_desc").evaluate((el: HTMLInputElement) => { el.removeAttribute("maxlength"); el.value = "d".repeat(60); });
    await overlay(page).locator(".rel-add").getByRole("button", { name: "Add" }).click();
    const before = (await dv.rows("strategy_kpis")).length;
    await overlay(page).getByRole("button", { name: "Save Draft" }).click();
    await expect(errorToast(page, "Text too long")).toContainText('"Relationship Description" is too long (60 characters). It can have at most 50 characters');
    // Nothing was written: the KPI is not saved without its driver, and the form stays open.
    expect(await dv.rows("strategy_kpis")).toHaveLength(before);
    await expect(overlay(page).locator("h2")).toHaveText("New KPI");
  });

  test("a KPI with every text box at its limit saves; the name stops where Dataverse's search index can hold it (Bug 90541)", async ({ page, dv }) => {
    await open(page, "#/kpis");
    await setScope(page, "Finance", "Revenue Cycle");
    await page.getByRole("button", { name: "+ New KPI" }).click();
    const name = page.locator("#k_name");
    await expect(name).toHaveAttribute("maxlength", "842");
    await name.fill("n".repeat(850));
    await expect(name).toHaveValue("n".repeat(842));
    await page.locator("#k_bname").fill("b".repeat(100));
    await page.locator("#k_def").fill("d".repeat(2000));
    await step(page, "Process & Paths");
    await pick(page, "#k_proc", "Claims Submission");
    await step(page, "Formula");
    await page.locator("#k_formula").fill("f".repeat(2000));
    await overlay(page).getByRole("button", { name: "Save Draft" }).click();
    await expect(toast(page, "Draft saved")).toBeVisible();
    expect((await dv.rows("strategy_kpis")).some((r) => r.strategy_name === "n".repeat(842))).toBe(true);
  });

  test("Dataverse's search-index error is shown in plain words (Bug 90541)", async ({ page, dv }) => {
    await open(page, "#/kpis");
    await setScope(page, "Finance", "Revenue Cycle");
    await page.getByRole("button", { name: "+ New KPI" }).click();
    await page.locator("#k_name").fill("Index Error Check");
    await page.locator("#k_bname").fill("Index");
    await page.locator("#k_def").fill("Definition");
    await step(page, "Process & Paths");
    await pick(page, "#k_proc", "Claims Submission");
    await step(page, "Formula");
    await page.locator("#k_formula").fill("A / B");
    await dv.failNext("create", "strategy_kpis", "Sql error: The index entry of length 1716 bytes for the index 'ndx_QF_SortedScan_028E6E0A' exceeds the maximum length of 1700 bytes for nonclustered indexes. CRM ErrorCode: -2147185344");
    await overlay(page).getByRole("button", { name: "Save Draft" }).click();
    await expect(errorToast(page, "Save failed")).toContainText("The name is too long to be saved and searched. Shorten the name and try again.");
    await expect(errorToast(page, "Save failed")).not.toContainText("Sql error");
  });

  test("a Save Draft that fails part-way leaves nothing behind, and saving again makes one KPI (Bug 85585)", async ({ page, dv }) => {
    await open(page, "#/kpis");
    await setScope(page, "Finance", "Revenue Cycle");
    await page.getByRole("button", { name: "+ New KPI" }).click();
    await page.locator("#k_name").fill("Rollback Check");
    await page.locator("#k_bname").fill("Rollback");
    await page.locator("#k_def").fill("Definition");
    await step(page, "Process & Paths");
    await pick(page, "#k_proc", "Claims Submission");
    await pick(page, "#pa_proc", "Claim Review");
    await page.locator("#pa_seq").fill("1");
    await overlay(page).locator(".rel-add").getByRole("button", { name: "Add" }).click();
    await step(page, "Formula");
    await page.locator("#k_formula").fill("A / B");
    await step(page, "Drivers");
    await pick(page, "#dr_kpi", "Claims Submitted");
    await page.locator("#dr_weight").fill("40");
    await overlay(page).locator(".rel-add").getByRole("button", { name: "Add" }).click();
    const paths = (await dv.rows("btm_kpiprocesspath")).length;
    const named = async () => (await dv.rows("strategy_kpis")).filter((k) => k.strategy_name === "Rollback Check").length;
    const save = overlay(page).getByRole("button", { name: "Save Draft" });

    // The KPI and its path are created first; then the driver is refused by the server.
    await dv.failNext("create", "btm_kpidriverbinding", "Value is too long");
    await save.click();
    await expect(errorToast(page, "Save failed")).toContainText("Value is too long");
    expect(await named()).toBe(0);
    expect(await dv.rows("btm_kpiprocesspath")).toHaveLength(paths);

    // If the KPI cannot be removed, it is completed by the next save rather than created twice.
    await dv.failNext("create", "btm_kpidriverbinding", "Value is too long");
    await dv.failNext("delete", "strategy_kpis", "No delete privilege");
    await save.click();
    await expect(errorToast(page, "Save failed").last()).toContainText("could not be removed");
    expect(await named()).toBe(1);
    await overlay(page).getByRole("button", { name: "Save", exact: true }).click();
    await expect(toast(page, "Saved")).toBeVisible();
    expect(await named()).toBe(1);
    expect(await dv.rows("btm_kpiprocesspath")).toHaveLength(paths + 1);
  });

  test("Record Type defaults to KPI; a Data record is saved as Data and tagged on its page", async ({ page, dv }) => {
    await open(page, "#/kpis");
    await setScope(page, "Finance", "Revenue Cycle");
    await page.getByRole("button", { name: "+ New KPI" }).click();
    await expect(page.locator("#k_rtype")).toHaveValue("1");
    await expect(overlay(page)).toContainText("Choose Data if it is not a KPI type");
    // A KPI shows its KPI-only fields; text typed there is dropped if the record becomes Data.
    for (const f of ["#k_def", "#k_ktype"]) await expect(page.locator(f)).toHaveCount(1);
    await expect(page.locator("#k_layer")).toHaveCount(0); // KPI Layer was removed from KPI setup
    await page.locator("#k_def").fill("Typed before switching to Data");
    await pick(page, "#k_rtype", "Data");
    // Data needs only Name, Business Name, Polarity, Process, Unit, Aggregation (+ scope).
    // Business Definition, KPI Type and Formula are hidden.
    const label = (text: string) => overlay(page).locator(".field span", { hasText: text });
    for (const f of ["#k_def", "#k_ktype"]) await expect(page.locator(f)).toHaveCount(0);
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
    expect(kpi?.btm_businessdefinition ?? null).toBeNull();
    expect(kpi?.btm_kpiformula ?? null).toBeNull();

    await goHash(page, "#/kpis/" + String(kpi?.strategy_kpisid));
    await expect(page.locator(".record-head .rec-pill")).toHaveText("Data");
    await expect(page.locator("dt", { hasText: "Record Type" }).locator("xpath=following-sibling::dd[1]")).toHaveText("Data");
    for (const t of ["KPI Type", "Formula"]) await expect(page.locator("dt", { hasText: new RegExp("^" + t + "$") })).toHaveCount(0);
    // Editing keeps the saved Record Type.
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await expect(page.locator("#k_rtype")).toHaveValue("2");
    await expect(page.locator("#k_ktype")).toHaveCount(0);
    // Switching back to KPI brings the KPI fields back.
    await pick(page, "#k_rtype", "KPI");
    await expect(overlay(page).locator(".steps button", { hasText: "Drivers" })).toHaveCount(1);
    for (const f of ["#k_def", "#k_ktype"]) await expect(page.locator(f)).toHaveCount(1);
  });

  test("drivers and processes already added are not offered again until removed (Bug 85515)", async ({ page }) => {
    await open(page, "#/kpis/" + ID.kpiCollection);
    await page.getByRole("button", { name: "Edit" }).first().click();
    const add = overlay(page).locator(".rel-add").getByRole("button", { name: "Add" });
    const remove = overlay(page).locator(".rel-block .lnk-del");
    const options = (id: string) => page.locator(id + " option").allInnerTexts();

    await step(page, "Drivers");
    expect(await options("#dr_kpi")).not.toContain("Claims Submitted");
    await remove.first().click();
    expect(await options("#dr_kpi")).toContain("Claims Submitted");

    await step(page, "Process & Paths");
    while (await remove.count()) await remove.first().click();
    await pick(page, "#pa_proc", "Claim Review");
    await page.locator("#pa_seq").fill("1");
    await add.click();
    await expect(remove).toHaveCount(1);
    expect((await options("#pa_proc")).some((l) => l.startsWith("Claim Review"))).toBe(false);
    expect((await options("#pa_proc")).some((l) => l.startsWith("Claims Submission"))).toBe(false);
    await remove.first().click();
    expect((await options("#pa_proc")).some((l) => l.startsWith("Claim Review"))).toBe(true);
  });

  test("a KPI's parent cannot be added as its driver (Bug 86188)", async ({ page }) => {
    await open(page, "#/kpis/" + ID.kpiClaims);
    await page.locator(".record-head").getByRole("button", { name: "Edit" }).click();
    await step(page, "Drivers");
    const add = overlay(page).locator(".rel-add").getByRole("button", { name: "Add" });
    await pick(page, "#dr_kpi", "Collection Rate");
    await page.locator("#dr_weight").fill("10");
    await add.click();
    await expect(errorToast(page, "Inverse binding not allowed")).toContainText('"Claims Submitted" is already a driver of "Collection Rate"');
    await expect(overlay(page).locator(".rel-block")).toContainText("None added yet.");
    await pick(page, "#dr_kpi", "Denial Rate");
    await add.click();
    await expect(overlay(page).locator(".rel-block tbody tr")).toContainText("Denial Rate");
  });

  test("a driver can be added without a weight, and the weight stays empty", async ({ page, dv }) => {
    await open(page, "#/kpis");
    await setScope(page, "Finance", "Revenue Cycle");
    await page.getByRole("button", { name: "+ New KPI" }).click();
    await page.locator("#k_name").fill("No Weight KPI");
    await page.locator("#k_bname").fill("No weight");
    await page.locator("#k_def").fill("Definition");
    await step(page, "Process & Paths");
    await pick(page, "#k_proc", "Claims Submission");
    await step(page, "Formula");
    await page.locator("#k_formula").fill("A / B");
    await step(page, "Drivers");
    await pick(page, "#dr_kpi", "Claims Submitted");
    await overlay(page).locator(".rel-add").getByRole("button", { name: "Add" }).click();
    await expect(overlay(page).locator(".rel-block tbody tr")).toContainText("Claims Submitted");
    await expect(overlay(page).locator(".rel-block tbody tr")).not.toContainText("%");
    await overlay(page).getByRole("button", { name: "Save Draft" }).click();
    await expect(toast(page, "Draft saved")).toBeVisible();
    const kid = (await dv.rows("strategy_kpis")).find((k) => k.strategy_name === "No Weight KPI")?.strategy_kpisid;
    const drv = (await dv.rows("btm_kpidriverbinding")).filter((b) => b._btm_kpi_value === kid);
    expect(drv).toHaveLength(1);
    expect(drv[0].btm_driverweight ?? null).toBeNull();
  });

  test("a negative path sequence or driver weight is refused in plain words; a weight of 0 is allowed (Bug 90614)", async ({ page, dv }) => {
    await open(page, "#/kpis");
    await setScope(page, "Finance", "Revenue Cycle");
    await page.getByRole("button", { name: "+ New KPI" }).click();
    await page.locator("#k_name").fill("Range Check KPI");
    await page.locator("#k_bname").fill("Range");
    await page.locator("#k_def").fill("Definition");
    const add = overlay(page).locator(".rel-add").getByRole("button", { name: "Add" });
    const rows = overlay(page).locator(".rel-block tbody tr");

    await step(page, "Process & Paths");
    await pick(page, "#k_proc", "Claims Submission");
    await expect(page.locator("#pa_seq")).toHaveAttribute("min", "1");
    await expect(page.locator("#pa_seq")).toHaveAttribute("max", "999");
    await pick(page, "#pa_proc", "Claim Review");
    await page.locator("#pa_seq").fill("-1");
    await add.click();
    await expect(errorToast(page, "Invalid number")).toContainText('"Sequence" must be between 1 and 999 (you entered -1)');
    await expect(rows).toContainText("None added yet.");
    await page.locator("#pa_seq").fill("1");
    await add.click();
    await expect(rows).toContainText("Claim Review");

    await step(page, "Formula");
    await page.locator("#k_formula").fill("A / B");
    await step(page, "Drivers");
    await expect(page.locator("#dr_weight")).toHaveAttribute("min", "0");
    await expect(page.locator("#dr_weight")).toHaveAttribute("max", "100");
    await pick(page, "#dr_kpi", "Claims Submitted");
    await page.locator("#dr_weight").fill("-20");
    await add.click();
    await expect(errorToast(page, "Invalid number")).toContainText('"Driver Weight" must be between 0 and 100 (you entered -20)');
    await expect(rows).toContainText("None added yet.");
    await page.locator("#dr_weight").fill("0");
    await add.click();
    await expect(rows).toContainText("Claims Submitted");

    await overlay(page).getByRole("button", { name: "Save Draft" }).click();
    await expect(toast(page, "Draft saved")).toBeVisible();
    const kid = (await dv.rows("strategy_kpis")).find((k) => k.strategy_name === "Range Check KPI")?.strategy_kpisid;
    expect((await dv.rows("btm_kpiprocesspath")).filter((p) => p._btm_kpi_value === kid).map((p) => p.btm_sequence)).toEqual([1]);
    expect((await dv.rows("btm_kpidriverbinding")).filter((b) => b._btm_kpi_value === kid).map((b) => b.btm_driverweight)).toEqual([0]);
  });

  test("Dataverse's own out-of-range errors are shown in plain words (Bug 90614)", async ({ page, dv }) => {
    await open(page, "#/kpis");
    await setScope(page, "Finance", "Revenue Cycle");
    await page.getByRole("button", { name: "+ New KPI" }).click();
    await page.locator("#k_name").fill("Range Fallback KPI");
    await page.locator("#k_bname").fill("Range");
    await page.locator("#k_def").fill("Definition");
    await step(page, "Process & Paths");
    await pick(page, "#k_proc", "Claims Submission");
    await step(page, "Formula");
    await page.locator("#k_formula").fill("A / B");
    const save = overlay(page).getByRole("button", { name: "Save Draft" });
    await dv.failNext("create", "strategy_kpis", "A validation error occurred. The value -1 of 'btm_sequence' on record of type 'btm_kpiprocesspath' is outside the valid range. Minimum Value: 1, Maximum value: 999");
    await save.click();
    await expect(errorToast(page, "Save failed")).toContainText("must be between 1 and 999");
    await expect(errorToast(page, "Save failed")).not.toContainText("btm_");
    await page.locator(".toast").evaluateAll((els) => els.forEach((e) => e.remove()));
    await dv.failNext("create", "strategy_kpis", "A validation error occurred for btm_kpidriverbinding.btm_driverweight. The value -20 of type System.Decimal is outside the valid range(0 to 100).");
    await save.click();
    await expect(errorToast(page, "Save failed")).toContainText("must be between 0 and 100");
    await expect(errorToast(page, "Save failed")).not.toContainText("System.Decimal");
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

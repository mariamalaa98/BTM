import { test, expect, open, setScope, toast, errorToast, captureDownloads, nextDownload, ID } from "./fixtures";
import fs from "fs";

test.describe("Foundation — KPI Excel export / import", () => {
  test.beforeEach(async ({ page }) => {
    // KPI Setup was removed, so Excel Export / Import runs from the KPI Catalogue.
    await open(page, "#/setup/kpis");
    await setScope(page, "Finance", "Revenue Cycle");
  });

  test("export downloads a workbook; re-importing it changes nothing", async ({ page, dv }, testInfo) => {
    const before = await dv.rows("strategy_kpis");
    await captureDownloads(page);
    await page.getByRole("button", { name: "⤓ Export" }).click();
    await expect(toast(page, "Exported")).toContainText("4 KPI(s) + 1 driver link(s)");
    const dl = await nextDownload(page);
    expect(dl.name).toMatch(/^BTM_KPIs_\d{4}-\d{2}-\d{2}\.xlsx$/);
    const file = testInfo.outputPath("export.xlsx");
    fs.writeFileSync(file, dl.bytes);
    const bytes = dl.bytes;
    expect(bytes.subarray(0, 2).toString()).toBe("PK"); // zip container
    // The workbook is stored uncompressed, so column headers can be read from the raw bytes.
    expect(bytes.includes("KPI Type")).toBe(true);
    expect(bytes.includes("KPI Layer")).toBe(false); // KPI Layer was removed from KPI setup
    expect(bytes.includes("Threshold Severity")).toBe(false); // Thresholds are removed from BTM

    await page.locator("#kpiImportFile").setInputFiles(file);
    await expect(page.locator("#imp-status")).toContainText("Finished — processed 5 of 5 row(s)");
    await expect(toast(page, "Import complete")).toContainText("0 created · 5 updated");
    await expect(page.locator("#imp-errors")).toBeEmpty();

    const after = await dv.rows("strategy_kpis");
    const keys = ["strategy_name", "strategy_kpitype", "btm_kpilayer", "btm_polarity", "strategy_aggregatetype", "btm_status",
      "_strategy_department_value", "_strategy_function_value", "_strategy_process_value", "btm_thresholdseverity"];
    for (const b of before) {
      const a = after.find((r) => r.strategy_kpisid === b.strategy_kpisid);
      for (const k of keys) expect(a?.[k] ?? null, `${b.strategy_name} · ${k}`).toEqual(b[k] ?? null);
    }
    expect(await dv.rows("strategy_kpis")).toHaveLength(6);
    expect(await dv.find("btm_kpidriverbinding", ID.drvClaimsToCollection)).toMatchObject({ btm_driverweight: 60, btm_investigationorder: 1 });

    await page.getByRole("button", { name: "Close", exact: true }).click();
    await expect(page.locator(".overlay")).toHaveCount(0);
  });

  test("CSV import creates new KPIs, resolves lookups by name and reports bad rows", async ({ page, dv }, testInfo) => {
    const csv = [
      "KPI Name,KPI Type,KPI Layer,Department,Function,Process",
      "Days in A/R,Output,Driver,Finance,Revenue Cycle,Claims Submission",
      ",Output,Driver,Finance,Revenue Cycle,",
    ].join("\n");
    const file = testInfo.outputPath("kpis.csv");
    fs.writeFileSync(file, csv);
    await page.locator("#kpiImportFile").setInputFiles(file);
    await expect(toast(page, "Import complete")).toContainText("1 created · 0 updated");
    await expect(page.locator("#imp-errors")).toContainText("KPI row 3: no KPI Name — skipped");

    const created = (await dv.rows("strategy_kpis")).find((k) => k.strategy_name === "Days in A/R");
    expect(created).toMatchObject({
      strategy_kpitype: 620930001, btm_status: 1,
      _strategy_department_value: ID.deptFinance, _strategy_function_value: ID.funcRevenue, _strategy_process_value: ID.procClaims,
    });
    // An old sheet's KPI Layer column is ignored.
    expect(created?.btm_kpilayer ?? null).toBeNull();
    // KPI_Context_<code>_<function>, cut to the column's limit (30 in the test data).
    expect(String(created?.btm_kpicontextid)).toMatch(/^KPI_Context_KPI-/);
    expect(String(created?.btm_kpicontextid).length).toBeLessThanOrEqual(30);
  });

  test("import skips driver rows that are inverse (Bug 86188), already bound (Bug 86193) or use a Data record (Bug 86207)", async ({ page, dv }, testInfo) => {
    const bytes = await page.evaluate(() => {
      const write = (window as unknown as { xlsxWrite: (s: unknown[]) => Uint8Array }).xlsxWrite;
      const head = ["driver id", "KPI", "KPI id", "Driver KPI", "Driver KPI id", "Impact", "Weight %", "Relationship"];
      const row = (kpi: string, driver: string) => ["", kpi, "", driver, "", "Positive", 10, ""];
      return Array.from(write([
        { name: "KPIs", rows: [["id", "KPI Name"], ["", "Imported KPI"]] },
        { name: "Drivers", rows: [head,
          row("Claims Submitted", "Collection Rate"), // inverse of the existing binding
          row("Claims Submitted", "Denial Rate & Rework"), // valid
          row("Denial Rate & Rework", "Claims Submitted"), // inverse of the row above
          row("Collection Rate", "Claims Submitted"), // already bound before the import
          row("Claims Submitted", "Denial Rate & Rework"), // repeats row 3
          row("Collection Rate", "Unclassified KPI")] }, // a Data record
      ]));
    });
    const file = testInfo.outputPath("inverse.xlsx");
    fs.writeFileSync(file, Buffer.from(bytes));
    await page.locator("#kpiImportFile").setInputFiles(file);
    await expect(page.locator("#imp-errors")).toContainText("Driver row 2");
    await expect(page.locator("#imp-errors")).toContainText("Driver row 4");
    await expect(page.locator("#imp-errors")).toContainText('Driver row 7: "Unclassified KPI" is a Data record');
    for (const n of [5, 6]) await expect(page.locator("#imp-errors")).toContainText("Driver row " + n);
    await expect(page.locator("#imp-errors")).not.toContainText("Driver row 3");
    expect(await dv.rows("btm_kpidriverbinding")).toHaveLength(2);
  });

  test("import never gives a Data record a KPI Type (Bug 86400)", async ({ page, dv }, testInfo) => {
    const file = testInfo.outputPath("data.csv");
    fs.writeFileSync(file, [
      "id,KPI Name,Record Type,KPI Type",
      ",Bed Count,Data,Output", // new Data record
      ID.kpiBlank + ",,,Output", // saved as Data; the sheet does not say
      ID.kpiDenial + ",,,Output", // a KPI
    ].join("\n"));
    await page.locator("#kpiImportFile").setInputFiles(file);
    await expect(toast(page, "Import complete")).toContainText("1 created · 2 updated");
    const bed = (await dv.rows("strategy_kpis")).find((k) => k.strategy_name === "Bed Count");
    expect(bed?.cr18c_recordtype).toBe(2);
    for (const r of [bed, await dv.find("strategy_kpis", ID.kpiBlank)]) {
      expect(r?.strategy_kpitype ?? null).toBeNull();
    }
    expect(await dv.find("strategy_kpis", ID.kpiDenial)).toMatchObject({ strategy_kpitype: 620930001 });
  });

  test("a row that fails to save is counted and listed", async ({ page, dv }, testInfo) => {
    const file = testInfo.outputPath("kpis.csv");
    fs.writeFileSync(file, "KPI Name\nAlpha\nBeta\n");
    await dv.failNext("create", "strategy_kpis", "Quota exceeded");
    await page.locator("#kpiImportFile").setInputFiles(file);
    await expect(errorToast(page, "Import complete")).toContainText("1 created · 0 updated · 1 failed");
    await expect(page.locator("#imp-errors")).toContainText("KPI row 2: Quota exceeded");
  });

  test("an empty file is rejected", async ({ page }, testInfo) => {
    const file = testInfo.outputPath("empty.csv");
    fs.writeFileSync(file, "KPI Name\n");
    await page.locator("#kpiImportFile").setInputFiles(file);
    await expect(errorToast(page, "Empty file")).toBeVisible();
  });
});

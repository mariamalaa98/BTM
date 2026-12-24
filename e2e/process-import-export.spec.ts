import { test, expect, open, toast, captureDownloads, nextDownload, ID } from "./fixtures";
import fs from "fs";

test.describe("Foundation — Process Excel export / import", () => {
  test.beforeEach(async ({ page }) => {
    await open(page, "#/processes");
  });

  test("export downloads a workbook; re-importing it changes nothing", async ({ page, dv }, testInfo) => {
    const before = await dv.rows("strategy_process");
    await captureDownloads(page);
    await page.getByRole("button", { name: "⤓ Export" }).click();
    await expect(toast(page, "Exported")).toContainText("3 process(es)");
    const dl = await nextDownload(page);
    expect(dl.name).toMatch(/^BTM_Processes_\d{4}-\d{2}-\d{2}\.xlsx$/);
    expect(dl.bytes.subarray(0, 2).toString()).toBe("PK");
    for (const h of ["Process Name", "Process Class", "Parent Process", "Owner Role", "Policy Coverage Type"]) expect(dl.bytes.includes(h)).toBe(true);
    const file = testInfo.outputPath("processes.xlsx");
    fs.writeFileSync(file, dl.bytes);

    await page.locator("#procImportFile").setInputFiles(file);
    await expect(page.locator(".modal-head h3")).toHaveText("Importing processes");
    await expect(page.locator("#imp-status")).toContainText("Finished — processed 3 of 3 row(s)");
    await expect(toast(page, "Import complete")).toContainText("0 created · 3 updated");
    await expect(page.locator("#imp-errors")).toBeEmpty();

    const after = await dv.rows("strategy_process");
    expect(after).toHaveLength(before.length);
    const keys = ["strategy_name", "strategy_processtype", "strategy_sequence", "btm_status", "btm_description",
      "_strategy_department_value", "_strategy_function_value", "_strategy_mainprocess_value", "_btm_processrole_value"];
    for (const b of before) {
      const a = after.find((r) => r.strategy_processid === b.strategy_processid);
      for (const k of keys) expect(a?.[k] ?? null, `${b.strategy_name} · ${k}`).toEqual(b[k] ?? null);
    }
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await expect(page.locator(".overlay")).toHaveCount(0);
  });

  test("CSV import creates a main and its sub, and refuses rows the form would refuse", async ({ page, dv }, testInfo) => {
    const csv = [
      "Process Name,Process Class,Parent Process,Department,Function,Sequence,Sector,Owner Role,Description",
      // The Sub comes first in the file; its new Main is still created before it.
      "Match Remittance,Sub,Payment Posting,Finance,Revenue Cycle,1,RCM,Finance Manager,Match ERA lines",
      "Payment Posting,Main,,Finance,Revenue Cycle,2,RCM,Finance Manager,Post payments",
      "Duplicate Seq,Main,,Finance,Revenue Cycle,1,RCM,Finance Manager,Clashes with Claims Submission",
      "Wrong Function,Main,,Operations,Revenue Cycle,5,RCM,Finance Manager,x",
      "No Description,Main,,Finance,Accounting,1,RCM,Finance Manager,",
      "Orphan Sub,Sub,No Such Main,Finance,Revenue Cycle,1,RCM,Finance Manager,x",
    ].join("\n");
    const file = testInfo.outputPath("processes.csv");
    fs.writeFileSync(file, csv);
    await page.locator("#procImportFile").setInputFiles(file);
    await expect(toast(page, "Import complete")).toContainText("2 created · 0 updated");
    const errs = page.locator("#imp-errors");
    await expect(errs).toContainText("Row 4: Sequence 1 is already used by another main process in this function");
    await expect(errs).toContainText('Row 5: Function "Revenue Cycle" is not in department "Operations"');
    await expect(errs).toContainText("Row 6: Description required");
    await expect(errs).toContainText('Row 7: Parent Process "No Such Main" is not a main process');

    const rows = await dv.rows("strategy_process");
    const main = rows.find((r) => r.strategy_name === "Payment Posting");
    const sub = rows.find((r) => r.strategy_name === "Match Remittance");
    expect(main).toMatchObject({ strategy_processtype: 620930000, strategy_sequence: 2, btm_status: 1, btm_policycoveragetype: 1, btm_sector: 7,
      _strategy_function_value: ID.funcRevenue, _btm_processrole_value: ID.roleFinMgr });
    expect(sub).toMatchObject({ strategy_processtype: 620930001, _strategy_mainprocess_value: main?.strategy_processid });
    expect(rows.some((r) => ["Duplicate Seq", "Wrong Function", "No Description", "Orphan Sub"].includes(r.strategy_name as string))).toBe(false);

    await page.getByRole("button", { name: "Close", exact: true }).click();
    await expect(page.locator("#proc-body")).toContainText("Payment Posting");
  });

  test("a row with an id updates only the cells it fills", async ({ page, dv }, testInfo) => {
    const csv = [
      "id,Process Name,Status,Description",
      `${ID.procReview},Claim Pre-Review,Active,`,
      "not-an-id,Something,,",
    ].join("\n");
    const file = testInfo.outputPath("update.csv");
    fs.writeFileSync(file, csv);
    await page.locator("#procImportFile").setInputFiles(file);
    await expect(toast(page, "Import complete")).toContainText("0 created · 1 updated");
    await expect(page.locator("#imp-errors")).toContainText('Row 3: id "not-an-id" is not a process id');
    expect(await dv.find("strategy_process", ID.procReview)).toMatchObject({
      strategy_name: "Claim Pre-Review", btm_status: 2, btm_description: "Review a claim before submission",
      _strategy_mainprocess_value: ID.procClaims,
    });
  });
});

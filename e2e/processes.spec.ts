import { test, expect, open, goHash, setScope, pick, toast, errorToast, overlay, confirm, captureDownloads, nextDownload, ID } from "./fixtures";
import type { Page } from "@playwright/test";

async function openTab(page: Page, name: string): Promise<void> {
  await page.locator(".tabs button", { hasText: new RegExp("^" + name + "$") }).click();
  await expect(page.locator(".tabs button.active")).toHaveText(name);
}

test.describe("Foundation — Processes list", () => {
  test.beforeEach(async ({ page }) => {
    await open(page, "#/processes");
  });

  test("groups main processes by function and hides sub-processes until expanded", async ({ page }) => {
    const body = page.locator("#proc-body");
    await expect(body.locator("tr.func-group")).toHaveText([/Patient Services/, /Revenue Cycle/]);
    await expect(body).not.toContainText("Claim Review");
    await expect(body.locator(".table-foot")).toHaveText("2 main · 1 sub-process(es)");
    await body.locator("tr", { hasText: "Claims Submission" }).locator(".expander").click();
    await expect(body.locator("tr.sub-row")).toContainText("Claim Review");
  });

  test("search filters by name or code", async ({ page }) => {
    await page.locator("#procSearch").fill("PRC-010");
    await expect(page.locator("#proc-body tbody tr:not(.func-group)")).toHaveCount(1);
    await expect(page.locator("#proc-body")).toContainText("Patient Check-in");
    await page.locator("#procSearch").fill("zzz");
    await expect(page.locator("#proc-body")).toContainText("No match");
    await page.locator(".search-clear").click();
    await expect(page.locator("#proc-body tbody tr:not(.func-group)")).toHaveCount(2);
  });

  test("no Pending Change Requests tab or Change pending badge", async ({ page }) => {
    await expect(page.getByRole("button", { name: /Pending Change Requests/ })).toHaveCount(0);
    await expect(page.locator("#proc-body")).toContainText("Claims Submission");
    await expect(page.locator("#proc-body")).not.toContainText("Change pending");
  });

  test("Department filter narrows the list", async ({ page }) => {
    await setScope(page, "Operations");
    await expect(page.locator("#proc-body")).toContainText("Patient Check-in");
    await expect(page.locator("#proc-body")).not.toContainText("Claims Submission");
  });

  test("clicking a row opens the process", async ({ page }) => {
    await page.locator("#proc-body tr", { hasText: "Patient Check-in" }).click();
    await expect(page).toHaveURL(new RegExp(ID.procOps));
    await expect(page.locator(".record-head h1")).toHaveText("Patient Check-in");
  });
});

test.describe("Foundation — New / edit process", () => {
  test.beforeEach(async ({ page }) => {
    await open(page, "#/processes");
    await page.getByRole("button", { name: "+ New Process" }).click();
    await expect(overlay(page).locator("h2")).toHaveText("New Process");
  });

  test("validates required fields in order", async ({ page, dv }) => {
    const create = overlay(page).getByRole("button", { name: "Create Process" });
    await create.click();
    await expect(errorToast(page, "Name required")).toBeVisible();
    await page.locator("#f_name").fill("Refund Handling");
    await create.click();
    await expect(errorToast(page, "Sequence required")).toBeVisible();
    await page.locator("#f_seq").fill("1");
    await create.click();
    await expect(errorToast(page, "Description required")).toBeVisible();
    expect(await dv.rows("strategy_process")).toHaveLength(3);
  });

  test("with no department filter, the form defaults to a department with functions and lists only its functions", async ({ page }) => {
    await expect(page.locator("#f_dept option:checked")).toHaveText("Finance");
    await expect(page.locator("#f_func option")).toHaveText(["Accounting", "Revenue Cycle"]);
  });

  test("records without a name are not offered or picked by default (Bug 84649)", async ({ page }) => {
    await expect(page.locator("#f_role option:checked")).toHaveText("BI Analyst");
    for (const id of ["#f_dept", "#f_func", "#f_role"]) {
      await page.locator(id).locator("xpath=..").locator(".cmb-input").click();
      const labels = await page.locator(".cmb-opt:visible").allTextContents();
      expect(labels.length).toBeGreaterThan(1);
      expect(labels.filter((l) => !l.trim())).toEqual([]);
    }
  });

  test("a sub-process needs a parent", async ({ page }) => {
    await pick(page, "#f_class", "Sub");
    await page.locator("#f_name").fill("Sub step");
    await page.locator("#f_seq").fill("1");
    await overlay(page).getByRole("button", { name: "Create Process" }).click();
    await expect(errorToast(page, "Parent process required")).toBeVisible();
  });

  test("rejects a sequence already used in the same function", async ({ page }) => {
    await pick(page, "#f_func", "Revenue Cycle");
    await page.locator("#f_name").fill("Another main");
    await page.locator("#f_seq").fill("1");
    await page.locator("#f_desc").fill("desc");
    await overlay(page).getByRole("button", { name: "Create Process" }).click();
    await expect(errorToast(page, "Sequence already used")).toBeVisible();
  });

  test("rejects numbers and special characters in the name (Bug 84606)", async ({ page, dv }) => {
    const create = overlay(page).getByRole("button", { name: "Create Process" });
    await pick(page, "#f_func", "Revenue Cycle");
    await page.locator("#f_seq").fill("5");
    await pick(page, "#f_role", "Finance Manager");
    await page.locator("#f_desc").fill("desc");
    for (const bad of ["12345", "Refund 2", "Refund @#$", "Refund_Handling", "Refund-Handling"]) {
      await page.locator("#f_name").fill(bad);
      await create.click();
      await expect(errorToast(page, "Invalid Process Name").last()).toContainText("letters and spaces only");
    }
    expect(await dv.rows("strategy_process")).toHaveLength(3);
    await page.locator("#f_name").fill("معالجة المُطالبات");
    await create.click();
    await expect(toast(page, "Created")).toBeVisible();
    expect((await dv.rows("strategy_process")).some((r) => r.strategy_name === "معالجة المُطالبات")).toBe(true);
  });

  test("the button keeps its height while the action runs (Bug 84910)", async ({ page }) => {
    await page.locator("#f_name").fill("Refund Handling");
    await page.locator("#f_seq").fill("5");
    await page.locator("#f_desc").fill("desc");
    const create = overlay(page).getByRole("button", { name: "Create Process" });
    const before = await create.evaluate((el: HTMLElement) => el.offsetHeight);
    // The busy state can be over within milliseconds, so it is measured the moment the spinner appears.
    await create.evaluate((el: HTMLElement) => {
      new MutationObserver(() => {
        if (el.querySelector(".spin")) document.body.dataset.busyHeight = String(el.offsetHeight);
      }).observe(el, { childList: true });
    });
    await create.click();
    await expect(toast(page, "Created")).toBeVisible();
    await expect(page.locator("body")).toHaveAttribute("data-busy-height", String(before));
  });

  test("creates a process as Draft", async ({ page, dv }) => {
    await pick(page, "#f_func", "Revenue Cycle");
    await page.locator("#f_name").fill("Refund Handling");
    await page.locator("#f_seq").fill("5");
    await pick(page, "#f_role", "Finance Manager");
    await page.locator("#f_desc").fill("Handle patient refunds");
    await overlay(page).getByRole("button", { name: "Create Process" }).click();
    await expect(toast(page, "Created")).toContainText("Process added as Draft");
    await expect(page.locator(".overlay")).toHaveCount(0);
    await expect(page.locator("#proc-body")).toContainText("Refund Handling");
    const created = (await dv.rows("strategy_process")).find((r) => r.strategy_name === "Refund Handling");
    expect(created).toMatchObject({
      btm_status: 1, strategy_sequence: 5, strategy_processtype: 620930000,
      _strategy_department_value: ID.deptFinance, _strategy_function_value: ID.funcRevenue, _btm_processrole_value: ID.roleFinMgr,
    });
  });
});

test.describe("Foundation — Process detail", () => {
  test.beforeEach(async ({ page }) => {
    await open(page, "#/processes/" + ID.procClaims);
  });

  test("overview shows identity and description", async ({ page }) => {
    await expect(page.locator(".record-head h1")).toHaveText("Claims Submission");
    await expect(page.locator(".record-head .badge")).toHaveText("Active");
    const details = page.locator("dl.details");
    await expect(details).toContainText("PRC-001");
    await expect(details).toContainText("Main Process");
    await expect(details).toContainText("Finance Manager");
    await expect(page.locator(".tab-panel")).toContainText("Submit insurance claims");
  });

  test("every tab renders its records", async ({ page }) => {
    await openTab(page, "Stream View");
    await expect(page.locator(".stream-node")).toHaveCount(2);
    await openTab(page, "Activities");
    await expect(page.locator(".tab-panel tbody tr")).toHaveCount(2);
    await openTab(page, "Workflow");
    await expect(page.locator(".tab-panel")).toContainText("Claims Workflow");
    await openTab(page, "Related Entities");
    await expect(page.locator(".tab-panel")).toContainText("Invoice");
    await openTab(page, "KPIs");
    await expect(page.locator(".tab-panel tbody tr")).toHaveText([/Collection Rate/, /Claims Submitted/]);
    await openTab(page, "Change Requests");
    await expect(page.locator(".tab-panel")).toContainText("Automate claim checks");
    await openTab(page, "Version Log");
    await expect(page.locator(".tab-panel")).toContainText("No snapshots yet");
  });

  test("adds an activity after validation", async ({ page, dv }) => {
    await openTab(page, "Activities");
    await page.getByRole("button", { name: "+ Add Activity" }).click();
    const add = overlay(page).getByRole("button", { name: "Add Activity" });
    await add.click();
    await expect(errorToast(page, "Name required")).toBeVisible();
    await page.locator("#a_name").fill("Follow up denial");
    await add.click();
    await expect(errorToast(page, "Sequence Order required")).toBeVisible();
    await page.locator("#a_seq").fill("0");
    await add.click();
    await expect(errorToast(page, "Sequence Order required")).toBeVisible();
    await page.locator("#a_seq").fill("3");
    await add.click();
    await expect(errorToast(page, "Description required")).toBeVisible();
    await page.locator("#a_desc").fill("Call the insurer");
    await add.click();
    await expect(toast(page, "Added")).toContainText("Activity created");
    await expect(page.locator(".tab-panel tbody tr")).toHaveCount(3);
    const acts = await dv.rows("btm_processactivity");
    expect(acts.find((a) => a.btm_activityname === "Follow up denial")).toMatchObject({ btm_sequenceorder: 3, _btm_parentprocess_value: ID.procClaims });
  });

  test("raises, approves and rejects change requests", async ({ page, dv }) => {
    await openTab(page, "Change Requests");
    await page.getByRole("button", { name: "+ New Change Request" }).click();
    const createCr = overlay(page).getByRole("button", { name: "Create Change Request" });
    await createCr.click();
    await expect(errorToast(page, "Reason required")).toBeVisible();
    await page.locator("#pcr_need").fill("New insurer portal");
    await createCr.click();
    await expect(toast(page, "Created")).toContainText("Change request raised");
    await expect(page.locator(".tab-panel tbody tr")).toHaveCount(2);

    // Approve the seeded request
    await page.locator(".tab-panel tr", { hasText: "Automate claim checks" }).getByRole("button", { name: "Approve" }).click();
    await confirm(page, "Approve");
    await expect(toast(page, "Approved")).toBeVisible();
    expect((await dv.find("btm_processchangerequest", ID.pcr1))?.btm_status).toBe(2);

    // Reject the new one — a reason is mandatory
    await page.locator(".tab-panel tr", { hasText: "New insurer portal" }).getByRole("button", { name: "Reject" }).click();
    const reject = overlay(page).getByRole("button", { name: "Reject" });
    await reject.click();
    await expect(errorToast(page, "Reason required")).toBeVisible();
    await page.locator("#pcr_rej").fill("Portal not ready");
    await reject.click();
    await expect(toast(page, "Rejected")).toBeVisible();
    await expect(page.locator(".tab-panel")).toContainText("Decision: Portal not ready");
    const rejected = (await dv.rows("btm_processchangerequest")).find((r) => r.btm_need === "New insurer portal");
    expect(rejected).toMatchObject({ btm_status: 3, btm_decisioncomment: "Portal not ready" });
  });

  test("a failed approval shows an error", async ({ page, dv }) => {
    await openTab(page, "Change Requests");
    await dv.failNext("update", "btm_processchangerequest", "Access denied");
    await page.locator(".tab-panel tr", { hasText: "Automate claim checks" }).getByRole("button", { name: "Approve" }).click();
    await confirm(page, "Approve");
    await expect(errorToast(page, "Approve failed")).toContainText("Access denied");
  });

  test("redesign cycle writes As-Is, To-Be and Implemented snapshots", async ({ page, dv }) => {
    await page.getByRole("button", { name: "↻ Redesign" }).click();
    await confirm(page, "Start redesign");
    await expect(toast(page, "Redesign started")).toBeVisible();
    await expect(page.locator(".record-head .badge")).toHaveText("Under Redesign");
    await expect(page.locator(".banner")).toContainText("Redesign in progress");

    await page.locator(".banner").getByRole("button", { name: "Submit for approval" }).click();
    await confirm(page, "Submit");
    await expect(toast(page, "Submitted")).toBeVisible();

    await page.locator(".banner").getByRole("button", { name: "Approve & activate" }).click();
    await confirm(page, "Approve");
    await expect(toast(page, "Activated")).toBeVisible();
    await expect(page.locator(".record-head .badge")).toHaveText("Active");

    const snaps = await dv.rows("btm_processsnapshot");
    expect(snaps.map((s) => s.btm_snapshottype).sort()).toEqual([1, 2, 3]);
    expect(JSON.parse(String(snaps[0].btm_activitiesjson))).toHaveLength(2);

    await openTab(page, "Version Log");
    await expect(page.locator(".tab-panel tbody tr")).toHaveCount(3);
    await page.locator(".tab-panel tbody tr").first().getByRole("button", { name: "View JSON" }).click();
    await expect(overlay(page).locator("h2")).toContainText("Snapshot —");
    await expect(overlay(page).locator("pre").first()).toContainText("Prepare claim");
  });

  test("edits the process", async ({ page, dv }) => {
    await page.locator(".record-head").getByRole("button", { name: "Edit" }).click();
    await expect(page.locator("#f_name")).toHaveValue("Claims Submission");
    await page.locator("#f_name").fill("Claims Submission Revised");
    await overlay(page).getByRole("button", { name: /Save/ }).click();
    await expect(toast(page, "Saved")).toContainText("Process updated");
    expect((await dv.find("strategy_process", ID.procClaims))?.strategy_name).toBe("Claims Submission Revised");
  });

  test("an edited name must be letters and spaces, but an older name can be kept (Bug 84606)", async ({ page, dv }) => {
    await open(page, "#/processes/" + ID.procOps);
    await page.locator(".record-head").getByRole("button", { name: "Edit" }).click();
    await page.locator("#f_name").fill("Patient Check-in 2");
    await overlay(page).getByRole("button", { name: /Save/ }).click();
    await expect(errorToast(page, "Invalid Process Name")).toBeVisible();
    expect((await dv.find("strategy_process", ID.procOps))?.strategy_name).toBe("Patient Check-in");
    await page.locator("#f_name").fill("Patient Check-in");
    await page.locator("#f_desc").fill("Updated description");
    await overlay(page).getByRole("button", { name: /Save/ }).click();
    await expect(toast(page, "Saved")).toBeVisible();
    expect((await dv.find("strategy_process", ID.procOps))?.btm_description).toBe("Updated description");
  });

  test("a name box stops at the column's character limit and says so (Bug 84563)", async ({ page, dv }) => {
    await page.locator(".record-head").getByRole("button", { name: "Edit" }).click();
    const name = page.locator("#f_name");
    await expect(name).toHaveAttribute("maxlength", "100");
    await name.fill("x".repeat(150));
    await expect(name).toHaveValue("x".repeat(100));
    await expect(overlay(page).locator(".char-limit")).toHaveText("Maximum 100 characters reached.");
    await name.press("Backspace");
    await expect(overlay(page).locator(".char-limit")).toHaveCount(0);
    await overlay(page).getByRole("button", { name: /Save/ }).click();
    await expect(toast(page, "Saved")).toBeVisible();
    expect((await dv.find("strategy_process", ID.procClaims))?.strategy_name).toBe("x".repeat(99));
  });

  test("a value over the limit is stopped before saving, with a readable error (Bug 84563)", async ({ page, dv }) => {
    await page.locator(".record-head").getByRole("button", { name: "Edit" }).click();
    await expect(page.locator("#f_name")).toHaveAttribute("maxlength", "100");
    // Script-set values skip maxlength, the way a stale or unlimited form would.
    await page.locator("#f_name").evaluate((el: HTMLInputElement) => { el.removeAttribute("maxlength"); el.value = "y".repeat(150); });
    await overlay(page).getByRole("button", { name: /Save/ }).click();
    await expect(errorToast(page, "Save failed")).toContainText('"Process Name" is too long (150 characters). It can have at most 100 characters');
    await expect(errorToast(page, "Save failed")).not.toContainText("attribute of the");
    expect((await dv.find("strategy_process", ID.procClaims))?.strategy_name).toBe("Claims Submission");
  });

  test("Back returns to the list", async ({ page }) => {
    await page.getByRole("button", { name: "← Back to Processes" }).click();
    await expect(page).toHaveURL(/#\/processes$/);
    await expect(page.locator(".page-head h1")).toHaveText("Processes");
  });

  test("an unknown process id shows Not found", async ({ page }) => {
    await goHash(page, "#/processes/11111111-1111-4111-8111-111111111111");
    await expect(page.locator("#view")).toContainText("Not found");
  });
});

test.describe("Foundation — Process related entities & workflows", () => {
  test.beforeEach(async ({ page }) => {
    await open(page, "#/processes/" + ID.procClaims);
  });

  test("attaches, blocks duplicates of, and removes related entities", async ({ page, dv }) => {
    await openTab(page, "Related Entities");
    await page.getByRole("button", { name: "+ Add Related Entity" }).click();
    const add = overlay(page).getByRole("button", { name: "Add", exact: true });
    await add.click();
    await expect(errorToast(page, "Entity required")).toBeVisible();
    await pick(page, "#re_entity", "Invoice");
    await add.click();
    await expect(errorToast(page, "Already linked")).toBeVisible();
    await pick(page, "#re_entity", "Patient");
    await page.locator("#re_desc").fill("Claims belong to a patient");
    await add.click();
    await expect(toast(page, "Added")).toContainText("Entity attached");
    await expect(page.locator(".tab-panel tbody tr")).toHaveCount(2);

    await page.locator(".tab-panel tr", { hasText: "Invoice" }).getByRole("button", { name: "Remove" }).click();
    await confirm(page, "Remove");
    await expect(toast(page, "Removed")).toBeVisible();
    await expect(page.locator(".tab-panel tbody tr")).toHaveCount(1);
    const rels = await dv.rows("btm_processrelatedentity");
    expect(rels).toHaveLength(1);
    expect(rels[0]).toMatchObject({ _btm_entitytype_value: "00000000-0000-4000-8000-000000000061", btm_description: "Claims belong to a patient" });
  });

  test("creates a new workflow with a BPMN file, then downloads and unlinks it", async ({ page, dv }) => {
    await openTab(page, "Workflow");
    await page.getByRole("button", { name: "+ Add Workflow" }).click();
    const add = overlay(page).getByRole("button", { name: "Add", exact: true });
    await add.click();
    await expect(errorToast(page, "Workflow name required")).toBeVisible();
    await page.locator("#wl_name").fill("Denial Management");
    await page.locator("#wl_ver").fill("2.0");
    await page.locator("#wl_file").setInputFiles({ name: "denials.bpmn", mimeType: "application/xml", buffer: Buffer.from("<definitions/>") });
    await add.click();
    await expect(toast(page, "Added")).toContainText("Workflow attached");
    const row = page.locator(".tab-panel tr", { hasText: "Denial Management" });
    await expect(row).toContainText("2.0");

    const wf = (await dv.rows("btm_workflow")).find((w) => w.btm_workflowname === "Denial Management");
    expect(wf?.btm_bpmnfile_name).toBe("denials.bpmn");

    await row.getByRole("button", { name: "Edit" }).click();
    await captureDownloads(page);
    await page.getByRole("button", { name: "⤓ Download current" }).click();
    const file = await nextDownload(page);
    expect(file.name).toBe("denials.bpmn");
    expect(file.bytes.toString("utf8")).toBe("<definitions/>");
    await overlay(page).getByRole("button", { name: "Cancel" }).click();

    await page.locator(".tab-panel tr", { hasText: "Denial Management" }).getByRole("button", { name: "Unlink" }).click();
    await confirm(page, "Unlink");
    await expect(toast(page, "Unlinked")).toBeVisible();
    await expect(page.locator(".tab-panel")).not.toContainText("Denial Management");
    expect((await dv.rows("btm_workflow")).some((w) => w.btm_workflowname === "Denial Management")).toBe(true);
  });

  test("attaching an already-linked workflow is refused", async ({ page }) => {
    await openTab(page, "Workflow");
    await page.getByRole("button", { name: "+ Add Workflow" }).click();
    await pick(page, "#wl_existing", "Claims Workflow");
    await expect(page.locator("#wl_new")).toBeHidden();
    await overlay(page).getByRole("button", { name: "Add", exact: true }).click();
    await expect(errorToast(page, "Already linked")).toBeVisible();
  });

  test("download with no BPMN attached says so", async ({ page }) => {
    await openTab(page, "Workflow");
    await page.locator(".tab-panel tr", { hasText: "Claims Workflow" }).getByRole("button", { name: "Edit" }).click();
    await page.getByRole("button", { name: "⤓ Download current" }).click();
    await expect(toast(page, "No file")).toBeVisible();
  });

  test("edits a shared workflow", async ({ page, dv }) => {
    await openTab(page, "Workflow");
    await page.locator(".tab-panel tr", { hasText: "Claims Workflow" }).getByRole("button", { name: "Edit" }).click();
    await page.locator("#w_ver").fill("1.1");
    await overlay(page).getByRole("button", { name: "Save" }).click();
    await expect(toast(page, "Saved")).toContainText("Workflow updated");
    expect((await dv.rows("btm_workflow"))[0].btm_version).toBe("1.1");
  });
});

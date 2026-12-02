import { test, expect, open, setScope, pick, clearPick, toast, errorToast, overlay, confirm, ID } from "./fixtures";

test.describe("1 · Setup — Org Linkage", () => {
  test.beforeEach(async ({ page }) => {
    await open(page, "#/setup/orglinkage");
  });

  test("renders the three link sections and both achievement tables", async ({ page }) => {
    await expect(page.locator("#ol-output thead")).toContainText("Dept Output KPI");
    await expect(page.locator("#ol-output thead")).toContainText("Weight");
    await expect(page.locator("#ol-outcome")).toContainText("No links yet.");
    await expect(page.locator("#ol-org tbody tr")).toHaveCount(1);
    await expect(page.locator("#ol-org")).toContainText("Revenue Growth");
    await expect(page.locator("#ol-org")).toContainText("Financial Sustainability");
  });

  test("achievement shows only the latest period per Business Unit", async ({ page }) => {
    const out = page.locator("#ol-ach-output");
    await expect(out.locator("tbody tr")).toHaveCount(1);
    await expect(out.locator("tbody tr")).toContainText("November");
    await expect(out.locator("tbody tr")).toContainText("95");
    await expect(out.locator(".table-foot")).toContainText("1 of 2 record(s)");
    await expect(page.locator("#ol-ach-outcome tbody tr")).toContainText("Andalusia Egypt");
  });

  test("an out-of-scope link explains why it is hidden", async ({ page }) => {
    // Default scope is Finance · Accounting; the only Output link belongs to a Revenue Cycle KPI.
    await expect(page.locator("#ol-output")).toContainText("1 link(s) exist in total");
  });

  test("scoping to the KPI's function shows its link and the Business Unit filter narrows it", async ({ page }) => {
    await setScope(page, undefined, "Revenue Cycle");
    const rows = page.locator("#ol-output tbody tr");
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText("Claims Submitted");
    await expect(rows.first()).toContainText("Andalusia KSA");
    await expect(rows.first().locator("input[type=number]")).toHaveValue("50");

    await pick(page, "#ctxBu", "Andalusia Egypt");
    await expect(page.locator("#ol-output")).toContainText("No links match");
    await clearPick(page, "#ctxBu");
    await expect(page.locator("#ol-output tbody tr")).toHaveCount(1);
  });

  test("choosing a Business Unit fills its Region; changing Region drops a Business Unit from another region", async ({ page }) => {
    await pick(page, "#ctxBu", "Andalusia Egypt");
    await expect(page.locator("#ctxRegion option:checked")).toHaveText("Egypt");
    await expect(page.locator("#ctxBu option")).toHaveText(["All business units", "Andalusia Egypt"]);

    await pick(page, "#ctxRegion", "KSA");
    await expect(page.locator("#ctxBu option:checked")).toHaveText("All business units");
    await expect(page.locator("#ctxBu option")).toHaveText(["All business units", "Andalusia KSA"]);
  });

  test("editing a weight saves it", async ({ page, dv }) => {
    const w = page.locator("#ol-org tbody tr").first().locator("input[type=number]");
    await w.fill("80");
    await w.press("Tab");
    await expect(toast(page, "Saved")).toContainText("Link updated");
    expect((await dv.find("pm_orgoutputoutcome", ID.oo1))?.pm_weight).toBe(80);
  });

  test("creates an Org Output → Org Outcome link", async ({ page, dv }) => {
    await page.locator(".section-toolbar", { hasText: "Org Output → Org Outcome" }).getByRole("button", { name: "+ Link" }).click();
    const create = overlay(page).getByRole("button", { name: "Create Link" });
    await create.click();
    await expect(errorToast(page, "Org Output and Org Outcome required")).toBeVisible();

    await pick(page, "#ol_a", "Revenue Growth");
    await pick(page, "#ol_b", "Financial Sustainability");
    await page.locator("#ol_num0").fill("40");
    await create.click();
    await expect(toast(page, "Linked")).toContainText("Org Output → Org Outcome link created");
    await expect(page.locator("#ol-org tbody tr")).toHaveCount(2);
    const rows = await dv.rows("pm_orgoutputoutcome");
    expect(rows).toHaveLength(2);
    expect(rows.some((r) => r.pm_weight === 40 && r._pm_orgoutput_value === ID.outRevenue)).toBe(true);
  });

  test("creates an Output KPI → Org Output link for a Business Unit", async ({ page, dv }) => {
    await setScope(page, undefined, "Revenue Cycle");
    await page.locator(".section-toolbar", { hasText: "Output KPI → Org Output" }).getByRole("button", { name: "+ Link" }).click();
    await pick(page, "#ol_a", "Claims Submitted");
    await pick(page, "#ol_b", "Revenue Growth");
    const create = overlay(page).getByRole("button", { name: "Create Link" });
    await create.click();
    await expect(errorToast(page, "Business Unit required")).toBeVisible();
    await pick(page, "#ol_bu", "Andalusia Egypt");
    await create.click();
    await expect(toast(page, "Linked")).toBeVisible();
    await expect(page.locator("#ol-output tbody tr")).toHaveCount(2);
    const rows = await dv.rows("pm_outputcontribution");
    expect(rows.find((r) => r._pm_businessunit_value === ID.buEgypt)).toMatchObject({ _pm_sourcekpi_value: ID.kpiClaims, _pm_targetoutput_value: ID.outRevenue });
  });

  test("Outcome link needs an Outcome KPI in scope", async ({ page }) => {
    // Finance · Accounting has no KPIs at all.
    await page.locator(".section-toolbar", { hasText: "Outcome KPI → Org Outcome" }).getByRole("button", { name: "+ Link" }).click();
    await expect(errorToast(page, "No Outcome KPI")).toBeVisible();
  });

  test("a removed link stays gone after changing filters", async ({ page, dv }) => {
    await page.locator("#ol-org .lnk-del").click();
    await confirm(page, "Remove");
    await expect(toast(page, "Removed")).toBeVisible();
    await expect(page.locator("#ol-org")).toContainText("No links yet.");
    expect(await dv.rows("pm_orgoutputoutcome")).toHaveLength(0);

    await setScope(page, undefined, "Revenue Cycle");
    await setScope(page, undefined, "Accounting");
    await expect(page.locator("#ol-org")).toContainText("No links yet.");
  });

  test("a failed delete keeps the link and says so", async ({ page, dv }) => {
    await dv.failNext("delete", "pm_orgoutputoutcome", "Record is locked");
    await page.locator("#ol-org .lnk-del").click();
    await confirm(page, "Remove");
    await expect(errorToast(page, "Delete failed")).toContainText("Record is locked");
    await expect(page.locator("#ol-org tbody tr")).toHaveCount(1);
  });
});

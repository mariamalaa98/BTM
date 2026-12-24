import { test, expect, open, setScope, pick, clearPick, toast, errorToast, overlay, ID } from "./fixtures";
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
    await setScope(page, undefined, "Accounting");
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

  test("searching by KPI name narrows the list, shows matching children and can be cleared", async ({ page }) => {
    await setScope(page, undefined, "Revenue Cycle");
    const body = page.locator("#setup-kpi-body");
    await expect(body.locator("tbody tr")).toHaveCount(4);
    // A collapsed parent must not hide a matching child.
    await body.locator("tr.kc-root", { hasText: "Collection Rate" }).locator(".kpitree-expander").click();
    const search = page.locator("#kcSearch");
    await search.fill("claims");
    await expect(body.locator("tbody tr")).toHaveCount(1);
    await expect(body.locator("tbody tr")).toContainText("Claims Submitted");
    await expect(search).toBeFocused();
    await search.fill("zzz-no-such-kpi");
    await expect(body).toContainText("No KPI name matches");
    await page.locator(".search-clear").click();
    await expect(search).toHaveValue("");
    await expect(body.locator("tbody tr")).toHaveCount(3); // back to the tree, Collection Rate still collapsed
  });

  test.describe("drag & drop in the list (same rules as the Hierarchy)", () => {
    const row = (page: Page, id: string) => page.locator(`#setup-kpi-body tr[data-kpi-id="${id}"]`);
    async function drag(page: Page, srcId: string, dstId: string, where: "child" | "above") {
      const dst = row(page, dstId);
      const bb = await dst.boundingBox();
      await row(page, srcId).dragTo(dst, { targetPosition: { x: 60, y: where === "above" ? 2 : (bb?.height ?? 40) - 6 } });
    }
    test.beforeEach(async ({ page }) => {
      await setScope(page, undefined, "Revenue Cycle");
    });

    test("dragging a child above its parent swaps them, and Save writes the binding", async ({ page, dv }) => {
      await expect(page.locator(".hier-draft")).toHaveCount(0);
      await drag(page, ID.kpiClaims, ID.kpiCollection, "above");
      await expect(row(page, ID.kpiClaims)).toHaveClass(/kc-root/);
      await expect(row(page, ID.kpiCollection)).toHaveClass(/kc-child/);
      await expect(page.locator(".hier-draft")).toContainText("1 change");
      // Nothing is written until Save.
      expect(await dv.find("btm_kpidriverbinding", ID.drvClaimsToCollection)).toMatchObject({ _btm_kpi_value: ID.kpiCollection });
      await page.getByRole("button", { name: "Save changes" }).click();
      await expect(toast(page, "Saved")).toBeVisible();
      expect(await dv.find("btm_kpidriverbinding", ID.drvClaimsToCollection)).toMatchObject({
        _btm_kpi_value: ID.kpiClaims, _btm_driverkpi_value: ID.kpiCollection, btm_driverweight: 60 });
      await expect(row(page, ID.kpiCollection)).toHaveClass(/kc-child/);
      await expect(page.locator(".hier-draft")).toHaveCount(0);
    });

    test("drop onto a row makes a child; the top strip makes it top level; Undo and Discard restore", async ({ page, dv }) => {
      const before = (await dv.rows("btm_kpidriverbinding")).length;
      await drag(page, ID.kpiDenial, ID.kpiClaims, "child");
      // Collection › Claims › Denial
      const next = row(page, ID.kpiClaims).locator("xpath=following-sibling::tr[1]");
      await expect(next).toHaveAttribute("data-kpi-id", ID.kpiDenial);
      await expect(row(page, ID.kpiClaims).locator(".kpitree-child-count")).toHaveText("1");
      // Claims moves to the top with its child.
      await row(page, ID.kpiClaims).dragTo(page.locator("#setup-kpi-body .hier-root-zone"));
      await expect(row(page, ID.kpiClaims)).toHaveClass(/kc-root/);
      await expect(row(page, ID.kpiCollection).locator(".kpitree-child-count")).toHaveCount(0);
      await expect(row(page, ID.kpiClaims).locator("xpath=following-sibling::tr[1]")).toHaveAttribute("data-kpi-id", ID.kpiDenial);
      await expect(page.locator(".hier-draft")).toContainText("2 changes");
      await page.getByRole("button", { name: "↶ Undo" }).click();
      await expect(page.locator(".hier-draft")).toContainText("1 change");
      await page.getByRole("button", { name: "Discard" }).click();
      await expect(page.locator(".hier-draft")).toHaveCount(0);
      await expect(row(page, ID.kpiClaims)).toHaveClass(/kc-child/);
      expect(await dv.rows("btm_kpidriverbinding")).toHaveLength(before);
    });

    test("a KPI cannot be dropped under its own child", async ({ page }) => {
      await drag(page, ID.kpiCollection, ID.kpiClaims, "child");
      await expect(errorToast(page, "Not moved")).toContainText("cannot sit below its own child");
      await expect(page.locator(".hier-draft")).toHaveCount(0);
    });

    test("the row being edited is not draggable", async ({ page }) => {
      await expect(row(page, ID.kpiDenial)).toHaveAttribute("draggable", "true");
      await unlock(page, "Denial Rate");
      await expect(row(page, ID.kpiDenial)).not.toHaveAttribute("draggable", "true");
    });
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
    // KPI Layer was removed from KPI setup.
    await expect(body.locator("thead")).not.toContainText("Layer");
    await expect(locked.locator("td").nth(4)).not.toHaveText("Effect");
    await expect(body.locator("select, input")).toHaveCount(0);
    const row = await unlock(page, "Collection Rate");
    await expect(row.locator("select").nth(0)).toHaveValue("1"); // Record Type: KPI
    await expect(row.locator("select").nth(1)).toHaveValue("620930000"); // Type: Outcome
    await expect(row.locator("select").nth(2)).toHaveValue("989230000"); // Aggregation: Percentage
    await expect(row.locator("select")).toHaveCount(5); // Record Type, Type, Aggregation, Function, Process
  });

  test("empty Type / Aggregation / Process show '— not set —' instead of a fake value", async ({ page }) => {
    await setScope(page, undefined, "Revenue Cycle");
    const row = await unlock(page, "Unclassified KPI");
    // Seeded as Data; as a KPI it has every field, still empty.
    await pick(page, row.locator("select").nth(0), "KPI");
    await row.getByRole("button", { name: "Done" }).click();
    const locked = page.locator("#setup-kpi-body tr", { hasText: "Unclassified KPI" });
    for (const i of [2, 3, 5]) await expect(locked.locator("td").nth(i)).toHaveText("— not set —");
    await unlock(page, "Unclassified KPI");
    for (const i of [1, 2, 4]) {
      await expect(row.locator("select").nth(i)).toHaveValue("");
      await expect(row.locator("select").nth(i).locator("option:checked")).toHaveText("— not set —");
    }
  });

  test("changing a cell saves immediately", async ({ page, dv }) => {
    await setScope(page, undefined, "Revenue Cycle");
    const row = await unlock(page, "Denial Rate");
    await pick(page, row.locator("select").nth(1), "Output");
    await expect(toast(page, "Saved")).toBeVisible();
    expect((await dv.find("strategy_kpis", ID.kpiDenial))?.strategy_kpitype).toBe(620930001);
    // The row stays unlocked after a save; Done locks it again and shows the new value.
    await expect(row.locator("select").nth(1)).toHaveValue("620930001");
    await row.getByRole("button", { name: "Done" }).click();
    const locked = page.locator("#setup-kpi-body tr", { hasText: "Denial Rate" });
    await expect(locked.locator("td").nth(2)).toHaveText("Output");
    await expect(page.locator("#setup-kpi-body select")).toHaveCount(0);
  });

  test("Record Type: KPI / Data tag, filter tabs and inline change", async ({ page, dv }) => {
    await setScope(page, undefined, "Revenue Cycle");
    const body = page.locator("#setup-kpi-body");
    await expect(body.locator("tr", { hasText: "Unclassified KPI" }).locator(".rec-pill")).toHaveText("Data");
    // A KPI saved before the column existed counts as a KPI.
    await expect(body.locator("tr", { hasText: "Denial Rate" }).locator(".rec-pill")).toHaveText("KPI");
    const tabs = body.locator(".rec-filter button");
    await expect(tabs).toHaveText(["All (4)", "KPIs (3)", "Data (1)"]);
    await tabs.filter({ hasText: "Data" }).click();
    await expect(body.locator("tbody tr")).toHaveCount(1);
    await expect(body.locator("tbody tr")).toContainText("Unclassified KPI");
    await tabs.filter({ hasText: "KPIs" }).click();
    await expect(body.locator("tbody tr")).toHaveCount(3);
    await expect(body).not.toContainText("Unclassified KPI");
    await tabs.filter({ hasText: "All" }).click();
    const row = await unlock(page, "Denial Rate");
    await pick(page, row.locator("select").nth(0), "Data");
    await expect(toast(page, "Saved")).toBeVisible();
    expect((await dv.find("strategy_kpis", ID.kpiDenial))?.cr18c_recordtype).toBe(2);
    await expect(tabs).toHaveText(["All (4)", "KPIs (2)", "Data (2)"]);
  });

  test("KPI Type is locked for a Data record (Bug 86400)", async ({ page, dv }) => {
    await setScope(page, undefined, "Revenue Cycle");
    const row = await unlock(page, "Denial Rate");
    await expect(row.locator("select")).toHaveCount(5);
    await pick(page, row.locator("select").nth(0), "Data");
    await expect(toast(page, "Saved")).toBeVisible();
    // Record Type, Aggregation, Function and Process stay editable.
    await expect(row.locator("select")).toHaveCount(4);
    await expect(row.locator("td").nth(2).locator("select, input")).toHaveCount(0);
    await expect(row.locator("td").nth(2)).toHaveText("—");
    // The old values are not kept behind the lock.
    expect(await dv.find("strategy_kpis", ID.kpiDenial)).toMatchObject({ cr18c_recordtype: 2, strategy_kpitype: null });

    await pick(page, row.locator("select").nth(0), "KPI");
    await expect(row.locator("select")).toHaveCount(5);
    await expect(row.locator("select").nth(1).locator("option:checked")).toHaveText("— not set —");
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

  test("each Region gives its own Business Unit list: Group is not a copy of All regions (Bug 84516)", async ({ page }) => {
    const bu = page.locator("#ctxBu option");
    // The two "Andalusia Hospitals" keep the server order, so compare the sorted texts.
    const all = ["All business units", "Andalusia Egypt", "Andalusia Group HQ", "Andalusia Hospitals (Egypt)", "Andalusia Hospitals (KSA)", "Andalusia KSA"];
    const sortedOptions = async () => (await bu.allInnerTexts()).sort();
    await pick(page, "#ctxRegion", "KSA");
    await expect(bu).toHaveText(["All business units", "Andalusia Hospitals", "Andalusia KSA"]);
    await clearPick(page, "#ctxRegion"); // All regions
    await expect(bu).toHaveCount(all.length);
    expect(await sortedOptions()).toEqual(all);
    await pick(page, "#ctxRegion", "Group");
    await expect(bu).toHaveText(["All business units", "Andalusia Group HQ"]);
    await clearPick(page, "#ctxRegion");
    // Picking it fills Region with Egypt, so the label then drops its "(Egypt)" suffix.
    await pick(page, "#ctxBu", "Andalusia Hospitals (Egypt)", { verify: false });
    await expect(page.locator("#ctxBu")).toHaveValue(ID.buHospEgypt);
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

    test("refuses a name that is already used for the same type (Bug 85968)", async ({ page, dv }) => {
      await page.getByRole("button", { name: "Org KPI" }).click();
      const create = overlay(page).getByRole("button", { name: "Create" });
      for (const same of ["Revenue Growth", "  revenue   GROWTH "]) {
        await page.locator("#ok_name").fill(same);
        await create.click();
        await expect(errorToast(page, "Name already used").last()).toContainText('An Org Output named "Revenue Growth" already exists');
        await expect(create).toBeEnabled();
      }
      await pick(page, "#ok_type", "Org Outcome");
      await page.locator("#ok_name").fill("financial sustainability");
      await create.click();
      await expect(errorToast(page, "Name already used").last()).toContainText('An Org Outcome named "Financial Sustainability" already exists');
      await expect(overlay(page)).toBeVisible();
      expect(await dv.rows("pm_orgoutput")).toHaveLength(1);
      expect(await dv.rows("pm_orgoutcome")).toHaveLength(1);
    });

    test("creates nothing when existing names cannot be checked (Bug 85968)", async ({ page, dv }) => {
      await page.getByRole("button", { name: "Org KPI" }).click();
      await page.locator("#ok_name").fill("Market Share");
      await dv.failNext("list", "pm_orgoutput", "Network error");
      await overlay(page).getByRole("button", { name: "Create" }).click();
      await expect(errorToast(page, "Create failed")).toContainText("Network error");
      expect(await dv.rows("pm_orgoutput")).toHaveLength(1);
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

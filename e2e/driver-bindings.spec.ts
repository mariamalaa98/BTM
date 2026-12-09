import { test, expect, open, setScope, pick, toast, errorToast, overlay, confirm, ID } from "./fixtures";

test.describe("1 · Setup — Driver Bindings", () => {
  test.beforeEach(async ({ page }) => {
    await open(page, "#/setup/bindings");
  });

  test("Add Binding needs at least two KPIs in scope", async ({ page }) => {
    // Default scope is Finance · Accounting, which has no KPIs.
    await expect(page.locator("#setup-bind-body")).toContainText("No bindings yet");
    await page.getByRole("button", { name: "+ Add Binding" }).click();
    await expect(errorToast(page, "Need 2+ KPIs")).toBeVisible();
    await expect(page.locator(".modal-overlay")).toHaveCount(0);
  });

  test("shows the existing binding with its values", async ({ page }) => {
    await setScope(page, undefined, "Revenue Cycle");
    const rows = page.locator("#setup-bind-body tbody tr");
    await expect(rows).toHaveCount(1);
    const sel = rows.first().locator("select");
    await expect(sel.nth(0)).toHaveValue(ID.kpiCollection);
    await expect(sel.nth(1)).toHaveValue(ID.kpiClaims);
    await expect(sel.nth(2)).toHaveValue("1");
    await expect(rows.first().locator("input[type=number]").nth(0)).toHaveValue("60");
    // Investigation Order is hidden: no Order column, only the Weight input.
    await expect(page.locator("#setup-bind-body thead th")).toHaveText(["KPI", "", "Driver / Affects", "Impact", "Weight %", ""]);
    await expect(rows.first().locator("input[type=number]")).toHaveCount(1);
  });

  test.describe("create", () => {
    test.beforeEach(async ({ page }) => {
      await setScope(page, undefined, "Revenue Cycle");
      await page.getByRole("button", { name: "+ Add Binding" }).click();
      await expect(overlay(page).locator("h2")).toHaveText("New Driver Binding");
    });

    test("validates the form", async ({ page, dv }) => {
      const create = overlay(page).getByRole("button", { name: "Create Binding" });
      await create.click();
      await expect(errorToast(page, "KPI and Driver required")).toBeVisible();

      await pick(page, "#sb_kpi", "Collection Rate");
      await pick(page, "#sb_driver", "Collection Rate");
      await create.click();
      await expect(errorToast(page, "Pick two different KPIs")).toBeVisible();

      await pick(page, "#sb_driver", "Denial Rate");
      await create.click();
      await expect(errorToast(page, "Weight required")).toBeVisible();

      await expect(overlay(page).locator("#sb_order")).toHaveCount(0);
      expect(await dv.rows("btm_kpidriverbinding")).toHaveLength(1);
    });

    test("creates a binding and lists it", async ({ page, dv }) => {
      await pick(page, "#sb_kpi", "Collection Rate");
      await pick(page, "#sb_driver", "Denial Rate");
      await pick(page, "#sb_dir", "Negative");
      await page.locator("#sb_weight").fill("25");
      await overlay(page).getByRole("button", { name: "Create Binding" }).click();
      await expect(toast(page, "Added")).toBeVisible();
      await expect(page.locator(".modal-overlay")).toHaveCount(0);
      await expect(page.locator("#setup-bind-body tbody tr")).toHaveCount(2);
      const created = (await dv.rows("btm_kpidriverbinding")).find((r) => r._btm_driverkpi_value === ID.kpiDenial);
      expect(created).toMatchObject({ _btm_kpi_value: ID.kpiCollection, btm_impactdirection: 2, btm_driverweight: 25 });
    });

    test("double-clicking Create makes only one binding", async ({ page, dv }) => {
      await pick(page, "#sb_kpi", "Collection Rate");
      await pick(page, "#sb_driver", "Denial Rate");
      await page.locator("#sb_weight").fill("10");
      await overlay(page).getByRole("button", { name: "Create Binding" }).dblclick();
      await expect(toast(page, "Added")).toBeVisible();
      expect(await dv.rows("btm_kpidriverbinding")).toHaveLength(2);
    });

    test("a failed save keeps the dialog open", async ({ page, dv }) => {
      await dv.failNext("create", "btm_kpidriverbinding", "Network error");
      await pick(page, "#sb_kpi", "Collection Rate");
      await pick(page, "#sb_driver", "Denial Rate");
      await page.locator("#sb_weight").fill("10");
      await overlay(page).getByRole("button", { name: "Create Binding" }).click();
      await expect(errorToast(page, "Save failed")).toContainText("Network error");
      await expect(overlay(page)).toBeVisible();
    });
  });

  test("editing weight saves it", async ({ page, dv }) => {
    await setScope(page, undefined, "Revenue Cycle");
    const weight = page.locator("#setup-bind-body tbody tr").first().locator("input[type=number]").nth(0);
    await weight.fill("75");
    await weight.press("Tab");
    await expect(toast(page, "Saved")).toContainText("Binding updated");
    expect((await dv.find("btm_kpidriverbinding", ID.drvClaimsToCollection))?.btm_driverweight).toBe(75);
  });

  test("remove asks first, Cancel keeps the binding", async ({ page, dv }) => {
    await setScope(page, undefined, "Revenue Cycle");
    await page.locator("#setup-bind-body .lnk-del").first().click();
    await overlay(page).getByRole("button", { name: "Cancel" }).click();
    await expect(page.locator("#setup-bind-body tbody tr")).toHaveCount(1);
    expect(await dv.rows("btm_kpidriverbinding")).toHaveLength(1);
  });

  test("a removed binding stays gone after switching function and back", async ({ page, dv }) => {
    await setScope(page, undefined, "Revenue Cycle");
    await page.locator("#setup-bind-body .lnk-del").first().click();
    await confirm(page, "Remove");
    await expect(toast(page, "Removed")).toBeVisible();
    await expect(page.locator("#setup-bind-body")).toContainText("No bindings yet");
    expect(await dv.rows("btm_kpidriverbinding")).toHaveLength(0);

    await setScope(page, undefined, "Accounting");
    await setScope(page, undefined, "Revenue Cycle");
    await expect(page.locator("#setup-bind-body")).toContainText("No bindings yet");
  });
});

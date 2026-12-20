import { test, expect, open, setScope, pick, clearPick, offered, toast, errorToast, overlay, confirm, ID } from "./fixtures";

test.describe("1 · Setup — Driver Bindings", () => {
  test.beforeEach(async ({ page }) => {
    await open(page, "#/setup/bindings");
  });

  test("Add Binding needs at least two KPIs in scope", async ({ page }) => {
    // Finance · Accounting has no KPIs.
    await setScope(page, undefined, "Accounting");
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


      await expect(overlay(page).locator("#sb_order")).toHaveCount(0);
      expect(await dv.rows("btm_kpidriverbinding")).toHaveLength(1);
    });

    test("a KPI picked on one side is not offered on the other (Bug 85515)", async ({ page }) => {
      const has = async (id: string, name: string) => (await offered(page, id)).some((l) => l.startsWith(name));
      await pick(page, "#sb_kpi", "Collection Rate");
      expect(await has("#sb_driver", "Collection Rate")).toBe(false);
      expect(await has("#sb_driver", "Denial Rate")).toBe(true);
      // Typing its name does not bring it back.
      const driver = page.locator("#sb_driver").locator("xpath=..").locator(".cmb-input");
      await driver.fill("Collection Rate");
      await driver.press("Enter");
      await expect(page.locator("#sb_driver")).not.toHaveValue(ID.kpiCollection);

      await pick(page, "#sb_driver", "Denial Rate");
      expect(await has("#sb_kpi", "Denial Rate")).toBe(false);
      // Changing or clearing the first pick offers it again.
      await clearPick(page, "#sb_kpi");
      expect(await has("#sb_driver", "Collection Rate")).toBe(true);
    });

    test("refuses the inverse of a binding, directly or through a chain (Bug 86188)", async ({ page, dv }) => {
      const create = overlay(page).getByRole("button", { name: "Create Binding" });
      const fill = async (kpi: string, driver: string) => {
        await pick(page, "#sb_kpi", kpi);
        await pick(page, "#sb_driver", driver);
        await page.locator("#sb_weight").fill("10");
        await create.click();
      };
      // Claims Submitted is already a driver of Collection Rate.
      await fill("Claims Submitted", "Collection Rate");
      await expect(errorToast(page, "Inverse binding not allowed")).toContainText('"Claims Submitted" is already a driver of "Collection Rate"');
      await expect(overlay(page)).toBeVisible();
      expect(await dv.rows("btm_kpidriverbinding")).toHaveLength(1);

      // Collection Rate > Claims Submitted > Denial Rate is a valid chain; closing it is not.
      await pick(page, "#sb_driver", "Denial Rate");
      await create.click();
      await expect(toast(page, "Added")).toBeVisible();
      await page.getByRole("button", { name: "+ Add Binding" }).click();
      await fill("Denial Rate", "Collection Rate");
      await expect(errorToast(page, "Inverse binding not allowed").last()).toContainText('is already below "Collection Rate" in the KPI hierarchy');
      expect(await dv.rows("btm_kpidriverbinding")).toHaveLength(2);
    });

    test("refuses a binding that already exists, even with other values (Bug 86193)", async ({ page, dv }) => {
      await pick(page, "#sb_kpi", "Collection Rate");
      await pick(page, "#sb_driver", "Claims Submitted");
      await pick(page, "#sb_dir", "Negative");
      await page.locator("#sb_weight").fill("15");
      await overlay(page).getByRole("button", { name: "Create Binding" }).click();
      await expect(errorToast(page, "Binding already exists")).toContainText('"Claims Submitted" is already a driver of "Collection Rate"');
      await expect(overlay(page)).toBeVisible();
      expect(await dv.rows("btm_kpidriverbinding")).toHaveLength(1);
    });

    test("Data records are not offered; any KPI layers can be bound (Bug 86207)", async ({ page, dv }) => {
      for (const id of ["#sb_kpi", "#sb_driver"]) {
        const labels = await offered(page, id);
        expect(labels.some((l) => l.startsWith("Denial Rate"))).toBe(true);
        expect(labels.some((l) => l.startsWith("Unclassified KPI"))).toBe(false);
      }
      // Denial Rate is a Cause and Claims Submitted a Driver: the layer is only for information.
      await pick(page, "#sb_kpi", "Denial Rate");
      await pick(page, "#sb_driver", "Claims Submitted");
      await page.locator("#sb_weight").fill("10");
      await overlay(page).getByRole("button", { name: "Create Binding" }).click();
      await expect(toast(page, "Added")).toBeVisible();
      expect(await dv.rows("btm_kpidriverbinding")).toHaveLength(2);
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

    test("a binding can be created without a weight, and the weight stays empty", async ({ page, dv }) => {
      await expect(overlay(page)).toContainText("Weight % (optional)");
      await pick(page, "#sb_kpi", "Collection Rate");
      await pick(page, "#sb_driver", "Denial Rate");
      await overlay(page).getByRole("button", { name: "Create Binding" }).click();
      await expect(toast(page, "Added")).toBeVisible();
      const created = (await dv.rows("btm_kpidriverbinding")).find((r) => r._btm_driverkpi_value === ID.kpiDenial);
      expect(created).toBeTruthy();
      expect(created?.btm_driverweight ?? null).toBeNull();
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

  test("a listed binding does not offer the other side's KPI (Bug 85515)", async ({ page }) => {
    await setScope(page, undefined, "Revenue Cycle");
    const sel = page.locator("#setup-bind-body tbody tr").first().locator("select");
    const kpiSide = await offered(page, sel.nth(0)), driverSide = await offered(page, sel.nth(1));
    expect(kpiSide.some((l) => l.startsWith("Collection Rate"))).toBe(true);
    expect(kpiSide.some((l) => l.startsWith("Claims Submitted"))).toBe(false);
    expect(driverSide.some((l) => l.startsWith("Claims Submitted"))).toBe(true);
    expect(driverSide.some((l) => l.startsWith("Collection Rate"))).toBe(false);
  });

  test("changing a row into the inverse of another is refused and put back (Bug 86188)", async ({ page, dv }) => {
    await setScope(page, undefined, "Revenue Cycle");
    await page.getByRole("button", { name: "+ Add Binding" }).click();
    await pick(page, "#sb_kpi", "Claims Submitted");
    await pick(page, "#sb_driver", "Denial Rate");
    await page.locator("#sb_weight").fill("10");
    await overlay(page).getByRole("button", { name: "Create Binding" }).click();
    const rows = page.locator("#setup-bind-body tbody tr");
    await expect(rows).toHaveCount(2);
    // The new row (Claims Submitted > Denial Rate) would become Claims Submitted > Collection Rate.
    const driver = page.locator("#setup-bind-body tbody tr select").filter({ has: page.locator("option:checked", { hasText: "Denial Rate" }) });
    await pick(page, driver, "Collection Rate", { verify: false });
    await expect(errorToast(page, "Inverse binding not allowed")).toBeVisible();
    await expect(driver).toHaveCount(1);
    expect((await dv.rows("btm_kpidriverbinding")).filter((b) => b._btm_driverkpi_value === ID.kpiCollection)).toHaveLength(0);
  });

  test("changing a row into a copy of another is refused and put back (Bug 86193)", async ({ page, dv }) => {
    await setScope(page, undefined, "Revenue Cycle");
    await page.getByRole("button", { name: "+ Add Binding" }).click();
    await pick(page, "#sb_kpi", "Collection Rate");
    await pick(page, "#sb_driver", "Denial Rate");
    await page.locator("#sb_weight").fill("10");
    await overlay(page).getByRole("button", { name: "Create Binding" }).click();
    await expect(page.locator("#setup-bind-body tbody tr")).toHaveCount(2);
    const driver = page.locator("#setup-bind-body tbody tr select").filter({ has: page.locator("option:checked", { hasText: "Denial Rate" }) });
    await pick(page, driver, "Claims Submitted", { verify: false });
    await expect(errorToast(page, "Binding already exists")).toBeVisible();
    await expect(driver).toHaveCount(1);
    expect((await dv.rows("btm_kpidriverbinding")).filter((b) => b._btm_driverkpi_value === ID.kpiClaims)).toHaveLength(1);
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

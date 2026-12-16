import { test, expect, open, setScope, goHash, toast, errorToast, ID } from "./fixtures";
import type { Page } from "@playwright/test";

/* Seed (Revenue Cycle): Collection Rate → Claims Submitted is the only binding;
   Denial Rate & Rework and Unclassified KPI are not linked. */
const box = (page: Page, id: string) => page.locator(`.hier-graph .hier-node[data-kpi-id="${id}"]`);
const loose = (page: Page, id: string) => page.locator(`.hier-loose .hier-node[data-kpi-id="${id}"]`);
const layer = (page: Page, id: string) => box(page, id).locator(".hn-layer");

/** Drop src onto the middle of dst (becomes its child) or its top edge (goes above it). */
async function drag(page: Page, src: string, dstId: string, where: "child" | "above") {
  const dst = box(page, dstId);
  const bb = await dst.boundingBox();
  await page.locator(src).dragTo(dst, { targetPosition: { x: (bb?.width ?? 100) / 2, y: where === "above" ? 6 : (bb?.height ?? 80) - 10 } });
}

test.describe("KPI Hierarchy — org-chart tree with drag & drop", () => {
  test.beforeEach(async ({ page }) => {
    await open(page, "#/setup/kpis");
    await setScope(page, undefined, "Revenue Cycle");
    await goHash(page, "#/setup/kpis/hierarchy");
  });

  test("shows each KPI on its layer with name, code and process", async ({ page }) => {
    await expect(layer(page, ID.kpiCollection)).toHaveText("Layer 1");
    await expect(layer(page, ID.kpiClaims)).toHaveText("Layer 2");
    await expect(box(page, ID.kpiCollection)).toContainText("Collection Rate");
    await expect(box(page, ID.kpiCollection)).toContainText("KPI-001");
    await expect(box(page, ID.kpiCollection)).toContainText("Claims Submission");
    await expect(loose(page, ID.kpiDenial)).toBeVisible();
    // Unlinked KPIs are top level on their own, so they show Layer 1 too.
    await expect(loose(page, ID.kpiDenial).locator(".hn-layer")).toHaveText("Layer 1");
    // Each layer has its own colour, like an org chart.
    const bg = (id: string) => box(page, id).locator(".hn-layer").evaluate((e) => getComputedStyle(e).backgroundColor);
    expect(await bg(ID.kpiCollection)).not.toBe(await bg(ID.kpiClaims));
    await expect(page.locator(".hier-draft")).toHaveCount(0);
  });

  test("dragging a child above its parent swaps them, and Save writes the binding", async ({ page, dv }) => {
    await drag(page, `.hier-node[data-kpi-id="${ID.kpiClaims}"]`, ID.kpiCollection, "above");
    await expect(layer(page, ID.kpiClaims)).toHaveText("Layer 1");
    await expect(layer(page, ID.kpiCollection)).toHaveText("Layer 2");
    await expect(page.locator(".hier-draft")).toContainText("1 change");
    // Nothing is written until Save.
    expect(await dv.find("btm_kpidriverbinding", ID.drvClaimsToCollection)).toMatchObject({ _btm_kpi_value: ID.kpiCollection });
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(toast(page, "Saved")).toBeVisible();
    const b = await dv.find("btm_kpidriverbinding", ID.drvClaimsToCollection);
    // Same record (direction, weight and order kept), now Claims → Collection.
    expect(b).toMatchObject({ _btm_kpi_value: ID.kpiClaims, _btm_driverkpi_value: ID.kpiCollection, btm_driverweight: 60 });
    await expect(layer(page, ID.kpiClaims)).toHaveText("Layer 1");
    await expect(page.locator(".hier-draft")).toHaveCount(0);
  });

  test("a KPI moves with its children; Undo and Discard restore the draft", async ({ page }) => {
    // Denial (not linked) under Claims → Collection › Claims › Denial.
    await drag(page, `.hier-loose .hier-node[data-kpi-id="${ID.kpiDenial}"]`, ID.kpiClaims, "child");
    await expect(layer(page, ID.kpiDenial)).toHaveText("Layer 3");
    // Put Claims above Collection: Claims keeps Denial, Collection goes under Claims.
    await drag(page, `.hier-graph .hier-node[data-kpi-id="${ID.kpiClaims}"]`, ID.kpiCollection, "above");
    await expect(layer(page, ID.kpiClaims)).toHaveText("Layer 1");
    await expect(layer(page, ID.kpiDenial)).toHaveText("Layer 2");
    await expect(layer(page, ID.kpiCollection)).toHaveText("Layer 2");
    await page.getByRole("button", { name: "↶ Undo" }).click();
    await expect(layer(page, ID.kpiDenial)).toHaveText("Layer 3");
    await page.getByRole("button", { name: "Discard" }).click();
    await expect(loose(page, ID.kpiDenial)).toBeVisible();
    await expect(layer(page, ID.kpiCollection)).toHaveText("Layer 1");
    await expect(page.locator(".hier-draft")).toHaveCount(0);
  });

  test("a KPI cannot be put under its own child", async ({ page }) => {
    await drag(page, `.hier-graph .hier-node[data-kpi-id="${ID.kpiCollection}"]`, ID.kpiClaims, "child");
    await expect(errorToast(page, "Not moved")).toBeVisible();
    await expect(layer(page, ID.kpiCollection)).toHaveText("Layer 1");
  });

  test("a Data record cannot be linked by dragging (Bug 86207)", async ({ page }) => {
    await drag(page, `.hier-loose .hier-node[data-kpi-id="${ID.kpiBlank}"]`, ID.kpiCollection, "child");
    await expect(errorToast(page, "Only KPIs can be bound")).toContainText('"Unclassified KPI" is a Data record');
    await expect(loose(page, ID.kpiBlank)).toBeVisible();
    await expect(page.locator(".hier-draft")).toHaveCount(0);
  });

  test("a new link is created on Save, and the top strip makes a KPI top level", async ({ page, dv }) => {
    await drag(page, `.hier-loose .hier-node[data-kpi-id="${ID.kpiDenial}"]`, ID.kpiCollection, "child");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(toast(page, "Saved")).toBeVisible();
    const rows = await dv.rows("btm_kpidriverbinding");
    expect(rows.some((r) => r._btm_kpi_value === ID.kpiCollection && r._btm_driverkpi_value === ID.kpiDenial)).toBe(true);

    await page.locator(`.hier-graph .hier-node[data-kpi-id="${ID.kpiClaims}"]`).dragTo(page.locator(".hier-root-zone"));
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(toast(page, "Saved")).toBeVisible();
    expect(await dv.find("btm_kpidriverbinding", ID.drvClaimsToCollection)).toBeNull();
    await expect(loose(page, ID.kpiClaims)).toBeVisible();
  });
});

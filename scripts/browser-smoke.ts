import assert from "node:assert/strict";
import { chromium, type Page } from "playwright";

const baseURL = process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:4016";
const executablePath =
  process.env.CHROME_EXECUTABLE_PATH ?? "/usr/bin/google-chrome";
const browser = await chromium.launch({
  headless: true,
  executablePath,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const pageErrors: string[] = [];
const consoleErrors: string[] = [];
const serverErrors: string[] = [];

page.on("pageerror", (error) => pageErrors.push(error.message));
page.on("console", (message) => {
  if (message.type() === "error") consoleErrors.push(message.text());
});
page.on("response", (response) => {
  if (response.status() >= 500) {
    serverErrors.push(`${response.status()} ${response.url()}`);
  }
});
page.on("dialog", async (dialog) => dialog.accept());

async function clickRowAction(
  targetPage: Page,
  row: ReturnType<Page["locator"]>,
  action: string,
) {
  await row.getByRole("button", { name: /^Actions for/ }).click();
  await targetPage.getByRole("button", { name: action, exact: true }).click();
}

async function waitForStatus(row: ReturnType<Page["locator"]>, status: string) {
  await row.getByText(status, { exact: true }).waitFor({ state: "visible", timeout: 8000 });
}

try {
  await page.goto(baseURL, { waitUntil: "networkidle" });
  await page.getByText("LOCAL DEMO", { exact: true }).waitFor();
  await page.getByRole("heading", { name: /Good afternoon, Alex/ }).waitFor();

  await page.getByRole("button", { name: "Subscriptions", exact: true }).click();
  const subscriptionRow = page.locator("tr").filter({ hasText: "sub_8101" });
  await subscriptionRow.waitFor({ state: "visible" });

  await clickRowAction(page, subscriptionRow, "Pause subscription");
  await waitForStatus(subscriptionRow, "Paused");
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Subscriptions", exact: true }).click();
  const pausedRow = page.locator("tr").filter({ hasText: "sub_8101" });
  await waitForStatus(pausedRow, "Paused");
  await clickRowAction(page, pausedRow, "Resume subscription");
  await waitForStatus(pausedRow, "Active");

  await clickRowAction(page, pausedRow, "Change plan");
  const planDialog = page.getByRole("dialog", { name: "Change subscription plan" });
  await planDialog.locator('select[name="planCode"]').selectOption("SCALE");
  await planDialog.locator('input[name="seats"]').fill("2");
  await planDialog.getByRole("button", { name: "Update subscription" }).click();
  const changedRow = page.locator("tr").filter({ hasText: "sub_8101" });
  await changedRow.getByText("Scale", { exact: true }).waitFor();
  await changedRow.getByText("$498", { exact: false }).waitFor();
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Subscriptions", exact: true }).click();
  const persistedPlanRow = page.locator("tr").filter({ hasText: "sub_8101" });
  await persistedPlanRow.getByText("Scale", { exact: true }).waitFor();
  await clickRowAction(page, persistedPlanRow, "Change plan");
  const restoreDialog = page.getByRole("dialog", { name: "Change subscription plan" });
  await restoreDialog.locator('select[name="planCode"]').selectOption("GROWTH");
  await restoreDialog.locator('input[name="seats"]').fill("1");
  await restoreDialog.getByRole("button", { name: "Update subscription" }).click();
  const restoredRow = page.locator("tr").filter({ hasText: "sub_8101" });
  await restoredRow.getByText("Growth", { exact: true }).waitFor();

  await page.getByRole("button", { name: "Invoices", exact: true }).click();
  const paidInvoiceRow = page.locator("tr").filter({ hasText: "INV-2026-0242" });
  await paidInvoiceRow.waitFor({ state: "visible" });
  await paidInvoiceRow.click();
  const paidDetail = page.getByRole("dialog");
  await paidDetail.getByRole("button", { name: "Mark as paid" }).click();
  const paidRow = page.locator("tr").filter({ hasText: "INV-2026-0242" });
  await waitForStatus(paidRow, "Paid");

  const createInvoiceButton = page.getByRole("button", { name: "New invoice", exact: true });
  await createInvoiceButton.click();
  const invoiceDialog = page.getByRole("dialog", { name: "Create invoice" });
  await invoiceDialog.locator('select[name="customerId"]').selectOption({ index: 1 });
  await invoiceDialog.locator('input[name="description"]').fill("Annual service renewal");
  await invoiceDialog.locator('input[name="unitAmount"]').fill("125");
  const invoiceResponsePromise = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/invoices") &&
      response.request().method() === "POST",
  );
  await invoiceDialog.getByRole("button", { name: "Create invoice" }).click();
  const invoiceResponse = await invoiceResponsePromise;
  const createdInvoice = (await invoiceResponse.json()) as {
    item: { invoiceNumber: string };
  };
  const invoiceNumber = createdInvoice.item.invoiceNumber;
  const openRow = page.locator("tr").filter({ hasText: invoiceNumber });
  await openRow.waitFor({ state: "visible" });
  await clickRowAction(page, openRow, "Void invoice");
  const voidRow = page.locator("tr").filter({ hasText: invoiceNumber });
  await waitForStatus(voidRow, "Void");

  await page.getByRole("button", { name: "Dunning", exact: true }).click();
  const dunningRow = page.locator("tr").filter({ hasText: "dun_301" });
  await dunningRow.waitFor({ state: "visible" });
  await clickRowAction(page, dunningRow, "Retry payment");
  await waitForStatus(dunningRow, "Recovered");
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Dunning", exact: true }).click();
  const recoveredRow = page.locator("tr").filter({ hasText: "dun_301" });
  await waitForStatus(recoveredRow, "Recovered");

  await page.getByRole("button", { name: "Subscriptions", exact: true }).click();
  const cancelRow = page.locator("tr").filter({ hasText: "sub_8108" });
  await clickRowAction(page, cancelRow, "Cancel subscription");
  await waitForStatus(cancelRow, "Canceled");

  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Invoices", exact: true }).click();
  await waitForStatus(page.locator("tr").filter({ hasText: "INV-2026-0242" }), "Paid");
  await waitForStatus(page.locator("tr").filter({ hasText: invoiceNumber }), "Void");
  await page.getByRole("button", { name: "Dunning", exact: true }).click();
  await waitForStatus(page.locator("tr").filter({ hasText: "dun_301" }), "Recovered");
  await page.getByRole("button", { name: "Subscriptions", exact: true }).click();
  await waitForStatus(page.locator("tr").filter({ hasText: "sub_8108" }), "Canceled");

  assert.deepEqual(pageErrors, [], `Browser runtime errors: ${pageErrors.join("; ")}`);
  assert.deepEqual(consoleErrors, [], `Console errors: ${consoleErrors.join("; ")}`);
  assert.deepEqual(serverErrors, [], `Server errors: ${serverErrors.join("; ")}`);
  console.log(
    "Browser smoke passed: subscription pause/resume/change/cancel, paid/void invoice states, dunning retry recovery, persistence after reload, and no browser/runtime errors.",
  );
} finally {
  await browser.close();
}

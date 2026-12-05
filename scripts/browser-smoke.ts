import assert from "node:assert/strict";
import { chromium, type Page } from "playwright";

async function main() {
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
let smokeCustomerObjectId = "";
let smokePlanObjectId = "";
let smokeSubscriptionObjectId = "";

page.on("pageerror", (error) => pageErrors.push(error.stack ?? error.message));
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

  if (await subscriptionRow.getByText("Paused", { exact: true }).count()) {
    await clickRowAction(page, subscriptionRow, "Resume subscription");
    await waitForStatus(subscriptionRow, "Active");
  }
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

  const smokeKey = Date.now().toString();
  await page.getByRole("button", { name: "Customers", exact: true }).click();
  await page.getByRole("button", { name: "New customer", exact: true }).click();
  const customerDialog = page.getByRole("dialog", { name: "Add customer" });
  await customerDialog.locator('input[name="name"]').fill("Morrow Smoke Contact");
  await customerDialog.locator('input[name="email"]').fill(`smoke-${smokeKey}@morrow.test`);
  await customerDialog.locator('input[name="company"]').fill(`Smoke Workspace ${smokeKey}`);
  await customerDialog.locator('input[name="location"]').fill("Testland");
  const customerResponsePromise = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/customers") &&
      response.request().method() === "POST",
  );
  await customerDialog.getByRole("button", { name: "Create customer" }).click();
  const customerResponse = await customerResponsePromise;
  const createdCustomer = (await customerResponse.json()) as {
    item: { _id: string; customerId: string };
  };
  smokeCustomerObjectId = createdCustomer.item._id;
  const customerId = createdCustomer.item.customerId;
  await customerDialog.waitFor({ state: "detached" });

  await page.getByRole("button", { name: "Plans & add-ons", exact: true }).click();
  await page.getByRole("button", { name: "Create plan", exact: true }).click();
  const createPlanDialog = page.getByRole("dialog", { name: "Create plan" });
  const planCode = `SMOKE${smokeKey}`;
  await createPlanDialog.locator('input[name="name"]').fill("Smoke plan");
  await createPlanDialog.locator('input[name="code"]').fill(planCode);
  await createPlanDialog.locator('input[name="amount"]').fill("15");
  await createPlanDialog.locator('input[name="description"]').fill("Temporary browser test plan");
  await createPlanDialog.locator('textarea[name="features"]').fill("Browser-tested workflow");
  const planResponsePromise = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/plans") &&
      response.request().method() === "POST",
  );
  await createPlanDialog.getByRole("button", { name: "Create plan" }).click();
  const planResponse = await planResponsePromise;
  const createdPlan = (await planResponse.json()) as { item: { _id: string } };
  smokePlanObjectId = createdPlan.item._id;
  assert.ok(createdPlan.item._id, "Plan create response should include its database id.");
  await createPlanDialog.waitFor({ state: "detached" });

  await page.getByRole("button", { name: "Subscriptions", exact: true }).click();
  await page.getByRole("heading", { name: "Subscriptions", exact: true }).waitFor();
  await page.getByRole("button", { name: "Create subscription", exact: true }).click();
  const createSubscriptionDialog = page.getByRole("dialog", { name: "Create subscription" });
  await createSubscriptionDialog
    .locator(`select[name="customerId"] option[value="${customerId}"]`)
    .waitFor({ state: "attached" });
  await createSubscriptionDialog
    .locator('select[name="customerId"]')
    .selectOption(customerId);
  await createSubscriptionDialog
    .locator(`select[name="planCode"] option[value="${planCode}"]`)
    .waitFor({ state: "attached" });
  await createSubscriptionDialog.locator('select[name="planCode"]').selectOption(planCode);
  await createSubscriptionDialog.locator('input[name="seats"]').fill("1");
  const subscriptionResponsePromise = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/subscriptions") &&
      response.request().method() === "POST",
  );
  await createSubscriptionDialog
    .getByRole("button", { name: "Create subscription" })
    .click();
  const createdSubscriptionResponse = await subscriptionResponsePromise;
  const createdSubscription = (await createdSubscriptionResponse.json()) as {
    item: { _id: string; subscriptionId: string };
  };
  smokeSubscriptionObjectId = createdSubscription.item._id;
  await createSubscriptionDialog.waitFor({ state: "detached" });
  const temporaryRow = page
    .locator("tr")
    .filter({ hasText: createdSubscription.item.subscriptionId });
  await temporaryRow.waitFor({ state: "visible" });
  await clickRowAction(page, temporaryRow, "Delete");
  await temporaryRow.waitFor({ state: "detached" });

  await page.getByRole("button", { name: "Plans & add-ons", exact: true }).click();
  const temporaryPlanCard = page.locator(".plan-card").filter({ hasText: planCode });
  await temporaryPlanCard.waitFor({ state: "visible" });
  await temporaryPlanCard.getByRole("button", { name: /^Actions for/ }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await temporaryPlanCard.waitFor({ state: "detached" });

  await page.getByRole("button", { name: "Customers", exact: true }).click();
  const temporaryCustomerRow = page.locator("tr").filter({ hasText: customerId });
  await temporaryCustomerRow.waitFor({ state: "visible" });
  await clickRowAction(page, temporaryCustomerRow, "Delete");
  await temporaryCustomerRow.waitFor({ state: "detached" });

  await page.getByRole("button", { name: "Invoices", exact: true }).click();
  const paidInvoiceRow = page.locator("tr").filter({ hasText: "INV-2026-0242" });
  await paidInvoiceRow.waitFor({ state: "visible" });
  if (await paidInvoiceRow.getByText("Open", { exact: true }).count()) {
    await paidInvoiceRow.click();
    const paidDetail = page.getByRole("dialog");
    await paidDetail.getByRole("button", { name: "Mark as paid" }).click();
  }
  const paidRow = page.locator("tr").filter({ hasText: "INV-2026-0242" });
  await waitForStatus(paidRow, "Paid");

  const invoiceListResponse = await page.request.get(
    `${baseURL}/api/invoices?pageSize=50`,
  );
  const invoiceList = (await invoiceListResponse.json()) as {
    items: { invoiceNumber: string; status: string; lineItems: { description: string }[] }[];
  };
  let invoiceNumber = invoiceList.items.find((invoice) =>
    invoice.lineItems.some((line) => line.description === "Annual service renewal"),
  )?.invoiceNumber;
  if (!invoiceNumber) {
    await page.getByRole("button", { name: "New invoice", exact: true }).click();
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
    invoiceNumber = createdInvoice.item.invoiceNumber;
  }
  const openRow = page.locator("tr").filter({ hasText: invoiceNumber });
  await openRow.waitFor({ state: "visible" });
  if (await openRow.getByText("Open", { exact: true }).count()) {
    await clickRowAction(page, openRow, "Void invoice");
  }
  const voidRow = page.locator("tr").filter({ hasText: invoiceNumber });
  await waitForStatus(voidRow, "Void");

  await page.getByRole("button", { name: /^Dunning/ }).click();
  const dunningRow = page.locator("tr").filter({ hasText: "dun_301" });
  await dunningRow.waitFor({ state: "visible" });
  if (!(await dunningRow.getByText("Recovered", { exact: true }).count())) {
    await clickRowAction(page, dunningRow, "Retry payment");
  }
  await waitForStatus(dunningRow, "Recovered");
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: /^Dunning/ }).click();
  const recoveredRow = page.locator("tr").filter({ hasText: "dun_301" });
  await waitForStatus(recoveredRow, "Recovered");

  await page.getByRole("button", { name: "Subscriptions", exact: true }).click();
  const cancelRow = page.locator("tr").filter({ hasText: "sub_8108" });
  await cancelRow.waitFor({ state: "visible" });
  if (!(await cancelRow.getByText("Canceled", { exact: true }).count())) {
    await clickRowAction(page, cancelRow, "Cancel subscription");
  }
  await waitForStatus(cancelRow, "Canceled");

  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Invoices", exact: true }).click();
  await waitForStatus(page.locator("tr").filter({ hasText: "INV-2026-0242" }), "Paid");
  await waitForStatus(page.locator("tr").filter({ hasText: invoiceNumber }), "Void");
  await page.getByRole("button", { name: /^Dunning/ }).click();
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
  for (const resourceId of [
    ["subscriptions", smokeSubscriptionObjectId],
    ["plans", smokePlanObjectId],
    ["customers", smokeCustomerObjectId],
  ] as const) {
    if (!resourceId[1]) continue;
    try {
      await page.request.delete(`${baseURL}/api/${resourceId[0]}/${resourceId[1]}`);
    } catch {
      // The UI may already have removed this unique smoke-test record.
    }
  }
  await browser.close();
}
}

void main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});

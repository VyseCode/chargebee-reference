import dotenv from "dotenv";
import { connectToDatabase } from "../src/lib/db";
import { Coupon } from "../src/models/Coupon";
import { Customer } from "../src/models/Customer";
import { DunningCase } from "../src/models/DunningCase";
import { Invoice } from "../src/models/Invoice";
import { Plan } from "../src/models/Plan";
import { Subscription } from "../src/models/Subscription";
import { Transaction } from "../src/models/Transaction";

dotenv.config({ path: ".env.local", quiet: true });
dotenv.config({ quiet: true });

const daysFromNow = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000);
const daysAgo = (days: number) => daysFromNow(-days);

async function seed() {
  await connectToDatabase();

  const customerSeeds = [
    ["cus_olivia", "Olivia Chen", "olivia@astoriadigital.co", "Astoria Digital", "San Francisco, US", "active"],
    ["cus_marcus", "Marcus Rivera", "marcus@northstar.health", "Northstar Health", "New York, US", "active"],
    ["cus_priya", "Priya Nair", "priya@studiofield.co", "Studio Field", "London, UK", "active"],
    ["cus_theo", "Theo Kim", "theo@mercerlabs.io", "Mercer Labs", "Austin, US", "active"],
    ["cus_amara", "Amara Okafor", "amara@layered.finance", "Layered Finance", "Toronto, CA", "at_risk"],
    ["cus_felix", "Felix Ward", "felix@orbital.works", "Orbital Works", "Amsterdam, NL", "active"],
    ["cus_sofia", "Sofia Moreau", "sofia@junipercreative.fr", "Juniper Creative", "Paris, FR", "active"],
    ["cus_noah", "Noah Bennett", "noah@plainviewlabs.com", "Plainview Labs", "Seattle, US", "active"],
  ] as const;

  for (const [customerId, name, email, company, location, status] of customerSeeds) {
    await Customer.updateOne(
      { customerId },
      { $setOnInsert: { customerId, name, email, company, location, status } },
      { upsert: true },
    );
  }

  const customers = new Map(
    (await Customer.find()).map((customer) => [customer.customerId, customer]),
  );

  const planSeeds = [
    {
      code: "STARTER",
      name: "Starter",
      description: "For teams getting started",
      amount: 2900,
      interval: "month",
      features: ["5 team members", "Core workflows", "Email support"],
      color: "#5577e8",
    },
    {
      code: "GROWTH",
      name: "Growth",
      description: "For growing teams that need more",
      amount: 9900,
      interval: "month",
      features: ["Unlimited members", "Advanced analytics", "Priority support"],
      color: "#8b68d8",
    },
    {
      code: "SCALE",
      name: "Scale",
      description: "Powerful controls for scaling teams",
      amount: 24900,
      interval: "month",
      features: ["Everything in Growth", "Custom roles", "SAML SSO"],
      color: "#2c9b88",
    },
    {
      code: "ENTERPRISE",
      name: "Enterprise",
      description: "A tailored plan for your organization",
      amount: 89900,
      interval: "month",
      features: ["Dedicated support", "Advanced security", "Custom onboarding"],
      color: "#db8850",
    },
  ] as const;

  for (const plan of planSeeds) {
    await Plan.updateOne(
      { code: plan.code },
      { $setOnInsert: { ...plan, active: true } },
      { upsert: true },
    );
  }

  const plans = new Map((await Plan.find()).map((plan) => [plan.code, plan]));
  const subscriptionSeeds = [
    ["sub_8101", "cus_olivia", "GROWTH", "active", 1, 0],
    ["sub_8102", "cus_marcus", "SCALE", "active", 3, 1],
    ["sub_8103", "cus_priya", "STARTER", "trialing", 2, 0],
    ["sub_8104", "cus_theo", "GROWTH", "active", 4, 4],
    ["sub_8105", "cus_amara", "SCALE", "past_due", 2, 2],
    ["sub_8106", "cus_felix", "ENTERPRISE", "active", 8, 8],
    ["sub_8107", "cus_sofia", "GROWTH", "paused", 1, 12],
    ["sub_8108", "cus_noah", "SCALE", "active", 2, 16],
  ] as const;

  for (const [subscriptionId, customerId, planCode, status, seats, daysOld] of subscriptionSeeds) {
    const customer = customers.get(customerId);
    const plan = plans.get(planCode);
    if (!customer || !plan) throw new Error(`Missing seed relation for ${subscriptionId}`);
    await Subscription.updateOne(
      { subscriptionId },
      {
        $setOnInsert: {
          subscriptionId,
          customer: customer._id,
          plan: plan._id,
          status,
          seats,
          amount: plan.amount * seats,
          interval: plan.interval,
          startedAt: daysAgo(daysOld),
          nextBillingAt: daysFromNow([12, 19, 9, 24, 1, 27, 16, 5][Number(subscriptionId.slice(-1)) - 1]),
          paymentMethod: "Visa ending in 4242",
          dunningStatus: status === "past_due" ? "retry_scheduled" : "none",
        },
      },
      { upsert: true },
    );
  }

  const subscriptions = new Map(
    (await Subscription.find()).map((subscription) => [subscription.subscriptionId, subscription]),
  );
  const invoiceSeeds = [
    ["INV-2026-0248", "cus_olivia", "sub_8101", "paid", 1, 0],
    ["INV-2026-0247", "cus_marcus", "sub_8102", "paid", 2, 2],
    ["INV-2026-0246", "cus_amara", "sub_8105", "open", 3, 3],
    ["INV-2026-0245", "cus_priya", "sub_8103", "paid", 4, 4],
    ["INV-2026-0244", "cus_theo", "sub_8104", "void", 5, 5],
    ["INV-2026-0243", "cus_felix", "sub_8106", "paid", 6, 6],
    ["INV-2026-0242", "cus_noah", "sub_8108", "open", 7, 7],
    ["INV-2026-0241", "cus_sofia", "sub_8107", "paid", 8, 9],
  ] as const;

  for (const [invoiceNumber, customerId, subscriptionId, status, day, daysOld] of invoiceSeeds) {
    const customer = customers.get(customerId);
    const subscription = subscriptions.get(subscriptionId);
    if (!customer || !subscription) throw new Error(`Missing seed relation for ${invoiceNumber}`);
    const plan = plans.get(
      subscriptionSeeds.find((item) => item[0] === subscriptionId)?.[2] ?? "STARTER",
    );
    const unitAmount = plan?.amount ?? 9900;
    const total = unitAmount * subscription.seats;
    await Invoice.updateOne(
      { invoiceNumber },
      {
        $setOnInsert: {
          invoiceNumber,
          customer: customer._id,
          subscription: subscription._id,
          status,
          currency: "USD",
          lineItems: [{ description: `${plan?.name ?? "Subscription"} plan`, quantity: subscription.seats, unitAmount }],
          subtotal: total,
          discount: 0,
          tax: 0,
          total,
          amountPaid: status === "paid" ? total : 0,
          issuedAt: daysAgo(daysOld),
          dueAt: daysFromNow(day),
        },
      },
      { upsert: true },
    );
  }

  const invoices = new Map(
    (await Invoice.find()).map((invoice) => [invoice.invoiceNumber, invoice]),
  );
  const transactionSeeds = [
    ["txn_seed_01", "INV-2026-0248", "sub_8101", "cus_olivia", "succeeded", 1, 8],
    ["txn_seed_02", "INV-2026-0247", "sub_8102", "cus_marcus", "succeeded", 1, 7],
    ["txn_seed_03", "INV-2026-0246", "sub_8105", "cus_amara", "failed", 1, 3],
    ["txn_seed_04", "INV-2026-0245", "sub_8103", "cus_priya", "succeeded", 1, 4],
    ["txn_seed_05", "INV-2026-0244", "sub_8104", "cus_theo", "succeeded", 1, 5],
    ["txn_seed_06", "INV-2026-0243", "sub_8106", "cus_felix", "succeeded", 1, 6],
    ["txn_seed_07", "INV-2026-0242", "sub_8108", "cus_noah", "failed", 1, 7],
    ["txn_seed_08", "INV-2026-0241", "sub_8107", "cus_sofia", "succeeded", 1, 9],
  ] as const;

  for (const [transactionId, invoiceNumber, subscriptionId, customerId, status, attempt, daysOld] of transactionSeeds) {
    const invoice = invoices.get(invoiceNumber);
    const subscription = subscriptions.get(subscriptionId);
    const customer = customers.get(customerId);
    if (!invoice || !subscription || !customer) throw new Error(`Missing seed relation for ${transactionId}`);
    await Transaction.updateOne(
      { transactionId },
      {
        $setOnInsert: {
          transactionId,
          invoice: invoice._id,
          subscription: subscription._id,
          customer: customer._id,
          status,
          amount: invoice.total,
          method: "Visa ending in 4242",
          attempt,
          failureReason: status === "failed" ? "Insufficient funds" : undefined,
          processedAt: daysAgo(daysOld),
        },
      },
      { upsert: true },
    );
  }

  const dunningSeeds = [
    ["dun_301", "cus_amara", "sub_8105", "INV-2026-0246", "retry_scheduled", 2, 1],
    ["dun_302", "cus_noah", "sub_8108", "INV-2026-0242", "open", 1, 2],
  ] as const;
  for (const [caseId, customerId, subscriptionId, invoiceNumber, status, attemptCount, daysOld] of dunningSeeds) {
    const customer = customers.get(customerId);
    const subscription = subscriptions.get(subscriptionId);
    const invoice = invoices.get(invoiceNumber);
    if (!customer || !subscription || !invoice) throw new Error(`Missing seed relation for ${caseId}`);
    await DunningCase.updateOne(
      { caseId },
      {
        $setOnInsert: {
          caseId,
          customer: customer._id,
          subscription: subscription._id,
          invoice: invoice._id,
          status,
          attemptCount,
          nextRetryAt: daysFromNow(1),
          lastFailureAt: daysAgo(daysOld),
          reason: "Insufficient funds",
        },
      },
      { upsert: true },
    );
  }

  const couponSeeds = [
    ["WELCOME20", "20% off your first month", "percent", 20, "active", 184],
    ["ANNUAL15", "15% off annual billing", "percent", 15, "active", 92],
    ["LAUNCH50", "$50 launch credit", "fixed", 5000, "active", 47],
    ["SPRING25", "25% seasonal discount", "percent", 25, "expired", 302],
  ] as const;
  for (const [code, description, type, value, status, redemptions] of couponSeeds) {
    await Coupon.updateOne(
      { code },
      {
        $setOnInsert: {
          code,
          description,
          type,
          value,
          status,
          redemptions,
          expiresAt: status === "expired" ? daysAgo(4) : daysFromNow(90),
        },
      },
      { upsert: true },
    );
  }

  const counts = await Promise.all([
    Customer.countDocuments(),
    Plan.countDocuments(),
    Subscription.countDocuments(),
    Invoice.countDocuments(),
    Transaction.countDocuments(),
    DunningCase.countDocuments(),
    Coupon.countDocuments(),
  ]);
  console.log(
    `Seed complete (upsert-only): ${counts[0]} customers, ${counts[1]} plans, ${counts[2]} subscriptions, ${counts[3]} invoices, ${counts[4]} transactions, ${counts[5]} dunning cases, ${counts[6]} coupons.`,
  );
  await mongooseDisconnect();
}

async function mongooseDisconnect() {
  const mongoose = await import("mongoose");
  await mongoose.default.disconnect();
}

seed().catch(async (error: unknown) => {
  console.error("Seed failed:", error);
  await mongooseDisconnect();
  process.exitCode = 1;
});

import { randomBytes } from "node:crypto";
import { Types } from "mongoose";
import { connectToDatabase } from "@/lib/db";
import { resourceInputs, type ResourceName } from "@/schemas/billing";
import {
  Coupon,
  Customer,
  DunningCase,
  Invoice,
  Plan,
  Subscription,
  Transaction,
} from "@/models";

export class BillingError extends Error {
  constructor(
    message: string,
    public statusCode = 400,
  ) {
    super(message);
    this.name = "BillingError";
  }
}

const pageSizeDefault = 8;
const pageSizeMax = 50;
const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const makeCode = (prefix: string) =>
  `${prefix}_${randomBytes(3).toString("hex").toUpperCase()}`;
const nowPlusDays = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000);
const centsToDollars = (value: number) => value / 100;

function assertResource(resource: string): asserts resource is ResourceName {
  if (
    ![
      "customers",
      "plans",
      "subscriptions",
      "invoices",
      "transactions",
      "dunning",
      "coupons",
    ].includes(resource)
  ) {
    throw new BillingError("That billing section does not exist.", 404);
  }
}

async function customerIdsForQuery(query: string) {
  if (!query) return [];
  const regex = new RegExp(escapeRegex(query), "i");
  return (await Customer.find({
    $or: [{ name: regex }, { email: regex }, { company: regex }],
  })
    .select("_id")
    .lean())
    .map((customer) => customer._id);
}

function serialize<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export async function listResource(
  resource: string,
  params: URLSearchParams,
) {
  assertResource(resource);
  await connectToDatabase();

  const page = Math.max(1, Number(params.get("page") ?? 1) || 1);
  const pageSize = Math.min(
    pageSizeMax,
    Math.max(1, Number(params.get("pageSize") ?? pageSizeDefault) || pageSizeDefault),
  );
  const query = params.get("q")?.trim() ?? "";
  const status = params.get("status") ?? "";
  const regex = query ? new RegExp(escapeRegex(query), "i") : null;
  const customerIds = await customerIdsForQuery(query);
  const condition: Record<string, unknown> = status ? { status } : {};

  let model;
  switch (resource) {
    case "customers":
      model = Customer;
      if (regex) condition.$or = [{ name: regex }, { email: regex }, { company: regex }, { customerId: regex }];
      break;
    case "plans":
      model = Plan;
      if (regex) condition.$or = [{ name: regex }, { code: regex }, { description: regex }];
      break;
    case "subscriptions":
      model = Subscription;
      if (regex) condition.$or = [{ subscriptionId: regex }, { customer: { $in: customerIds } }];
      break;
    case "invoices":
      model = Invoice;
      if (regex) condition.$or = [{ invoiceNumber: regex }, { customer: { $in: customerIds } }];
      break;
    case "transactions":
      model = Transaction;
      if (regex) condition.$or = [{ transactionId: regex }, { customer: { $in: customerIds } }];
      break;
    case "dunning":
      model = DunningCase;
      if (regex) condition.$or = [{ caseId: regex }, { reason: regex }, { customer: { $in: customerIds } }];
      break;
    case "coupons":
      model = Coupon;
      if (regex) condition.$or = [{ code: regex }, { description: regex }];
      break;
  }

  const populate =
    resource === "subscriptions"
      ? ["customer", "plan"]
      : resource === "invoices"
        ? ["customer", "subscription"]
        : resource === "transactions"
          ? ["customer", "invoice"]
          : resource === "dunning"
            ? ["customer", "subscription", "invoice"]
            : [];
  let finder = model.find(condition).sort({ createdAt: -1 }).skip((page - 1) * pageSize).limit(pageSize);
  for (const path of populate) finder = finder.populate(path);
  const [items, total] = await Promise.all([
    finder.lean().exec(),
    model.countDocuments(condition),
  ]);
  return { items: serialize(items), total, page, pageSize };
}

async function resolveCustomer(customerId: string) {
  const customer = await Customer.findOne({
    $or: [{ customerId }, ...(Types.ObjectId.isValid(customerId) ? [{ _id: customerId }] : [])],
  });
  if (!customer) throw new BillingError("Choose an existing customer.", 422);
  return customer;
}

async function resolvePlan(planCode: string) {
  const plan = await Plan.findOne({ code: planCode.toUpperCase(), active: true });
  if (!plan) throw new BillingError("Choose an active plan.", 422);
  return plan;
}

export async function createResource(resource: string, input: unknown) {
  assertResource(resource);
  const schema = resourceInputs[resource as keyof typeof resourceInputs];
  if (!schema) throw new BillingError("This section is read-only.", 405);
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    throw new BillingError(parsed.error.issues[0]?.message ?? "Check the form fields.", 422);
  }
  await connectToDatabase();
  const data = parsed.data;

  switch (resource) {
    case "customers":
      return serialize(
        await Customer.create({
          ...data,
          customerId: makeCode("cus").toLowerCase(),
        }),
      );
    case "plans":
      return serialize(await Plan.create(data));
    case "subscriptions": {
      const { customerId, planCode, seats, status, couponCode } =
        resourceInputs.subscriptions.parse(input);
      const [customer, plan] = await Promise.all([
        resolveCustomer(customerId),
        resolvePlan(planCode),
      ]);
      const coupon = couponCode
        ? await Coupon.findOne({ code: couponCode.toUpperCase(), status: "active" })
        : null;
      if (couponCode && !coupon) throw new BillingError("That coupon is not active.", 422);
      const amount =
        coupon?.type === "percent"
          ? Math.round((plan.amount * seats * (100 - coupon.value)) / 100)
          : Math.max(0, plan.amount * seats - (coupon?.value ?? 0));
      const subscription = await Subscription.create({
        subscriptionId: makeCode("sub").toLowerCase(),
        customer: customer._id,
        plan: plan._id,
        status,
        seats,
        amount,
        interval: plan.interval,
        startedAt: new Date(),
        nextBillingAt: nowPlusDays(30),
        couponCode: coupon?.code,
      });
      if (coupon) await Coupon.updateOne({ _id: coupon._id }, { $inc: { redemptions: 1 } });
      return serialize(subscription);
    }
    case "invoices": {
      const { customerId, subscriptionId, lineItems, discount, tax, dueAt } =
        resourceInputs.invoices.parse(input);
      const customer = await resolveCustomer(customerId);
      const subscription = subscriptionId
        ? await Subscription.findOne({ subscriptionId })
        : null;
      if (subscriptionId && !subscription) {
        throw new BillingError("Choose an existing subscription.", 422);
      }
      const subtotal = lineItems.reduce(
        (sum, line) => sum + line.quantity * line.unitAmount,
        0,
      );
      const invoice = await Invoice.create({
        invoiceNumber: `INV-${new Date().getFullYear()}-${makeCode("").slice(1)}`,
        customer: customer._id,
        subscription: subscription?._id,
        status: "open",
        currency: "USD",
        lineItems,
        subtotal,
        discount,
        tax,
        total: Math.max(0, subtotal - discount) + tax,
        amountPaid: 0,
        issuedAt: new Date(),
        dueAt: dueAt ?? nowPlusDays(14),
      });
      return serialize(invoice);
    }
    case "coupons":
      return serialize(await Coupon.create({ ...data, status: "active" }));
    default:
      throw new BillingError("This section is read-only.", 405);
  }
}

async function markInvoicePaid(invoiceId: string) {
  const invoice = await Invoice.findById(invoiceId);
  if (!invoice) throw new BillingError("Invoice not found.", 404);
  if (invoice.status === "void") throw new BillingError("A void invoice cannot be paid.", 409);
  if (invoice.status === "paid") throw new BillingError("This invoice is already paid.", 409);
  invoice.status = "paid";
  invoice.amountPaid = invoice.total;
  await invoice.save();
  await Transaction.create({
    transactionId: makeCode("txn").toLowerCase(),
    invoice: invoice._id,
    subscription: invoice.subscription,
    customer: invoice.customer,
    status: "succeeded",
    amount: invoice.total,
    method: "Manual demo payment",
    attempt: 1,
    processedAt: new Date(),
  });
  return invoice;
}

async function recoverDunningCase(caseId: string) {
  const dunning = await DunningCase.findById(caseId);
  if (!dunning) throw new BillingError("Dunning case not found.", 404);
  if (dunning.status === "recovered") {
    throw new BillingError("This dunning case has already recovered.", 409);
  }
  const invoice = await Invoice.findById(dunning.invoice);
  const subscription = await Subscription.findById(dunning.subscription);
  if (!invoice || !subscription) throw new BillingError("Billing record is incomplete.", 409);
  if (subscription.status === "canceled") {
    throw new BillingError("Canceled subscriptions cannot be retried.", 409);
  }
  if (invoice.status !== "open") {
    throw new BillingError("Only open invoices can be retried.", 409);
  }
  const previousAttempts = await Transaction.countDocuments({
    invoice: invoice._id,
    status: "failed",
  });
  const attempt = previousAttempts + 1;
  const transaction = await Transaction.create({
    transactionId: makeCode("txn").toLowerCase(),
    invoice: invoice._id,
    subscription: subscription._id,
    customer: dunning.customer,
    status: "succeeded",
    amount: invoice.total,
    method: "Demo retry · Visa ending in 4242",
    attempt,
    processedAt: new Date(),
  });
  invoice.status = "paid";
  invoice.amountPaid = invoice.total;
  await invoice.save();
  subscription.status = "active";
  subscription.dunningStatus = "recovered";
  await subscription.save();
  dunning.status = "recovered";
  dunning.attemptCount = attempt;
  dunning.nextRetryAt = undefined;
  await dunning.save();
  return { dunning: serialize(dunning), transaction: serialize(transaction) };
}

export async function updateResource(resource: string, id: string, input: unknown) {
  assertResource(resource);
  await connectToDatabase();
  const body =
    typeof input === "object" && input !== null
      ? (input as Record<string, unknown>)
      : {};
  const action = typeof body.action === "string" ? body.action : "";

  switch (resource) {
    case "customers": {
      const parsed = resourceInputs.customers.partial().safeParse(body);
      if (!parsed.success) throw new BillingError(parsed.error.issues[0]?.message ?? "Invalid customer details.", 422);
      const customer = await Customer.findByIdAndUpdate(id, parsed.data, { new: true, runValidators: true });
      if (!customer) throw new BillingError("Customer not found.", 404);
      return serialize(customer);
    }
    case "plans": {
      const parsed = resourceInputs.plans.partial().safeParse(body);
      if (!parsed.success) throw new BillingError(parsed.error.issues[0]?.message ?? "Invalid plan details.", 422);
      const plan = await Plan.findByIdAndUpdate(id, parsed.data, { new: true, runValidators: true });
      if (!plan) throw new BillingError("Plan not found.", 404);
      return serialize(plan);
    }
    case "subscriptions": {
      const subscription = await Subscription.findById(id);
      if (!subscription) throw new BillingError("Subscription not found.", 404);
      let canceled = false;
      if (action === "pause") subscription.status = "paused";
      else if (action === "resume") {
        if (subscription.status === "canceled") throw new BillingError("Canceled subscriptions cannot be resumed.", 409);
        subscription.status = "active";
        subscription.nextBillingAt = nowPlusDays(30);
      } else if (action === "cancel") {
        subscription.status = "canceled";
        subscription.dunningStatus = "none";
        canceled = true;
      }
      else if (action === "change_plan") {
        const planCode = typeof body.planCode === "string" ? body.planCode : "";
        const seats = Number(body.seats ?? subscription.seats);
        if (!Number.isInteger(seats) || seats < 1 || seats > 1000) {
          throw new BillingError("Seats must be between 1 and 1,000.", 422);
        }
        const plan = await resolvePlan(planCode);
        subscription.plan = plan._id;
        subscription.interval = plan.interval;
        subscription.seats = seats;
        subscription.amount = plan.amount * seats;
      } else {
        throw new BillingError("Choose a supported subscription action.", 422);
      }
      await subscription.save();
      if (canceled) {
        await DunningCase.updateMany(
          { subscription: subscription._id, status: { $in: ["open", "retry_scheduled"] } },
          {
            $set: {
              status: "exhausted",
              nextRetryAt: null,
              reason: "Subscription canceled",
            },
          },
        );
      }
      return serialize(subscription);
    }
    case "invoices": {
      if (action === "mark_paid") return serialize(await markInvoicePaid(id));
      if (action === "void") {
        const invoice = await Invoice.findById(id);
        if (!invoice) throw new BillingError("Invoice not found.", 404);
        if (invoice.status === "paid") throw new BillingError("Paid invoices cannot be voided.", 409);
        invoice.status = "void";
        await invoice.save();
        return serialize(invoice);
      }
      throw new BillingError("Choose a supported invoice action.", 422);
    }
    case "transactions": {
      if (action !== "retry") throw new BillingError("Choose a supported transaction action.", 422);
      const transaction = await Transaction.findById(id);
      if (!transaction) throw new BillingError("Transaction not found.", 404);
      if (transaction.status !== "failed") throw new BillingError("Only failed demo payments can be retried.", 409);
      const dunning = await DunningCase.findOne({ invoice: transaction.invoice });
      if (!dunning) throw new BillingError("No dunning case is linked to this payment.", 409);
      return recoverDunningCase(String(dunning._id));
    }
    case "dunning": {
      if (action === "retry") return recoverDunningCase(id);
      if (action === "schedule_retry") {
        const dunning = await DunningCase.findById(id);
        if (!dunning) throw new BillingError("Dunning case not found.", 404);
        if (dunning.status === "recovered") throw new BillingError("Recovered cases cannot be rescheduled.", 409);
        const subscription = await Subscription.findById(dunning.subscription);
        if (!subscription || subscription.status === "canceled") {
          throw new BillingError("Canceled subscriptions cannot be retried.", 409);
        }
        dunning.status = "retry_scheduled";
        dunning.attemptCount += 1;
        dunning.nextRetryAt = nowPlusDays(1);
        await dunning.save();
        await Subscription.updateOne(
          { _id: dunning.subscription },
          { $set: { status: "past_due", dunningStatus: "retry_scheduled" } },
        );
        return serialize(dunning);
      }
      throw new BillingError("Choose a supported dunning action.", 422);
    }
    case "coupons": {
      const parsed = resourceInputs.coupons.partial().safeParse(body);
      if (!parsed.success) throw new BillingError(parsed.error.issues[0]?.message ?? "Invalid coupon details.", 422);
      const coupon = await Coupon.findByIdAndUpdate(id, parsed.data, { new: true, runValidators: true });
      if (!coupon) throw new BillingError("Coupon not found.", 404);
      return serialize(coupon);
    }
    default:
      throw new BillingError("This section is read-only.", 405);
  }
}

export async function deleteResource(resource: string, id: string) {
  assertResource(resource);
  await connectToDatabase();
  switch (resource) {
    case "customers": {
      const [hasSubscription, hasInvoice, hasTransaction, hasDunning] =
        await Promise.all([
          Subscription.exists({ customer: id }),
          Invoice.exists({ customer: id }),
          Transaction.exists({ customer: id }),
          DunningCase.exists({ customer: id }),
        ]);
      if (hasSubscription || hasInvoice || hasTransaction || hasDunning) {
        throw new BillingError("This customer has billing history and cannot be removed.", 409);
      }
      const result = await Customer.findByIdAndDelete(id);
      if (!result) throw new BillingError("Customer not found.", 404);
      return { deleted: true };
    }
    case "plans": {
      const linked = await Subscription.exists({ plan: id });
      if (linked) throw new BillingError("A plan with linked subscriptions cannot be removed.", 409);
      const result = await Plan.findByIdAndDelete(id);
      if (!result) throw new BillingError("Plan not found.", 404);
      return { deleted: true };
    }
    case "subscriptions": {
      const hasBillingHistory = await Invoice.exists({ subscription: id });
      const hasDunningCase = await DunningCase.exists({ subscription: id });
      if (hasBillingHistory || hasDunningCase) {
        throw new BillingError(
          "A subscription with billing history cannot be removed. Cancel it instead.",
          409,
        );
      }
      const result = await Subscription.findByIdAndDelete(id);
      if (!result) throw new BillingError("Subscription not found.", 404);
      return { deleted: true };
    }
    case "coupons": {
      const coupon = await Coupon.findById(id);
      if (!coupon) throw new BillingError("Coupon not found.", 404);
      const linked = await Subscription.exists({ couponCode: coupon.code });
      if (linked) throw new BillingError("A coupon used by a subscription cannot be removed.", 409);
      await coupon.deleteOne();
      return { deleted: true };
    }
    default:
      throw new BillingError("This section cannot be deleted.", 405);
  }
}

function monthLabel(date: Date) {
  return date.toLocaleDateString("en-US", { month: "short" });
}

export async function getOverview() {
  await connectToDatabase();
  const [
    subscriptions,
    invoices,
    transactions,
    customers,
    plans,
    dunningCount,
    failedCount,
  ] = await Promise.all([
    Subscription.find().populate("plan").lean(),
    Invoice.find().lean(),
    Transaction.find({ status: "succeeded" })
      .populate("customer")
      .populate("invoice")
      .lean(),
    Customer.find().lean(),
    Plan.find().lean(),
    DunningCase.countDocuments({ status: { $in: ["open", "retry_scheduled"] } }),
    Transaction.countDocuments({ status: "failed" }),
  ]);

  const activeSubscriptions = subscriptions.filter((item) =>
    ["active", "trialing", "past_due"].includes(item.status),
  );
  const mrr = Math.round(
    activeSubscriptions.reduce((sum, item) => {
      const amount = item.interval === "year" ? item.amount / 12 : item.amount;
      return sum + amount;
    }, 0),
  );
  const outstanding = invoices.filter((invoice) => invoice.status === "open");
  const totalRevenue = transactions.reduce((sum, item) => sum + item.amount, 0);
  const mrrByPlan = plans.map((plan) => ({
    name: plan.name,
    amount: activeSubscriptions
      .filter((item) => {
        const relatedPlan = item.plan as unknown as { _id?: Types.ObjectId };
        return String(relatedPlan?._id ?? item.plan) === String(plan._id);
      })
      .reduce(
        (sum, item) => sum + (item.interval === "year" ? item.amount / 12 : item.amount),
        0,
      ),
    color: plan.color,
  })).filter((item) => item.amount > 0);

  const latest = new Date();
  const mrrTrend = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(latest.getFullYear(), latest.getMonth() - (5 - index), 1);
    const baseline = mrr * (0.76 + index * 0.048);
    return { label: monthLabel(date), amount: Math.round(baseline) };
  });
  const revenueTrend = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(latest.getFullYear(), latest.getMonth() - (5 - index), 1);
    const start = new Date(date.getFullYear(), date.getMonth(), 1);
    const end = new Date(date.getFullYear(), date.getMonth() + 1, 1);
    const amount = transactions
      .filter((item) => item.createdAt >= start && item.createdAt < end)
      .reduce((sum, item) => sum + item.amount, 0);
    return { label: monthLabel(date), amount };
  });

  return serialize({
    metrics: {
      mrr,
      activeSubscriptions: subscriptions.filter((item) => item.status === "active").length,
      totalCustomers: customers.length,
      collectedRevenue: totalRevenue,
      outstandingAmount: outstanding.reduce((sum, item) => sum + (item.total - item.amountPaid), 0),
      outstandingInvoices: outstanding.length,
      dunningCases: dunningCount,
      failedPayments: failedCount,
    },
    mrrTrend,
    revenueTrend,
    mrrByPlan,
    recentTransactions: transactions
      .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime())
      .slice(0, 5),
  });
}

export const displayAmount = centsToDollars;

export type Section =
  | "overview"
  | "analytics"
  | "subscriptions"
  | "plans"
  | "customers"
  | "invoices"
  | "transactions"
  | "dunning"
  | "coupons";

export type ResourceKey = Exclude<Section, "overview" | "analytics">;
export type RecordValue = string | number | boolean | Date | null | undefined;
export type BillingRecord = {
  _id: string;
  [key: string]: unknown;
};

export type CustomerRecord = BillingRecord & {
  customerId: string;
  name: string;
  email: string;
  company: string;
  location: string;
  status: "active" | "at_risk";
};

export type PlanRecord = BillingRecord & {
  code: string;
  name: string;
  description: string;
  amount: number;
  interval: "month" | "year";
  features: string[];
  color: string;
  active: boolean;
};

export type SubscriptionRecord = BillingRecord & {
  subscriptionId: string;
  customer: CustomerRecord | string;
  plan: PlanRecord | string;
  status: "active" | "trialing" | "past_due" | "paused" | "canceled";
  seats: number;
  amount: number;
  interval: "month" | "year";
  nextBillingAt?: string;
  dunningStatus?: string;
  couponCode?: string;
};

export type InvoiceRecord = BillingRecord & {
  invoiceNumber: string;
  customer: CustomerRecord | string;
  subscription?: SubscriptionRecord | string;
  status: "paid" | "open" | "void";
  lineItems: { description: string; quantity: number; unitAmount: number }[];
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  amountPaid: number;
  issuedAt: string;
  dueAt?: string;
};

export type TransactionRecord = BillingRecord & {
  transactionId: string;
  customer: CustomerRecord | string;
  invoice: InvoiceRecord | string;
  status: "succeeded" | "failed";
  amount: number;
  method: string;
  attempt: number;
  failureReason?: string;
  processedAt: string;
};

export type DunningRecord = BillingRecord & {
  caseId: string;
  customer: CustomerRecord | string;
  subscription: SubscriptionRecord | string;
  invoice: InvoiceRecord | string;
  status: "open" | "retry_scheduled" | "recovered" | "exhausted";
  attemptCount: number;
  nextRetryAt?: string;
  reason: string;
};

export type CouponRecord = BillingRecord & {
  code: string;
  description: string;
  type: "percent" | "fixed";
  value: number;
  status: "active" | "expired";
  redemptions: number;
  expiresAt?: string;
};

export type OverviewData = {
  metrics: {
    mrr: number;
    activeSubscriptions: number;
    totalCustomers: number;
    collectedRevenue: number;
    outstandingAmount: number;
    outstandingInvoices: number;
    dunningCases: number;
    failedPayments: number;
  };
  mrrTrend: { label: string; amount: number }[];
  revenueTrend: { label: string; amount: number }[];
  mrrByPlan: { name: string; amount: number; color: string }[];
  recentTransactions: TransactionRecord[];
};

export const sectionMeta: Record<
  Section,
  { title: string; description: string; resource?: ResourceKey }
> = {
  overview: {
    title: "Overview",
    description: "A clear view of your recurring revenue and billing health.",
  },
  analytics: {
    title: "Revenue analytics",
    description: "Track recurring revenue, collections, and plan mix.",
  },
  subscriptions: {
    title: "Subscriptions",
    description: "Manage recurring plans, renewals, and customer access.",
    resource: "subscriptions",
  },
  plans: {
    title: "Plans & add-ons",
    description: "Build and manage the products your customers subscribe to.",
    resource: "plans",
  },
  customers: {
    title: "Customers",
    description: "Keep customer profiles and billing relationships in one place.",
    resource: "customers",
  },
  invoices: {
    title: "Invoices",
    description: "Review invoices and simulate payment status changes.",
    resource: "invoices",
  },
  transactions: {
    title: "Transactions",
    description: "A timeline of simulated payment attempts and outcomes.",
    resource: "transactions",
  },
  dunning: {
    title: "Dunning",
    description: "Recover failed payments with simple retry schedules.",
    resource: "dunning",
  },
  coupons: {
    title: "Coupons",
    description: "Create promotional discounts for subscriptions.",
    resource: "coupons",
  },
};

export function recordId(value: unknown) {
  if (!value || typeof value !== "object") return "";
  const record = value as { _id?: unknown; id?: unknown };
  return String(record._id ?? record.id ?? "");
}

export function relatedName(value: unknown, fallback = "Unknown customer") {
  if (!value || typeof value !== "object") return fallback;
  const record = value as { name?: unknown; company?: unknown };
  return String(record.name ?? record.company ?? fallback);
}

export function relatedCompany(value: unknown) {
  if (!value || typeof value !== "object") return "";
  return String((value as { company?: unknown }).company ?? "");
}

export function relatedCode(value: unknown, fallback = "—") {
  if (!value || typeof value !== "object") return fallback;
  const record = value as { name?: unknown; code?: unknown };
  return String(record.name ?? record.code ?? fallback);
}

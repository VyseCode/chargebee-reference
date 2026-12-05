"use client";

import { type FormEvent, useState } from "react";
import { AlertCircle, Check, X } from "lucide-react";
import {
  BillingRecord,
  CouponRecord,
  CustomerRecord,
  PlanRecord,
  ResourceKey,
  SubscriptionRecord,
  relatedCode,
} from "@/lib/types";

type Props = {
  resource: ResourceKey;
  mode: "create" | "edit" | "change_plan";
  record?: BillingRecord;
  customers: CustomerRecord[];
  plans: PlanRecord[];
  subscriptions: SubscriptionRecord[];
  onClose: () => void;
  onSubmit: (payload: Record<string, unknown>) => Promise<string | undefined>;
};

function Field({
  label,
  children,
  hint,
  wide = false,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
  wide?: boolean;
}) {
  return (
    <label className={`form-field ${wide ? "form-field-wide" : ""}`}>
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function RecordDialog({
  resource,
  mode,
  record,
  customers,
  plans,
  subscriptions,
  onClose,
  onSubmit,
}: Props) {
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setFormError("");
    const formData = new FormData(event.currentTarget);
    const values = Object.fromEntries(formData.entries());
    const payload: Record<string, unknown> = {};

    if (resource === "customers") {
      Object.assign(payload, {
        name: values.name,
        email: values.email,
        company: values.company,
        location: values.location,
        status: values.status,
      });
    } else if (resource === "plans") {
      Object.assign(payload, {
        name: values.name,
        code: values.code,
        description: values.description,
        amount: Math.round(Number(values.amount) * 100),
        interval: values.interval,
        features: String(values.features ?? "")
          .split("\n")
          .map((feature) => feature.trim())
          .filter(Boolean),
        color: values.color,
        active: mode === "create" || values.active === "on",
      });
    } else if (resource === "subscriptions") {
      Object.assign(payload, {
        customerId: values.customerId,
        planCode: values.planCode,
        seats: Number(values.seats),
        status: values.status,
        couponCode: values.couponCode || undefined,
      });
      if (mode === "change_plan") {
        payload.action = "change_plan";
        delete payload.customerId;
        delete payload.status;
        delete payload.couponCode;
      }
    } else if (resource === "invoices") {
      const selectedSubscription = subscriptions.find(
        (item) => item.subscriptionId === values.subscriptionId,
      );
      Object.assign(payload, {
        customerId: values.customerId,
        subscriptionId: selectedSubscription?.subscriptionId || undefined,
        lineItems: [
          {
            description: values.description,
            quantity: Number(values.quantity),
            unitAmount: Math.round(Number(values.unitAmount) * 100),
          },
        ],
        discount: Math.round(Number(values.discount || 0) * 100),
        tax: Math.round(Number(values.tax || 0) * 100),
        dueAt: values.dueAt || undefined,
      });
    } else if (resource === "coupons") {
      Object.assign(payload, {
        code: values.code,
        description: values.description,
        type: values.type,
        value:
          values.type === "fixed"
            ? Math.round(Number(values.value) * 100)
            : Number(values.value),
        expiresAt: values.expiresAt || undefined,
        status: values.status,
      });
    }

    const error = await onSubmit(payload);
    if (error) {
      setFormError(error);
      setBusy(false);
      return;
    }
    setBusy(false);
  };

  const titles: Record<ResourceKey, string> = {
    subscriptions: mode === "change_plan" ? "Change subscription plan" : "Create subscription",
    plans: mode === "edit" ? "Edit plan" : "Create plan",
    customers: mode === "edit" ? "Edit customer" : "Add customer",
    invoices: "Create invoice",
    transactions: "Create payment",
    dunning: "Schedule retry",
    coupons: mode === "edit" ? "Edit coupon" : "Create coupon",
  };
  const item = record ?? {};
  const customerItem = item as Partial<CustomerRecord>;
  const planItem = item as Partial<PlanRecord>;
  const couponItem = item as Partial<CouponRecord>;
  const subscriptionItem = item as Partial<SubscriptionRecord>;
  const currentPlan =
    subscriptionItem.plan && typeof subscriptionItem.plan === "object"
      ? (subscriptionItem.plan as PlanRecord).code
      : "";

  return (
    <div className="dialog-scrim" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !busy) onClose();
    }}>
      <section
        className="dialog-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
      >
        <div className="dialog-header">
          <div>
            <p className="eyebrow">{mode === "edit" ? "UPDATE RECORD" : "BILLING WORKSPACE"}</p>
            <h2 id="dialog-title">{titles[resource]}</h2>
          </div>
          <button className="icon-button" type="button" onClick={onClose} aria-label="Close dialog" disabled={busy}>
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="dialog-body">
            {resource === "customers" && (
              <div className="form-grid">
                <Field label="Full name">
                  <input name="name" required defaultValue={customerItem.name} placeholder="e.g. Alex Morgan" />
                </Field>
                <Field label="Email address">
                  <input name="email" type="email" required defaultValue={customerItem.email} placeholder="alex@company.com" />
                </Field>
                <Field label="Company">
                  <input name="company" required defaultValue={customerItem.company} placeholder="Company name" />
                </Field>
                <Field label="Location">
                  <input name="location" required defaultValue={customerItem.location} placeholder="City, country" />
                </Field>
                {mode === "edit" && (
                  <Field label="Customer status">
                    <select name="status" defaultValue={customerItem.status ?? "active"}>
                      <option value="active">Active</option>
                      <option value="at_risk">At risk</option>
                    </select>
                  </Field>
                )}
              </div>
            )}
            {resource === "plans" && (
              <div className="form-grid">
                <Field label="Plan name">
                  <input name="name" required defaultValue={planItem.name} placeholder="e.g. Scale" />
                </Field>
                <Field label="Plan code">
                  <input name="code" required defaultValue={planItem.code} placeholder="SCALE" />
                </Field>
                <Field label="Price (USD)">
                  <div className="input-prefix"><span>$</span><input name="amount" type="number" step="0.01" min="0" required defaultValue={planItem.amount ? planItem.amount / 100 : ""} placeholder="99.00" /></div>
                </Field>
                <Field label="Billing interval">
                  <select name="interval" defaultValue={planItem.interval ?? "month"}>
                    <option value="month">Monthly</option>
                    <option value="year">Yearly</option>
                  </select>
                </Field>
                <Field label="Description" wide>
                  <input name="description" defaultValue={planItem.description} placeholder="A short overview of this plan" />
                </Field>
                <Field label="Included features" hint="Add one feature per line." wide>
                  <textarea name="features" rows={3} defaultValue={planItem.features?.join("\n")} placeholder={"Unlimited members\nPriority support"} />
                </Field>
                <Field label="Plan accent">
                  <input name="color" type="color" defaultValue={planItem.color ?? "#5577e8"} />
                </Field>
                {mode === "edit" && (
                  <label className="checkbox-field">
                    <input type="checkbox" name="active" defaultChecked={planItem.active} />
                    <span>Available for new subscriptions</span>
                  </label>
                )}
              </div>
            )}
            {resource === "subscriptions" && (
              <div className="form-grid">
                {mode !== "change_plan" && (
                  <Field label="Customer" wide>
                    <select name="customerId" required defaultValue="">
                      <option value="" disabled>Select a customer</option>
                      {customers.map((customer) => (
                        <option key={customer._id} value={customer.customerId}>
                          {customer.name} · {customer.company}
                        </option>
                      ))}
                    </select>
                  </Field>
                )}
                <Field label="Plan" wide>
                  <select name="planCode" required defaultValue={mode === "change_plan" ? currentPlan : ""}>
                    <option value="" disabled>Select a plan</option>
                    {plans.filter((plan) => plan.active).map((plan) => (
                      <option key={plan._id} value={plan.code}>
                        {plan.name} · ${(plan.amount / 100).toLocaleString("en-US")} / {plan.interval}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Seats">
                  <input name="seats" type="number" min="1" max="1000" required defaultValue={subscriptionItem.seats ?? 1} />
                </Field>
                {mode !== "change_plan" && (
                  <>
                    <Field label="Initial status">
                      <select name="status" defaultValue="active">
                        <option value="active">Active</option>
                        <option value="trialing">Trial</option>
                      </select>
                    </Field>
                    <Field label="Coupon code" hint="Optional">
                      <input name="couponCode" placeholder="WELCOME20" />
                    </Field>
                  </>
                )}
              </div>
            )}
            {resource === "invoices" && (
              <div className="form-grid">
                <Field label="Bill to" wide>
                  <select name="customerId" required defaultValue="">
                    <option value="" disabled>Select a customer</option>
                    {customers.map((customer) => (
                      <option key={customer._id} value={customer.customerId}>
                        {customer.name} · {customer.company}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Subscription" hint="Optional">
                  <select name="subscriptionId" defaultValue="">
                    <option value="">One-time invoice</option>
                    {subscriptions.filter((subscription) => subscription.status !== "canceled").map((subscription) => (
                      <option key={subscription._id} value={subscription.subscriptionId}>
                        {subscription.subscriptionId} · {relatedCode(subscription.plan)}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Due date">
                  <input name="dueAt" type="date" />
                </Field>
                <Field label="Line item description" wide>
                  <input name="description" required placeholder="Subscription services" />
                </Field>
                <Field label="Quantity">
                  <input name="quantity" type="number" min="1" defaultValue="1" required />
                </Field>
                <Field label="Unit price (USD)">
                  <div className="input-prefix"><span>$</span><input name="unitAmount" type="number" min="0" step="0.01" required placeholder="99.00" /></div>
                </Field>
                <Field label="Discount (USD)">
                  <div className="input-prefix"><span>$</span><input name="discount" type="number" min="0" step="0.01" defaultValue="0" /></div>
                </Field>
                <Field label="Tax (USD)">
                  <div className="input-prefix"><span>$</span><input name="tax" type="number" min="0" step="0.01" defaultValue="0" /></div>
                </Field>
              </div>
            )}
            {resource === "coupons" && (
              <div className="form-grid">
                <Field label="Coupon code">
                  <input name="code" required defaultValue={couponItem.code} placeholder="WELCOME20" />
                </Field>
                <Field label="Discount type">
                  <select name="type" defaultValue={couponItem.type ?? "percent"}>
                    <option value="percent">Percentage off</option>
                    <option value="fixed">Fixed amount off</option>
                  </select>
                </Field>
                <Field label="Discount value" hint="Percentage or USD amount based on the type.">
                  <input name="value" type="number" min="0.01" step="0.01" required defaultValue={couponItem.type === "fixed" ? (couponItem.value ?? 0) / 100 : couponItem.value} />
                </Field>
                <Field label="Expires on">
                  <input name="expiresAt" type="date" defaultValue={couponItem.expiresAt?.slice(0, 10)} />
                </Field>
                <Field label="Description" wide>
                  <input name="description" required defaultValue={couponItem.description} placeholder="A brief note for your team" />
                </Field>
                {mode === "edit" && (
                  <Field label="Coupon status">
                    <select name="status" defaultValue={couponItem.status ?? "active"}>
                      <option value="active">Active</option>
                      <option value="expired">Expired</option>
                    </select>
                  </Field>
                )}
              </div>
            )}
            {formError && (
              <div className="form-error" role="alert">
                <AlertCircle size={16} />
                {formError}
              </div>
            )}
            <div className="simulation-note">
              <span className="simulation-icon"><Check size={14} /></span>
              <span>This is a local demo. No payment gateway or real card is connected.</span>
            </div>
          </div>
          <div className="dialog-footer">
            <button className="button button-secondary" type="button" onClick={onClose} disabled={busy}>Cancel</button>
            <button className="button button-primary" type="submit" disabled={busy}>
              {busy && <span className="button-spinner" />}
              {busy ? "Saving…" : mode === "edit" ? "Save changes" : mode === "change_plan" ? "Update subscription" : `Create ${resource === "plans" ? "plan" : resource === "customers" ? "customer" : resource === "subscriptions" ? "subscription" : resource === "invoices" ? "invoice" : "coupon"}`}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

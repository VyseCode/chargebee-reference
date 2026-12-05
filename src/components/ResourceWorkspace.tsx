"use client";

import { useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  CircleHelp,
  Clock3,
  Ellipsis,
  ExternalLink,
  FileText,
  Filter,
  Plus,
  Search,
  Sparkles,
} from "lucide-react";
import {
  BillingRecord,
  CouponRecord,
  CustomerRecord,
  DunningRecord,
  InvoiceRecord,
  PlanRecord,
  ResourceKey,
  SubscriptionRecord,
  TransactionRecord,
  relatedCode,
  relatedCompany,
  relatedName,
  sectionMeta,
} from "@/lib/types";

type Props = {
  resource: ResourceKey;
  records: BillingRecord[];
  page: number;
  pageSize: number;
  total: number;
  query: string;
  status: string;
  loading: boolean;
  onQueryChange: (value: string) => void;
  onStatusChange: (value: string) => void;
  onPageChange: (value: number) => void;
  onCreate: () => void;
  onEdit: (record: BillingRecord) => void;
  onAction: (record: BillingRecord, action: string) => void;
  onDetails: (record: BillingRecord) => void;
};

const resourceActions: Record<ResourceKey, string[]> = {
  subscriptions: ["change_plan", "pause", "resume", "cancel", "delete"],
  plans: ["edit", "delete"],
  customers: ["edit", "delete"],
  invoices: ["mark_paid", "void"],
  transactions: ["retry"],
  dunning: ["retry", "schedule_retry"],
  coupons: ["edit", "delete"],
};

const actionLabels: Record<string, string> = {
  change_plan: "Change plan",
  pause: "Pause subscription",
  resume: "Resume subscription",
  cancel: "Cancel subscription",
  mark_paid: "Mark as paid",
  void: "Void invoice",
  retry: "Retry payment",
  schedule_retry: "Schedule retry",
  edit: "Edit details",
  delete: "Delete",
};

const filterOptions: Partial<Record<ResourceKey, { value: string; label: string }[]>> = {
  subscriptions: [
    { value: "", label: "All subscriptions" },
    { value: "active", label: "Active" },
    { value: "trialing", label: "Trialing" },
    { value: "past_due", label: "Past due" },
    { value: "paused", label: "Paused" },
    { value: "canceled", label: "Canceled" },
  ],
  invoices: [
    { value: "", label: "All invoices" },
    { value: "paid", label: "Paid" },
    { value: "open", label: "Open" },
    { value: "void", label: "Void" },
  ],
  transactions: [
    { value: "", label: "All transactions" },
    { value: "succeeded", label: "Succeeded" },
    { value: "failed", label: "Failed" },
  ],
  dunning: [
    { value: "", label: "All cases" },
    { value: "open", label: "Open" },
    { value: "retry_scheduled", label: "Retry scheduled" },
    { value: "recovered", label: "Recovered" },
    { value: "exhausted", label: "Exhausted" },
  ],
  customers: [
    { value: "", label: "All customers" },
    { value: "active", label: "Active" },
    { value: "at_risk", label: "At risk" },
  ],
  coupons: [
    { value: "", label: "All coupons" },
    { value: "active", label: "Active" },
    { value: "expired", label: "Expired" },
  ],
};

function formatMoney(cents: number, fractionDigits = 2) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(cents / 100);
}

function formatDate(value: unknown) {
  if (!value) return "—";
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

function Avatar({ name, tone = "blue" }: { name: string; tone?: string }) {
  const tones = ["blue", "peach", "lilac", "mint", "gold"];
  const color = tones[name.length % tones.length] ?? tone;
  return <span className={`avatar avatar-${color}`}>{initials(name)}</span>;
}

export function StatusPill({ status }: { status: string }) {
  const normalized = String(status ?? "unknown").replaceAll("_", " ");
  return (
    <span className={`status-pill status-${status}`}>
      <span className="status-dot" />
      {normalized.charAt(0).toUpperCase() + normalized.slice(1)}
    </span>
  );
}

function CustomerIdentity({ customer }: { customer: unknown }) {
  const name = relatedName(customer);
  return (
    <div className="identity-cell">
      <Avatar name={name} />
      <div>
        <strong>{name}</strong>
        <small>{relatedCompany(customer)}</small>
      </div>
    </div>
  );
}

function Menu({
  record,
  resource,
  onEdit,
  onAction,
}: {
  record: BillingRecord;
  resource: ResourceKey;
  onEdit: Props["onEdit"];
  onAction: Props["onAction"];
}) {
  const [open, setOpen] = useState(false);
  const actions = resourceActions[resource] ?? [];
  return (
    <div className="row-menu-wrap">
      <button
        className="icon-button row-menu-trigger"
        type="button"
        aria-label={`Actions for ${String(record._id)}`}
        aria-expanded={open}
        onClick={(event) => {
          event.stopPropagation();
          setOpen((value) => !value);
        }}
      >
        <Ellipsis size={17} />
      </button>
      {open && (
        <div className="row-menu">
          {actions.map((action) => {
            const disabled =
              (action === "pause" && record.status === "paused") ||
              (action === "resume" && record.status === "active") ||
              (action === "cancel" && record.status === "canceled") ||
              (action === "mark_paid" && record.status !== "open") ||
              (action === "void" && record.status !== "open") ||
              (action === "retry" &&
                ((resource === "transactions" && record.status !== "failed") ||
                  (resource === "dunning" && record.status === "recovered"))) ||
              (action === "schedule_retry" && record.status === "recovered");
            return (
              <button
                type="button"
                key={action}
                disabled={disabled}
                className={action === "cancel" || action === "void" || action === "delete" ? "danger" : ""}
                onClick={(event) => {
                  event.stopPropagation();
                  setOpen(false);
                  if (action === "edit" || action === "change_plan") onEdit(record);
                  else onAction(record, action);
                }}
              >
                {actionLabels[action]}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function PlanCards({
  records,
  onCreate,
  onEdit,
  onAction,
}: Pick<Props, "records" | "onCreate" | "onEdit" | "onAction">) {
  return (
    <>
      <div className="plan-intro-row">
        <div className="inline-note">
          <Sparkles size={15} />
          <span>Plans are stored locally in your demo workspace.</span>
        </div>
        <button className="button button-primary" type="button" onClick={onCreate}>
          <Plus size={16} />
          Create plan
        </button>
      </div>
      {records.length === 0 ? (
        <EmptyState title="No plans yet" body="Create your first plan to start building subscriptions." />
      ) : (
        <div className="plan-card-grid">
          {records.map((item) => {
            const plan = item as PlanRecord;
            return (
              <article className="plan-card" key={plan._id}>
                <div className="plan-card-top">
                  <span className="plan-icon" style={{ backgroundColor: `${plan.color}18`, color: plan.color }}>
                    <Sparkles size={18} />
                  </span>
                  <Menu record={item} resource="plans" onEdit={onEdit} onAction={onAction} />
                </div>
                <p className="plan-code">{plan.code}</p>
                <h3>{plan.name}</h3>
                <p className="plan-description">{plan.description}</p>
                <div className="plan-price">
                  <strong>{formatMoney(plan.amount, 0)}</strong>
                  <span> / {plan.interval}</span>
                </div>
                <div className="plan-features">
                  {(plan.features ?? []).slice(0, 4).map((feature) => (
                    <div className="feature-row" key={feature}>
                      <span className="feature-check">✓</span>
                      {feature}
                    </div>
                  ))}
                </div>
                <div className="plan-card-footer">
                  <StatusPill status={plan.active ? "active" : "canceled"} />
                  <button className="text-button" type="button" onClick={() => onEdit(item)}>
                    Edit plan <ExternalLink size={13} />
                  </button>
                </div>
              </article>
            );
          })}
          <button className="plan-add-card" type="button" onClick={onCreate}>
            <span className="plan-add-icon"><Plus size={20} /></span>
            <strong>Create a new plan</strong>
            <small>Set a price and define what is included.</small>
          </button>
        </div>
      )}
    </>
  );
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="empty-state">
      <span className="empty-icon"><FileText size={22} /></span>
      <strong>{title}</strong>
      <p>{body}</p>
    </div>
  );
}

function TableRows({
  resource,
  records,
  onEdit,
  onAction,
  onDetails,
}: Pick<Props, "resource" | "records" | "onEdit" | "onAction" | "onDetails">) {
  return (
    <tbody>
      {records.map((record) => {
        const id = String(record._id);
        if (resource === "subscriptions") {
          const item = record as SubscriptionRecord;
          return (
            <tr key={id}>
              <td><CustomerIdentity customer={item.customer} /></td>
              <td>
                <div className="stacked-cell">
                  <strong>{relatedCode(item.plan)}</strong>
                  <small>{item.subscriptionId}</small>
                </div>
              </td>
              <td className="numeric-cell">{item.seats}</td>
              <td className="numeric-cell amount-cell">
                <strong>{formatMoney(item.amount, 0)}</strong>
                <small>/ {item.interval}</small>
              </td>
              <td>{formatDate(item.nextBillingAt)}</td>
              <td><StatusPill status={item.status} /></td>
              <td className="action-cell"><Menu record={record} resource={resource} onEdit={onEdit} onAction={onAction} /></td>
            </tr>
          );
        }
        if (resource === "customers") {
          const item = record as CustomerRecord;
          return (
            <tr key={id}>
              <td><CustomerIdentity customer={item} /></td>
              <td className="mono-cell">{item.customerId}</td>
              <td>{item.location}</td>
              <td><StatusPill status={item.status} /></td>
              <td className="action-cell"><Menu record={record} resource={resource} onEdit={onEdit} onAction={onAction} /></td>
            </tr>
          );
        }
        if (resource === "invoices") {
          const item = record as InvoiceRecord;
          return (
            <tr key={id} className="clickable-row" onClick={() => onDetails(record)}>
              <td>
                <div className="stacked-cell">
                  <strong className="linkish">{item.invoiceNumber}</strong>
                  <small>{item.lineItems?.[0]?.description ?? "Subscription invoice"}</small>
                </div>
              </td>
              <td><CustomerIdentity customer={item.customer} /></td>
              <td>{formatDate(item.issuedAt)}</td>
              <td>{formatDate(item.dueAt)}</td>
              <td className="numeric-cell"><strong>{formatMoney(item.total)}</strong></td>
              <td><StatusPill status={item.status} /></td>
              <td className="action-cell" onClick={(event) => event.stopPropagation()}>
                <Menu record={record} resource={resource} onEdit={onEdit} onAction={onAction} />
              </td>
            </tr>
          );
        }
        if (resource === "transactions") {
          const item = record as TransactionRecord;
          return (
            <tr key={id}>
              <td>
                <div className="stacked-cell">
                  <strong className="mono-cell">{item.transactionId}</strong>
                  <small>{typeof item.invoice === "object" ? item.invoice.invoiceNumber : "Billing attempt"}</small>
                </div>
              </td>
              <td><CustomerIdentity customer={item.customer} /></td>
              <td>{formatDate(item.processedAt)}</td>
              <td className="numeric-cell"><strong>{formatMoney(item.amount)}</strong></td>
              <td className="muted-cell">{item.method}</td>
              <td className="numeric-cell">#{item.attempt}</td>
              <td><StatusPill status={item.status} /></td>
              <td className="action-cell"><Menu record={record} resource={resource} onEdit={onEdit} onAction={onAction} /></td>
            </tr>
          );
        }
        if (resource === "dunning") {
          const item = record as DunningRecord;
          return (
            <tr key={id}>
              <td><CustomerIdentity customer={item.customer} /></td>
              <td>
                <div className="stacked-cell">
                  <strong>{typeof item.invoice === "object" ? item.invoice.invoiceNumber : "Invoice"}</strong>
                  <small>{item.caseId}</small>
                </div>
              </td>
              <td>
                <div className="stacked-cell">
                  <strong>{item.reason}</strong>
                  <small>{item.attemptCount} attempt{item.attemptCount === 1 ? "" : "s"} made</small>
                </div>
              </td>
              <td>{item.nextRetryAt ? formatDate(item.nextRetryAt) : "—"}</td>
              <td><StatusPill status={item.status} /></td>
              <td className="action-cell"><Menu record={record} resource={resource} onEdit={onEdit} onAction={onAction} /></td>
            </tr>
          );
        }
        if (resource === "coupons") {
          const item = record as CouponRecord;
          return (
            <tr key={id}>
              <td>
                <div className="coupon-code"><span className="coupon-icon">%</span><strong>{item.code}</strong></div>
              </td>
              <td>{item.description}</td>
              <td className="numeric-cell"><strong>{item.type === "percent" ? `${item.value}%` : formatMoney(item.value, 0)}</strong></td>
              <td className="numeric-cell">{item.redemptions.toLocaleString()}</td>
              <td>{formatDate(item.expiresAt)}</td>
              <td><StatusPill status={item.status} /></td>
              <td className="action-cell"><Menu record={record} resource={resource} onEdit={onEdit} onAction={onAction} /></td>
            </tr>
          );
        }
        return null;
      })}
    </tbody>
  );
}

function TableHead({ resource }: { resource: ResourceKey }) {
  const labels: Record<ResourceKey, string[]> = {
    subscriptions: ["Customer", "Plan", "Seats", "Recurring", "Next billing", "Status", ""],
    plans: [],
    customers: ["Customer", "Customer ID", "Location", "Status", ""],
    invoices: ["Invoice", "Customer", "Issued", "Due date", "Total", "Status", ""],
    transactions: ["Transaction", "Customer", "Date", "Amount", "Payment method", "Attempt", "Status", ""],
    dunning: ["Customer", "Invoice", "Failure reason", "Next retry", "Status", ""],
    coupons: ["Coupon", "Description", "Discount", "Redemptions", "Expires", "Status", ""],
  };
  return (
    <thead>
      <tr>
        {labels[resource].map((label, index) => (
          <th key={`${label}-${index}`} className={["Seats", "Recurring", "Total", "Amount", "Attempt", "Discount", "Redemptions"].includes(label) ? "numeric-cell" : ""}>
            {label || <span className="sr-only">Actions</span>}
            {label === "Customer" && <ArrowDown size={12} />}
          </th>
        ))}
      </tr>
    </thead>
  );
}

export function ResourceWorkspace(props: Props) {
  const {
    resource,
    records,
    page,
    pageSize,
    total,
    query,
    status,
    loading,
    onQueryChange,
    onStatusChange,
    onPageChange,
    onCreate,
    onEdit,
    onAction,
    onDetails,
  } = props;
  const meta = sectionMeta[resource];
  const options = filterOptions[resource] ?? [];
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);
  const noun = resource === "plans" ? "plans" : meta.title.toLowerCase();

  if (resource === "plans") {
    return (
      <section className="workspace">
        <div className="workspace-heading">
          <div>
            <p className="eyebrow">{resource === "plans" ? "PRODUCT CATALOG" : "BILLING"}</p>
            <h1>{meta.title}</h1>
            <p>{meta.description}</p>
          </div>
          <div className="heading-actions">
            <button className="button button-secondary" type="button">
              <CircleHelp size={15} /> How pricing works
            </button>
          </div>
        </div>
        <PlanCards records={records} onCreate={onCreate} onEdit={onEdit} onAction={onAction} />
      </section>
    );
  }

  return (
    <section className="workspace">
      <div className="workspace-heading">
        <div>
          <p className="eyebrow">{resource === "customers" || resource === "coupons" ? "CUSTOMER SUCCESS" : "BILLING"}</p>
          <h1>{meta.title}</h1>
          <p>{meta.description}</p>
        </div>
        <div className="heading-actions">
          <button className="button button-secondary" type="button">
            <Clock3 size={15} />
            Last 30 days
            <ChevronDown size={14} />
          </button>
          <button className="button button-primary" type="button" onClick={onCreate}>
            <Plus size={16} />
            {resource === "subscriptions" ? "Create subscription" : `New ${resource === "customers" ? "customer" : resource === "invoices" ? "invoice" : resource === "coupons" ? "coupon" : resource === "dunning" ? "retry" : resource === "transactions" ? "payment" : "record"}`}
          </button>
        </div>
      </div>
      <div className="workspace-summary">
        {resource === "subscriptions" && (
          <>
            <MiniStat label="Total subscriptions" value={total.toLocaleString()} />
            <MiniStat label="Active" value={records.filter((item) => item.status === "active").length.toLocaleString()} accent="green" />
            <MiniStat label="Trials" value={records.filter((item) => item.status === "trialing").length.toLocaleString()} accent="purple" />
            <MiniStat label="Past due" value={records.filter((item) => item.status === "past_due").length.toLocaleString()} accent="orange" />
          </>
        )}
        {resource === "invoices" && (
          <>
            <MiniStat label="Total invoices" value={total.toLocaleString()} />
            <MiniStat label="Paid" value={records.filter((item) => item.status === "paid").length.toLocaleString()} accent="green" />
            <MiniStat label="Awaiting payment" value={records.filter((item) => item.status === "open").length.toLocaleString()} accent="orange" />
            <MiniStat label="Voided" value={records.filter((item) => item.status === "void").length.toLocaleString()} />
          </>
        )}
        {resource === "transactions" && (
          <>
            <MiniStat label="Payment attempts" value={total.toLocaleString()} />
            <MiniStat label="Succeeded" value={records.filter((item) => item.status === "succeeded").length.toLocaleString()} accent="green" />
            <MiniStat label="Failed" value={records.filter((item) => item.status === "failed").length.toLocaleString()} accent="orange" />
            <MiniStat label="Demo mode" value="Simulation only" accent="purple" />
          </>
        )}
        {resource === "dunning" && (
          <>
            <MiniStat label="Open cases" value={records.filter((item) => ["open", "retry_scheduled"].includes(String(item.status))).length.toLocaleString()} accent="orange" />
            <MiniStat label="Retry scheduled" value={records.filter((item) => item.status === "retry_scheduled").length.toLocaleString()} accent="blue" />
            <MiniStat label="Recovered" value={records.filter((item) => item.status === "recovered").length.toLocaleString()} accent="green" />
            <MiniStat label="Demo actions" value="No real charges" accent="purple" />
          </>
        )}
        {resource === "customers" && (
          <>
            <MiniStat label="Total customers" value={total.toLocaleString()} />
            <MiniStat label="Active" value={records.filter((item) => item.status === "active").length.toLocaleString()} accent="green" />
            <MiniStat label="At risk" value={records.filter((item) => item.status === "at_risk").length.toLocaleString()} accent="orange" />
            <MiniStat label="Workspace" value="Local demo" accent="purple" />
          </>
        )}
        {resource === "coupons" && (
          <>
            <MiniStat label="Coupons" value={total.toLocaleString()} />
            <MiniStat label="Active" value={records.filter((item) => item.status === "active").length.toLocaleString()} accent="green" />
            <MiniStat label="Expired" value={records.filter((item) => item.status === "expired").length.toLocaleString()} />
            <MiniStat label="Redemptions" value={records.reduce((sum, item) => sum + Number(item.redemptions ?? 0), 0).toLocaleString()} accent="purple" />
          </>
        )}
      </div>
      <div className="table-panel panel">
        <div className="table-toolbar">
          <div className="table-toolbar-left">
            <label className="search-field">
              <Search size={16} />
              <input
                value={query}
                onChange={(event) => onQueryChange(event.target.value)}
                placeholder={`Search ${resource}…`}
                aria-label={`Search ${resource}`}
              />
              <kbd>⌘ K</kbd>
            </label>
            {options.length > 0 && (
              <label className="select-filter">
                <Filter size={14} />
                <select
                  aria-label="Filter by status"
                  value={status}
                  onChange={(event) => onStatusChange(event.target.value)}
                >
                  {options.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
                <ChevronDown size={13} />
              </label>
            )}
          </div>
          <div className="table-toolbar-right">
            <span className="demo-caption"><span /> Demo data</span>
            <button className="icon-button table-filter-button" type="button" aria-label="More filters">
              <Filter size={15} />
            </button>
          </div>
        </div>
        {loading ? (
          <div className="table-loading" role="status">
            <span className="spinner" />
            Loading {noun}…
          </div>
        ) : records.length === 0 ? (
          <EmptyState
            title={query || status ? "No matches found" : `No ${noun} yet`}
            body={query || status ? "Try a different search or clear the filters." : "Create your first record to get started."}
          />
        ) : (
          <div className="table-scroll">
            <table className={`data-table table-${resource}`}>
              <TableHead resource={resource} />
              <TableRows
                resource={resource}
                records={records}
                onEdit={onEdit}
                onAction={onAction}
                onDetails={onDetails}
              />
            </table>
          </div>
        )}
        <div className="table-footer">
          <span>Showing <strong>{start}–{end}</strong> of <strong>{total}</strong> {noun}</span>
          <div className="pagination">
            <button className="icon-button" disabled={page <= 1} type="button" aria-label="Previous page" onClick={() => onPageChange(page - 1)}>
              <ArrowLeft size={15} />
            </button>
            <span>Page <strong>{page}</strong> of <strong>{Math.max(1, Math.ceil(total / pageSize))}</strong></span>
            <button className="icon-button" disabled={end >= total} type="button" aria-label="Next page" onClick={() => onPageChange(page + 1)}>
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </div>
      <div className="workspace-footnote">
        <span><Sparkles size={13} /> All payment actions are simulated locally.</span>
        <button className="text-button" type="button">View API docs <ExternalLink size={12} /></button>
      </div>
    </section>
  );
}

function MiniStat({
  label,
  value,
  accent = "blue",
}: {
  label: string;
  value: string;
  accent?: string;
}) {
  return (
    <div className={`mini-stat mini-stat-${accent}`}>
      <div className="mini-stat-icon"><span /></div>
      <div>
        <small>{label}</small>
        <strong>{value}</strong>
      </div>
    </div>
  );
}

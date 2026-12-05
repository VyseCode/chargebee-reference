"use client";

import {
  Activity,
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  Bell,
  CalendarDays,
  ChartNoAxesCombined,
  Check,
  ChevronDown,
  CircleDollarSign,
  CircleHelp,
  CreditCard,
  LayoutDashboard,
  LoaderCircle,
  Menu,
  Package,
  PanelLeft,
  Plus,
  ReceiptText,
  RotateCcw,
  Search,
  Settings2,
  Sparkles,
  TicketPercent,
  UsersRound,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { RecordDialog } from "@/components/RecordDialog";
import { PlanMix, RevenueChart } from "@/components/RevenueChart";
import { ResourceWorkspace, StatusPill } from "@/components/ResourceWorkspace";
import {
  BillingRecord,
  CustomerRecord,
  InvoiceRecord,
  OverviewData,
  PlanRecord,
  ResourceKey,
  Section,
  SubscriptionRecord,
  relatedName,
  recordId,
  sectionMeta,
} from "@/lib/types";

type ListResult = {
  items: BillingRecord[];
  total: number;
  page: number;
  pageSize: number;
};

type DialogState = {
  resource: ResourceKey;
  mode: "create" | "edit" | "change_plan";
  record?: BillingRecord;
};

const pageSize = 8;

async function requestJson<T>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  const data = (await response.json()) as T & { error?: string };
  if (!response.ok) {
    throw new Error(data.error ?? "The request could not be completed.");
  }
  return data;
}

function formatMoney(cents: number, compact = false) {
  const dollars = cents / 100;
  if (compact && dollars >= 1_000_000) {
    return `$${(dollars / 1_000_000).toFixed(1)}m`;
  }
  if (compact && dollars >= 10_000) {
    return `$${(dollars / 1_000).toFixed(1)}k`;
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(dollars);
}

function formatShortDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(date);
}

function MetricCard({
  label,
  value,
  detail,
  icon,
  tint,
  positive,
}: {
  label: string;
  value: string;
  detail: string;
  icon: React.ReactNode;
  tint: string;
  positive?: boolean;
}) {
  return (
    <article className="metric-card panel">
      <div className={`metric-icon metric-icon-${tint}`}>{icon}</div>
      <div className="metric-label-row">
        <span>{label}</span>
        <button className="metric-info" type="button" aria-label={`${label} information`}>i</button>
      </div>
      <strong className="metric-value">{value}</strong>
      <div className="metric-detail">
        <span className={positive ? "trend-positive" : "trend-neutral"}>
          {positive ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
          {detail.split(" ")[0]}
        </span>
        <span>{detail.split(" ").slice(1).join(" ")}</span>
      </div>
    </article>
  );
}

function OverviewWorkspace({
  overview,
  onNavigate,
}: {
  overview: OverviewData;
  onNavigate: (section: Section) => void;
}) {
  const metrics = overview.metrics;
  const recent = overview.recentTransactions.slice(0, 5);
  return (
    <section className="workspace dashboard-workspace">
      <div className="workspace-heading dashboard-heading">
        <div>
          <p className="eyebrow">OVERVIEW · BILLING WORKSPACE</p>
          <h1>Good afternoon, Alex <span className="wave">✦</span></h1>
          <p>Here&apos;s what&apos;s happening with your recurring revenue.</p>
        </div>
        <div className="heading-actions">
          <button className="button button-secondary" type="button">
            <CalendarDays size={15} />
            Last 30 days
            <ChevronDown size={14} />
          </button>
          <button className="button button-primary" type="button" onClick={() => onNavigate("subscriptions")}>
            <Plus size={16} />
            New subscription
          </button>
        </div>
      </div>
      <div className="metric-grid">
        <MetricCard
          label="Monthly recurring revenue"
          value={formatMoney(metrics.mrr, true)}
          detail="+8.4% vs last month"
          icon={<CircleDollarSign size={19} />}
          tint="blue"
          positive
        />
        <MetricCard
          label="Active subscriptions"
          value={metrics.activeSubscriptions.toLocaleString()}
          detail="+5.2% vs last month"
          icon={<CreditCard size={19} />}
          tint="green"
          positive
        />
        <MetricCard
          label="Collected revenue"
          value={formatMoney(metrics.collectedRevenue, true)}
          detail="+12.6% vs last month"
          icon={<Activity size={19} />}
          tint="purple"
          positive
        />
        <MetricCard
          label="Customers"
          value={metrics.totalCustomers.toLocaleString()}
          detail="+3.1% vs last month"
          icon={<UsersRound size={19} />}
          tint="orange"
          positive
        />
      </div>
      {(metrics.dunningCases > 0 || metrics.outstandingInvoices > 0) && (
        <div className="attention-banner">
          <span className="attention-icon"><RotateCcw size={17} /></span>
          <div>
            <strong>{metrics.dunningCases} payments need attention</strong>
            <p>{metrics.outstandingInvoices} open invoices · Review your retry queue to keep revenue on track.</p>
          </div>
          <button className="text-button" type="button" onClick={() => onNavigate("dunning")}>
            Review dunning <ArrowUpRight size={14} />
          </button>
        </div>
      )}
      <div className="dashboard-chart-grid">
        <RevenueChart
          points={overview.mrrTrend}
          title="MRR trend"
          detail="Monthly recurring revenue · Demo trend"
        />
        <PlanMix items={overview.mrrByPlan} />
      </div>
      <div className="dashboard-lower-grid">
        <section className="panel recent-panel">
          <div className="panel-heading">
            <div>
              <h2>Recent payments</h2>
              <p>Latest successful demo transactions</p>
            </div>
            <button className="text-button" type="button" onClick={() => onNavigate("transactions")}>
              View transactions <ArrowUpRight size={13} />
            </button>
          </div>
          {recent.length === 0 ? (
            <div className="chart-empty">Successful payment activity will show here.</div>
          ) : (
            <div className="recent-list">
              {recent.map((transaction) => (
                <div className="recent-row" key={transaction._id}>
                  <span className="recent-check"><Check size={14} /></span>
                  <div className="recent-customer">
                    <strong>{relatedName(transaction.customer)}</strong>
                    <small>{transaction.transactionId}</small>
                  </div>
                  <div className="recent-amount">
                    <strong>{formatMoney(transaction.amount)}</strong>
                    <small>{formatShortDate(transaction.processedAt)}</small>
                  </div>
                  <StatusPill status={transaction.status} />
                </div>
              ))}
            </div>
          )}
        </section>
        <section className="panel quick-actions-panel">
          <div className="panel-heading">
            <div>
              <h2>Quick actions</h2>
              <p>Common billing workflows</p>
            </div>
            <span className="quick-spark"><Sparkles size={16} /></span>
          </div>
          <button className="quick-action" type="button" onClick={() => onNavigate("subscriptions")}>
            <span className="quick-icon quick-icon-blue"><CreditCard size={17} /></span>
            <span><strong>Create subscription</strong><small>Start a new recurring plan</small></span>
            <ArrowUpRight size={14} />
          </button>
          <button className="quick-action" type="button" onClick={() => onNavigate("invoices")}>
            <span className="quick-icon quick-icon-purple"><ReceiptText size={17} /></span>
            <span><strong>Draft an invoice</strong><small>Send a one-time invoice</small></span>
            <ArrowUpRight size={14} />
          </button>
          <button className="quick-action" type="button" onClick={() => onNavigate("customers")}>
            <span className="quick-icon quick-icon-green"><UsersRound size={17} /></span>
            <span><strong>Add a customer</strong><small>Keep your customer list current</small></span>
            <ArrowUpRight size={14} />
          </button>
          <div className="local-note">
            <span className="local-note-dot" />
            Local demo · Actions are simulated
          </div>
        </section>
      </div>
    </section>
  );
}

function AnalyticsWorkspace({ overview }: { overview: OverviewData }) {
  const metrics = overview.metrics;
  return (
    <section className="workspace analytics-workspace">
      <div className="workspace-heading">
        <div>
          <p className="eyebrow">REPORTS · REVENUE</p>
          <h1>Revenue analytics</h1>
          <p>Understand the shape of your recurring revenue and collections.</p>
        </div>
        <div className="heading-actions">
          <button className="button button-secondary" type="button">
            <CalendarDays size={15} /> Last 6 months <ChevronDown size={14} />
          </button>
          <button className="button button-secondary" type="button">
            <Settings2 size={15} /> Customize report
          </button>
        </div>
      </div>
      <div className="analytics-metric-grid">
        <MetricCard label="Monthly recurring revenue" value={formatMoney(metrics.mrr, true)} detail="+8.4% vs prior period" icon={<CircleDollarSign size={19} />} tint="blue" positive />
        <MetricCard label="Collected revenue" value={formatMoney(metrics.collectedRevenue, true)} detail="+12.6% vs prior period" icon={<Activity size={19} />} tint="purple" positive />
        <MetricCard label="Outstanding" value={formatMoney(metrics.outstandingAmount, true)} detail={`${metrics.outstandingInvoices} open invoices`} icon={<ReceiptText size={19} />} tint="orange" />
      </div>
      <div className="analytics-chart-grid">
        <RevenueChart points={overview.mrrTrend} title="MRR trend" detail="Illustrative six-month trend based on current subscriptions" />
        <RevenueChart points={overview.revenueTrend} title="Revenue collected" detail="Successful demo transactions by month" color="#36a48c" />
      </div>
      <div className="analytics-bottom-grid">
        <PlanMix items={overview.mrrByPlan} />
        <section className="panel breakdown-panel">
          <div className="panel-heading">
            <div>
              <h2>Billing health</h2>
              <p>Current state of your workspace</p>
            </div>
            <span className="health-icon"><Activity size={17} /></span>
          </div>
          <div className="health-row">
            <span>Active subscriptions</span>
            <strong>{metrics.activeSubscriptions}</strong>
          </div>
          <div className="health-row">
            <span>Customers</span>
            <strong>{metrics.totalCustomers}</strong>
          </div>
          <div className="health-row">
            <span>Failed attempts</span>
            <strong className={metrics.failedPayments > 0 ? "health-warn" : ""}>{metrics.failedPayments}</strong>
          </div>
          <div className="health-row">
            <span>Open dunning cases</span>
            <strong>{metrics.dunningCases}</strong>
          </div>
          <div className="health-footnote">
            <span className="status-dot" />
            All figures are fictional local demo data.
          </div>
        </section>
      </div>
    </section>
  );
}

function Sidebar({
  section,
  onNavigate,
  dunningCount,
}: {
  section: Section;
  onNavigate: (section: Section) => void;
  dunningCount: number;
}) {
  const navGroups: {
    label: string;
    items: { id: Section; label: string; icon: LucideIcon; count?: number }[];
  }[] = [
    {
      label: "WORKSPACE",
      items: [
        { id: "overview" as const, label: "Overview", icon: LayoutDashboard },
        { id: "analytics" as const, label: "Analytics", icon: ChartNoAxesCombined },
      ],
    },
    {
      label: "BILLING",
      items: [
        { id: "subscriptions" as const, label: "Subscriptions", icon: CreditCard },
        { id: "plans" as const, label: "Plans & add-ons", icon: Package },
        { id: "invoices" as const, label: "Invoices", icon: ReceiptText },
        { id: "transactions" as const, label: "Transactions", icon: ArrowLeftRight },
        { id: "dunning" as const, label: "Dunning", icon: RotateCcw, count: dunningCount },
      ],
    },
    {
      label: "CUSTOMERS",
      items: [
        { id: "customers" as const, label: "Customers", icon: UsersRound },
        { id: "coupons" as const, label: "Coupons", icon: TicketPercent },
      ],
    },
  ];

  return (
    <aside className="sidebar">
      <div className="brand-row">
        <span className="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 34 34" fill="none">
            <path d="M17 3.8 30 11v12L17 30.2 4 23V11L17 3.8Z" stroke="currentColor" strokeWidth="2" />
            <path d="m10.5 17 4.1 4.1 8.9-9" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <span className="brand-name">morrow<span>.</span></span>
        <button className="icon-button sidebar-collapse" type="button" aria-label="Collapse navigation">
          <PanelLeft size={17} />
        </button>
      </div>
      <button className="workspace-switcher" type="button">
        <span className="workspace-avatar">O</span>
        <span className="workspace-switcher-copy">
          <small>WORKSPACE</small>
          <strong>Orbit Labs</strong>
        </span>
        <ChevronDown size={15} />
      </button>
      <nav className="primary-nav" aria-label="Main navigation">
        {navGroups.map((group) => (
          <div className="nav-group" key={group.label}>
            <p className="nav-label">{group.label}</p>
            {group.items.map(({ id, label, icon: Icon, count }) => (
              <button
                type="button"
                key={id}
                className={`nav-item ${section === id ? "nav-item-active" : ""}`}
                onClick={() => onNavigate(id)}
              >
                <Icon size={17} strokeWidth={section === id ? 2.2 : 1.8} />
                <span>{label}</span>
                {count ? <small className="nav-count">{count}</small> : null}
              </button>
            ))}
          </div>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <div className="sandbox-card">
          <div className="sandbox-card-icon"><Sparkles size={15} /></div>
          <div>
            <strong>Sandbox mode</strong>
            <p>Payments are simulated.</p>
          </div>
          <span className="sandbox-status" />
        </div>
        <button className="nav-item support-link" type="button">
          <CircleHelp size={17} />
          <span>Help & support</span>
          <span className="support-shortcut">?</span>
        </button>
        <button className="profile-button" type="button">
          <span className="profile-avatar">AC</span>
          <span><strong>Alex Carter</strong><small>Administrator</small></span>
          <ChevronDown size={14} />
        </button>
      </div>
    </aside>
  );
}

export function BillingConsole() {
  const [section, setSection] = useState<Section>("overview");
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState("");
  const [records, setRecords] = useState<BillingRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [listError, setListError] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [referenceKey, setReferenceKey] = useState(0);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [plans, setPlans] = useState<PlanRecord[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionRecord[]>([]);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceRecord | null>(null);
  const [toast, setToast] = useState("");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const resource = sectionMeta[section].resource;
  const title = sectionMeta[section].title;

  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    setOverviewError("");
    try {
      const data = await requestJson<OverviewData>("/api/overview");
      setOverview(data);
    } catch (error) {
      setOverviewError(error instanceof Error ? error.message : "Could not load billing data.");
    } finally {
      setOverviewLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadOverview(), 0);
    return () => window.clearTimeout(timer);
  }, [loadOverview, refreshKey]);

  useEffect(() => {
    if (!resource) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setListError("");
      try {
        const params = new URLSearchParams({
          page: String(page),
          pageSize: String(pageSize),
        });
        if (query.trim()) params.set("q", query.trim());
        if (status) params.set("status", status);
        const result = await requestJson<ListResult>(
          `/api/${resource}?${params.toString()}`,
          { signal: controller.signal },
        );
        setRecords(result.items);
        setTotal(result.total);
      } catch (error) {
        if (!controller.signal.aborted) {
          setListError(error instanceof Error ? error.message : "Could not load records.");
          setRecords([]);
          setTotal(0);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 140);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [page, query, refreshKey, resource, status]);

  useEffect(() => {
    let active = true;
    const loadReferences = async () => {
      try {
        const [customerResult, planResult, subscriptionResult] = await Promise.all([
          requestJson<ListResult>("/api/customers?pageSize=50"),
          requestJson<ListResult>("/api/plans?pageSize=50"),
          requestJson<ListResult>("/api/subscriptions?pageSize=50"),
        ]);
        if (!active) return;
        setCustomers(customerResult.items as CustomerRecord[]);
        setPlans(planResult.items as PlanRecord[]);
        setSubscriptions(subscriptionResult.items as SubscriptionRecord[]);
      } catch {
        // The active view presents the database error with a retry affordance.
      }
    };
    void loadReferences();
    return () => {
      active = false;
    };
  }, [referenceKey, refreshKey]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 3400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const navigate = (next: Section) => {
    setSection(next);
    setQuery("");
    setStatus("");
    setPage(1);
    setMobileNavOpen(false);
  };

  const refresh = () => {
    setRefreshKey((value) => value + 1);
    setReferenceKey((value) => value + 1);
  };

  const handleCreate = () => {
    if (section === "dunning") {
      const firstCase = records.find((item) => ["open", "retry_scheduled"].includes(String(item.status)));
      if (firstCase) {
        void runAction(firstCase, "schedule_retry", "dunning");
      } else {
        setToast("There are no open dunning cases to schedule.");
      }
      return;
    }
    if (section === "transactions") {
      setToast("Payment records are created by invoice and retry simulations.");
      return;
    }
    if (resource) setDialog({ resource, mode: "create" });
  };

  const handleEdit = (record: BillingRecord) => {
    if (resource === "subscriptions") {
      setDialog({ resource, mode: "change_plan", record });
      return;
    }
    if (resource) setDialog({ resource, mode: "edit", record });
  };

  const runAction = async (
    record: BillingRecord,
    action: string,
    overrideResource?: ResourceKey,
  ) => {
    const actionResource = overrideResource ?? resource;
    if (!actionResource) return;
    if (["cancel", "void", "delete"].includes(action)) {
      const description =
        action === "cancel"
          ? "Cancel this subscription? This demo change can be resumed later."
          : action === "void"
            ? "Void this invoice? This demo change cannot be reversed."
            : "Delete this record?";
      if (!window.confirm(description)) return;
    }
    const id = recordId(record);
    try {
      if (action === "delete") {
        await requestJson(`/api/${actionResource}/${id}`, { method: "DELETE" });
        setToast("Record removed from this demo workspace.");
      } else {
        await requestJson(`/api/${actionResource}/${id}`, {
          method: "PATCH",
          body: JSON.stringify({ action }),
        });
        const successText: Record<string, string> = {
          pause: "Subscription paused.",
          resume: "Subscription resumed.",
          cancel: "Subscription canceled.",
          retry: "Payment retry simulated successfully. The invoice is marked paid.",
          schedule_retry: "A retry has been scheduled for tomorrow.",
          mark_paid: "Invoice marked paid in demo mode.",
          void: "Invoice voided in demo mode.",
        };
        setToast(successText[action] ?? "Billing record updated.");
      }
      if (selectedInvoice?._id === id) setSelectedInvoice(null);
      refresh();
    } catch (error) {
      setToast(error instanceof Error ? error.message : "That action could not be completed.");
    }
  };

  const handleWorkspaceAction = (record: BillingRecord, action: string) => {
    void runAction(record, action);
  };

  const handleDialogSubmit = async (payload: Record<string, unknown>) => {
    if (!dialog) return "The form was closed.";
    const id = dialog.record ? recordId(dialog.record) : "";
    const path = `/api/${dialog.resource}${dialog.mode === "create" ? "" : `/${id}`}`;
    try {
      await requestJson(path, {
        method: dialog.mode === "create" ? "POST" : "PATCH",
        body: JSON.stringify(payload),
      });
      const successText =
        dialog.mode === "change_plan"
          ? "Subscription plan updated."
          : dialog.mode === "edit"
            ? "Changes saved."
            : `${sectionMeta[dialog.resource].title.replace(/s$/, "")} created.`;
      setDialog(null);
      setToast(successText);
      setPage(1);
      refresh();
      return undefined;
    } catch (error) {
      return error instanceof Error ? error.message : "The record could not be saved.";
    }
  };

  const handleInvoiceDetails = (record: BillingRecord) => {
    setSelectedInvoice(record as InvoiceRecord);
  };

  const handleSearch = (value: string) => {
    setQuery(value);
    setPage(1);
  };

  const overviewIsLoading = overviewLoading && !overview;
  const dunningCount = overview?.metrics.dunningCases ?? 0;

  return (
    <div className="app-shell">
      <Sidebar section={section} onNavigate={navigate} dunningCount={dunningCount} />
      {mobileNavOpen && (
        <button className="mobile-nav-scrim" type="button" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} />
      )}
      <div className="app-main">
        <header className="topbar">
          <div className="topbar-leading">
            <button className="icon-button mobile-nav-toggle" type="button" aria-label="Open navigation" onClick={() => setMobileNavOpen(true)}>
              <Menu size={19} />
            </button>
            <div className="breadcrumb">
              <span>Orbit Labs</span>
              <span className="breadcrumb-slash">/</span>
              <strong>{title}</strong>
            </div>
          </div>
          <div className="topbar-actions">
            <label className="global-search">
              <Search size={16} />
              <input
                ref={searchRef}
                aria-label="Search current view"
                placeholder="Search anything…"
                value={query}
                onChange={(event) => handleSearch(event.target.value)}
              />
              <kbd>⌘ K</kbd>
            </label>
            <span className="environment-badge"><span /> LOCAL DEMO</span>
            <button className="icon-button notification-button" type="button" aria-label="Notifications">
              <Bell size={17} />
              <span className="notification-dot" />
            </button>
            <span className="topbar-avatar">AC</span>
          </div>
        </header>
        <main className="main-content">
          {overviewError && !overview ? (
            <div className="page-error">
              <span className="error-mark">!</span>
              <div>
                <strong>We couldn&apos;t reach your local billing data.</strong>
                <p>{overviewError}</p>
                <button className="button button-primary" type="button" onClick={() => void loadOverview()}>
                  <RotateCcw size={15} /> Try again
                </button>
              </div>
            </div>
          ) : section === "overview" ? (
            overviewIsLoading ? (
              <div className="loading-page" role="status"><LoaderCircle size={20} className="spin" /> Loading your billing overview…</div>
            ) : overview ? (
              <OverviewWorkspace overview={overview} onNavigate={navigate} />
            ) : null
          ) : section === "analytics" ? (
            overviewIsLoading ? (
              <div className="loading-page" role="status"><LoaderCircle size={20} className="spin" /> Loading revenue analytics…</div>
            ) : overview ? (
              <AnalyticsWorkspace overview={overview} />
            ) : null
          ) : resource ? (
            <>
              {listError ? (
                <div className="page-error inline-error">
                  <span className="error-mark">!</span>
                  <div>
                    <strong>Billing records couldn&apos;t be loaded.</strong>
                    <p>{listError}</p>
                    <button className="text-button" type="button" onClick={refresh}><RotateCcw size={14} /> Retry</button>
                  </div>
                </div>
              ) : null}
              <ResourceWorkspace
                resource={resource}
                records={records}
                page={page}
                pageSize={pageSize}
                total={total}
                query={query}
                status={status}
                loading={loading}
                onQueryChange={handleSearch}
                onStatusChange={(value) => { setStatus(value); setPage(1); }}
                onPageChange={setPage}
                onCreate={handleCreate}
                onEdit={handleEdit}
                onAction={handleWorkspaceAction}
                onDetails={handleInvoiceDetails}
              />
            </>
          ) : null}
        </main>
        <footer className="app-footer">
          <span>© 2026 Morrow Billing · Local reference workspace</span>
          <span className="footer-privacy"><span /> No gateways connected · No real charges</span>
          <button type="button" className="footer-help"><CircleHelp size={14} /> Need help?</button>
        </footer>
      </div>
      {dialog && (
        <RecordDialog
          resource={dialog.resource}
          mode={dialog.mode}
          record={dialog.record}
          customers={customers}
          plans={plans}
          subscriptions={subscriptions}
          onClose={() => setDialog(null)}
          onSubmit={handleDialogSubmit}
        />
      )}
      {selectedInvoice && (
        <InvoiceDetails
          invoice={selectedInvoice}
          onClose={() => setSelectedInvoice(null)}
          onAction={(action) => void runAction(selectedInvoice, action, "invoices")}
        />
      )}
      {toast && (
        <div className="toast-message" role="status">
          <span><Check size={15} /></span>
          {toast}
        </div>
      )}
    </div>
  );
}

function InvoiceDetails({
  invoice,
  onClose,
  onAction,
}: {
  invoice: InvoiceRecord;
  onClose: () => void;
  onAction: (action: string) => void;
}) {
  const customer = invoice.customer;
  const customerEmail =
    customer && typeof customer === "object" ? customer.email : undefined;
  return (
    <div className="dialog-scrim invoice-scrim" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="invoice-detail-card" role="dialog" aria-modal="true" aria-labelledby="invoice-detail-title">
        <div className="invoice-detail-header">
          <div className="invoice-detail-illustration"><ReceiptText size={19} /></div>
          <button className="icon-button" type="button" aria-label="Close invoice details" onClick={onClose}>
            <span>×</span>
          </button>
        </div>
        <p className="eyebrow">INVOICE DETAILS</p>
        <div className="invoice-title-row">
          <h2 id="invoice-detail-title">{invoice.invoiceNumber}</h2>
          <StatusPill status={invoice.status} />
        </div>
        <p className="invoice-detail-subtitle">Issued {formatShortDate(invoice.issuedAt)} · Due {formatShortDate(invoice.dueAt ?? "")}</p>
        <div className="invoice-party-row">
          <div>
            <small>BILL TO</small>
            <strong>{relatedName(invoice.customer)}</strong>
            {customerEmail && <span>{customerEmail}</span>}
          </div>
          <div className="invoice-party-right">
            <small>AMOUNT DUE</small>
            <strong>{formatMoney(Math.max(0, invoice.total - invoice.amountPaid))}</strong>
          </div>
        </div>
        <div className="invoice-items">
          <div className="invoice-items-header"><span>DESCRIPTION</span><span>AMOUNT</span></div>
          {invoice.lineItems.map((item, index) => (
            <div className="invoice-item" key={`${item.description}-${index}`}>
              <span><strong>{item.description}</strong><small>Qty {item.quantity} × {formatMoney(item.unitAmount)}</small></span>
              <strong>{formatMoney(item.quantity * item.unitAmount)}</strong>
            </div>
          ))}
          <div className="invoice-total-line"><span>Subtotal</span><strong>{formatMoney(invoice.subtotal)}</strong></div>
          {invoice.discount > 0 && <div className="invoice-total-line"><span>Discount</span><strong>−{formatMoney(invoice.discount)}</strong></div>}
          {invoice.tax > 0 && <div className="invoice-total-line"><span>Tax</span><strong>{formatMoney(invoice.tax)}</strong></div>}
          <div className="invoice-total-line invoice-grand-total"><span>Total</span><strong>{formatMoney(invoice.total)}</strong></div>
        </div>
        <div className="invoice-demo-note">
          <span className="local-note-dot" />
          Demo invoice · Payment status changes are simulated
        </div>
        <div className="invoice-detail-actions">
          <button className="button button-secondary" type="button" onClick={onClose}>Close</button>
          {invoice.status === "open" && (
            <>
              <button className="button button-secondary danger-button" type="button" onClick={() => onAction("void")}>Void invoice</button>
              <button className="button button-primary" type="button" onClick={() => onAction("mark_paid")}>
                <Check size={15} /> Mark as paid
              </button>
            </>
          )}
        </div>
      </section>
    </div>
  );
}

import { useMemo, useState } from 'react';
import {
  Users,
  Crown,
  Clock,
  IndianRupee,
  TicketPercent,
  Megaphone,
  Database,
  ShieldBan,
  CheckCircle2,
  Plus,
  Trash2,
  Sliders,
  Receipt,
  Search,
  RefreshCw,
  Lock,
  History,
  MessageSquare,
  Download,
  RotateCcw,
} from 'lucide-react';
import {
  loadAdminSaaSState,
  saveAdminSaaSState,
  computeAdminMetrics,
  extendCustomerSubscription,
  resetCustomerTrial,
  isOwnerCustomer,
  getRetentionDaysRemaining,
  getDefaultAdminSaaSState,
  createAuditLogEntry,
  type AdminSaaSState,
  type AdminAnnouncementRecord,
  type AdminCustomerRecord,
  type AdminAuditCategory,
  type AdminPricingConfig,
} from '../utils/adminSaaS';
import { formatIndianTable } from '../utils/indianCurrency';
import { useTradeStore } from '../store/useTradeStore';
import { toast } from '../utils/toast';
import { AdminConfirmModal, type AdminConfirmRequest } from './admin/AdminConfirmModal';
import { AdminBoxedInput, AdminBoxedSelect, AdminBoxedTextarea } from './admin/AdminFormControls';
import { AdminCustomerDrawer } from './admin/AdminCustomerDrawer';
import { AdminAuditTab } from './admin/AdminAuditTab';
import { AdminInquiriesTab } from './admin/AdminInquiriesTab';
import '../styles/admin.css';

interface AdminPanelProps {
  localTradesCount: number;
  localAccountsCount: number;
  onAnnouncementsChange?: (announcements: AdminAnnouncementRecord[]) => void;
}

type AdminSection = 'customers' | 'coupons' | 'payments' | 'announcements' | 'pricing' | 'database' | 'audit' | 'inquiries';

export function AdminPanel({ localTradesCount, localAccountsCount, onAnnouncementsChange }: AdminPanelProps) {
  const sessionUser = useTradeStore((s) => s.sessionUser);
  const adminEmail = sessionUser?.email || 'owner@tradediarypro.in';

  const [state, setState] = useState<AdminSaaSState>(() => loadAdminSaaSState());
  const [section, setSection] = useState<AdminSection>('customers');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'trialing' | 'expired' | 'blocked'>('all');
  const [confirmRequest, setConfirmRequest] = useState<AdminConfirmRequest | null>(null);
  const [drawerCustomerId, setDrawerCustomerId] = useState<string | null>(null);

  // Coupon form state
  const [couponCode, setCouponCode] = useState('');
  const [couponType, setCouponType] = useState<'percent' | 'flat_inr'>('percent');
  const [couponValue, setCouponValue] = useState('25');
  const [couponMaxUses, setCouponMaxUses] = useState('100');
  const [couponExpiry, setCouponExpiry] = useState(() => new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10));

  // Payment filter & manual entry state
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<'all' | 'captured' | 'refunded' | 'failed'>('all');
  const [manualPayEmail, setManualPayEmail] = useState('');
  const [manualPayAmount, setManualPayAmount] = useState('399');
  const [manualPayCycle, setManualPayCycle] = useState<'quarterly' | 'yearly'>('quarterly');

  // Announcement form state
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [annSeverity, setAnnSeverity] = useState<'info' | 'warning' | 'success'>('info');

  // Pricing draft state (requires explicit Save + Confirmation)
  const [pricingDraft, setPricingDraft] = useState<AdminPricingConfig>(() => state.pricing);

  const commitWithAudit = (
    nextState: AdminSaaSState,
    category: AdminAuditCategory,
    target: string,
    actionSummary: string,
    reasonNote: string
  ) => {
    const log = createAuditLogEntry(adminEmail, category, target, actionSummary, reasonNote);
    const withLog: AdminSaaSState = {
      ...nextState,
      auditLogs: [log, ...nextState.auditLogs].slice(0, 250),
    };
    setState(withLog);
    saveAdminSaaSState(withLog);
    onAnnouncementsChange?.(withLog.announcements);
  };

  const metrics = useMemo(() => computeAdminMetrics(state), [state]);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.customers.filter((c) => {
      if (statusFilter === 'blocked' && !c.isBlocked) return false;
      if (statusFilter !== 'all' && statusFilter !== 'blocked' && c.status !== statusFilter) return false;
      if (!q) return true;
      return c.email.toLowerCase().includes(q) || c.fullName.toLowerCase().includes(q);
    });
  }, [state.customers, searchQuery, statusFilter]);

  const filteredPayments = useMemo(
    () => state.payments.filter((p) => paymentStatusFilter === 'all' || p.status === paymentStatusFilter),
    [state.payments, paymentStatusFilter]
  );

  const drawerCustomer = useMemo(
    () => state.customers.find((c) => c.userId === drawerCustomerId) || null,
    [state.customers, drawerCustomerId]
  );

  const estimatedDbMb = useMemo(() => {
    const totalRows = Math.max(localTradesCount, 10) + state.customers.length * 3 + state.payments.length;
    return Math.max(0.4, Number(((totalRows * 1.8) / 1024).toFixed(2)));
  }, [localTradesCount, state.customers.length, state.payments.length]);
  const dbUsagePct = Math.min(100, Number(((estimatedDbMb / 500) * 100).toFixed(2)));

  // --- Confirmed Customer Actions ---
  const askExtend = (c: AdminCustomerRecord, days: number, isCustom: boolean = false) => {
    setConfirmRequest({
      title: isCustom ? 'Extend Subscription (Custom Days)' : `Extend Pro by ${days} Days`,
      severity: 'standard',
      targetLabel: `${c.fullName} (${c.email})`,
      impactSummary: isCustom
        ? `Current status: ${c.plan.toUpperCase()} (${c.status}) → Will activate/extend Pro by your custom days.`
        : `Current status: ${c.plan.toUpperCase()} (${c.status}) → Pro active for +${days} days.`,
      confirmLabel: 'Confirm Extension',
      customDaysDefault: isCustom ? 30 : undefined,
      onConfirm: ({ reasonNote, customDays }) => {
        const appliedDays = isCustom ? (customDays || 30) : days;
        const nextCustomers = state.customers.map((x) =>
          x.userId === c.userId ? extendCustomerSubscription(x, appliedDays, 'pro') : x
        );
        commitWithAudit({ ...state, customers: nextCustomers }, 'Customer', c.email, `Extended Pro by +${appliedDays} days`, reasonNote);
        toast.success(`Subscription extended by ${appliedDays} days.`);
      },
    });
  };

  const askResetTrial = (c: AdminCustomerRecord) => {
    setConfirmRequest({
      title: 'Reset 30-Day Pro Trial',
      severity: 'standard',
      targetLabel: `${c.fullName} (${c.email})`,
      impactSummary: `Will reset status to Trialing for ${state.pricing.trialDays} days starting today.`,
      confirmLabel: 'Reset Trial',
      onConfirm: ({ reasonNote }) => {
        const nextCustomers = state.customers.map((x) =>
          x.userId === c.userId ? resetCustomerTrial(x, state.pricing.trialDays) : x
        );
        commitWithAudit({ ...state, customers: nextCustomers }, 'Customer', c.email, `Reset ${state.pricing.trialDays}d trial`, reasonNote);
        toast.success(`Trial reset to ${state.pricing.trialDays} days.`);
      },
    });
  };

  const askSetFree = (c: AdminCustomerRecord) => {
    if (isOwnerCustomer(c)) return;
    setConfirmRequest({
      title: 'Downgrade Customer to Free Plan',
      severity: 'warning',
      targetLabel: `${c.fullName} (${c.email})`,
      impactSummary: 'Plan will change to Free (expired). User keeps 90-day read-only & export access.',
      confirmLabel: 'Set Free',
      onConfirm: ({ reasonNote }) => {
        const nextCustomers = state.customers.map((x) =>
          x.userId === c.userId ? { ...x, plan: 'free' as const, status: 'expired' as const, billingCycle: null, currentPeriodEnd: null } : x
        );
        commitWithAudit({ ...state, customers: nextCustomers }, 'Customer', c.email, 'Set plan to Free (expired)', reasonNote);
        toast.info('Customer moved to Free plan.');
      },
    });
  };

  const askToggleBlock = (c: AdminCustomerRecord) => {
    if (isOwnerCustomer(c)) return;
    const blocking = !c.isBlocked;
    setConfirmRequest({
      title: blocking ? 'Block Customer Account' : 'Unblock Customer Account',
      severity: blocking ? 'destructive' : 'warning',
      targetLabel: `${c.fullName} (${c.email})`,
      impactSummary: blocking
        ? 'Account will be marked BLOCKED and prevented from active SaaS access.'
        : 'Account block will be lifted and previous plan status restored.',
      confirmLabel: blocking ? 'Block Account' : 'Unblock Account',
      onConfirm: ({ reasonNote }) => {
        const nextCustomers = state.customers.map((x) =>
          x.userId === c.userId ? { ...x, isBlocked: blocking } : x
        );
        commitWithAudit({ ...state, customers: nextCustomers }, 'Customer', c.email, blocking ? 'Blocked account' : 'Unblocked account', reasonNote);
        toast.info(blocking ? 'Customer account blocked.' : 'Customer account unblocked.');
      },
    });
  };

  // --- Confirmed Coupon Actions ---
  const askCreateCoupon = () => {
    const code = couponCode.trim().toUpperCase();
    const value = Number(couponValue);
    const maxUses = couponMaxUses.trim() ? Number(couponMaxUses) : null;
    if (!code || !Number.isFinite(value) || value <= 0) {
      toast.error('Enter a valid coupon code and discount value.');
      return;
    }
    if (state.coupons.some((c) => c.code === code)) {
      toast.error('Coupon code already exists.');
      return;
    }
    setConfirmRequest({
      title: 'Create Discount Coupon',
      severity: 'standard',
      targetLabel: code,
      impactSummary: `${couponType === 'percent' ? `${value}% OFF` : `₹${value} OFF`} • Max uses: ${maxUses ?? 'Unlimited'} • Expires: ${couponExpiry || 'Never'}`,
      confirmLabel: 'Create Coupon',
      onConfirm: ({ reasonNote }) => {
        const nextCoupon = {
          id: `cpn-${Date.now()}`,
          code,
          discountType: couponType,
          discountValue: value,
          maxUses: maxUses && Number.isFinite(maxUses) ? maxUses : null,
          usedCount: 0,
          isActive: true,
          expiresAt: couponExpiry ? new Date(couponExpiry).toISOString() : null,
        };
        commitWithAudit({ ...state, coupons: [nextCoupon, ...state.coupons] }, 'Coupon', code, `Created coupon (${couponType === 'percent' ? `${value}%` : `₹${value}`})`, reasonNote);
        setCouponCode('');
        toast.success(`Coupon ${code} created.`);
      },
    });
  };

  // --- Confirmed Payment Actions ---
  const askManualPayment = () => {
    const email = manualPayEmail.trim();
    const amt = Number(manualPayAmount);
    if (!email || !Number.isFinite(amt) || amt <= 0) {
      toast.error('Enter a valid customer email and INR amount.');
      return;
    }
    setConfirmRequest({
      title: 'Record Manual Payment',
      severity: 'standard',
      targetLabel: email,
      impactSummary: `Record ${formatIndianTable(amt)} (${manualPayCycle}) as Captured in Payment History.`,
      confirmLabel: 'Add Payment',
      onConfirm: ({ reasonNote }) => {
        const rec = {
          id: `pay-${Date.now()}`,
          userEmail: email,
          razorpayPaymentId: `manual_${Date.now().toString(36)}`,
          amountInr: amt,
          plan: 'pro' as const,
          billingCycle: manualPayCycle,
          status: 'captured' as const,
          createdAt: new Date().toISOString(),
        };
        commitWithAudit({ ...state, payments: [rec, ...state.payments] }, 'Payment', email, `Recorded manual payment ${formatIndianTable(amt)}`, reasonNote);
        setManualPayEmail('');
        toast.success('Manual payment recorded.');
      },
    });
  };

  // --- Confirmed Pricing Save ---
  const askSavePricing = () => {
    setConfirmRequest({
      title: 'Update Platform Subscription Pricing',
      severity: 'warning',
      requireCheckbox: true,
      targetLabel: 'Global SaaS Pricing Config',
      impactSummary: `Quarterly: ${formatIndianTable(state.pricing.proQuarterlyInr)} → ${formatIndianTable(pricingDraft.proQuarterlyInr)} | Yearly: ${formatIndianTable(state.pricing.proYearlyInr)} → ${formatIndianTable(pricingDraft.proYearlyInr)} | Trial: ${state.pricing.trialDays}d → ${pricingDraft.trialDays}d`,
      confirmLabel: 'Save Pricing Changes',
      onConfirm: ({ reasonNote }) => {
        commitWithAudit({ ...state, pricing: pricingDraft }, 'Pricing', 'platform_pricing', `Updated pricing (Qtr ${formatIndianTable(pricingDraft.proQuarterlyInr)}, Yr ${formatIndianTable(pricingDraft.proYearlyInr)})`, reasonNote);
        toast.success('Subscription pricing updated.');
      },
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', paddingBottom: '32px' }}>
      {/* Header */}
      <div className="glass-card" style={{ padding: '18px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800 }}>Super Admin Panel</h2>
          <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: 'var(--muted)' }}>
            All admin mutations require explicit confirmation and are logged to the Audit Log
          </p>
        </div>
        <span style={{ fontSize: '0.76rem', fontWeight: 700, padding: '4px 10px', borderRadius: '999px', background: 'var(--profit-bg)', color: 'var(--profit)' }}>
          Owner Access • User Data Isolated
        </span>
      </div>

      {/* Top KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: '12px' }}>
        <div className="glass-card" style={{ padding: '14px 16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--muted)', fontSize: '0.76rem' }}>
            <span>Total Registered Users</span>
            <Users size={15} />
          </div>
          <div className="tdp-mono" style={{ fontSize: '1.45rem', fontWeight: 800, marginTop: '6px' }}>{metrics.totalUsers}</div>
          <div style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>{metrics.blocked} blocked</div>
        </div>

        <div className="glass-card" style={{ padding: '14px 16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--muted)', fontSize: '0.76rem' }}>
            <span>Active Paid Subscribers</span>
            <Crown size={15} color="var(--profit)" />
          </div>
          <div className="tdp-mono" style={{ fontSize: '1.45rem', fontWeight: 800, marginTop: '6px', color: 'var(--profit)' }}>{metrics.activePaid}</div>
          <div className="tdp-mono" style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>Est. MRR: {formatIndianTable(metrics.estimatedMrrInr)}</div>
        </div>

        <div className="glass-card" style={{ padding: '14px 16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--muted)', fontSize: '0.76rem' }}>
            <span>Trial &amp; Expired Users</span>
            <Clock size={15} color="var(--warning)" />
          </div>
          <div className="tdp-mono" style={{ fontSize: '1.45rem', fontWeight: 800, marginTop: '6px' }}>
            {metrics.trialing} <span style={{ fontSize: '0.85rem', color: 'var(--muted)', fontWeight: 500 }}>trial</span> / {metrics.expired}{' '}
            <span style={{ fontSize: '0.85rem', color: 'var(--muted)', fontWeight: 500 }}>exp</span>
          </div>
          <div style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>{state.pricing.trialDays}-day trial window</div>
        </div>

        <div className="glass-card" style={{ padding: '14px 16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--muted)', fontSize: '0.76rem' }}>
            <span>Quarterly / Yearly Revenue</span>
            <IndianRupee size={15} color="var(--accent)" />
          </div>
          <div className="tdp-mono" style={{ fontSize: '1.3rem', fontWeight: 800, marginTop: '6px' }}>{formatIndianTable(metrics.totalRevenueInr)}</div>
          <div className="tdp-mono" style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>
            Qtr: {formatIndianTable(metrics.quarterlyRevenueInr)} • Yr: {formatIndianTable(metrics.yearlyRevenueInr)}
          </div>
        </div>
      </div>

      {/* Scrollable Tabs */}
      <div className="tdp-admin-tabs" role="tablist" aria-label="Admin sections">
        {([
          { id: 'customers', label: 'Customer Management', icon: <Users size={14} /> },
          { id: 'coupons', label: 'Coupons', icon: <TicketPercent size={14} /> },
          { id: 'payments', label: 'Payments & Refunds', icon: <Receipt size={14} /> },
          { id: 'announcements', label: 'Announcements', icon: <Megaphone size={14} /> },
          { id: 'pricing', label: 'Pricing Control', icon: <Sliders size={14} /> },
          { id: 'database', label: 'Database Usage', icon: <Database size={14} /> },
          { id: 'audit', label: `Audit Log (${state.auditLogs.length})`, icon: <History size={14} /> },
          { id: 'inquiries', label: `Inquiries (${state.inquiries.length})`, icon: <MessageSquare size={14} /> },
        ] as const).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={section === tab.id}
            className={section === tab.id ? 'btn btn-primary' : 'btn btn-secondary'}
            onClick={() => setSection(tab.id)}
            style={{ fontSize: '0.8rem', whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* SECTION 1: CUSTOMER MANAGEMENT */}
      {section === 'customers' && (
        <div className="glass-card" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between' }}>
            <div style={{ flex: '1 1 250px', maxWidth: '360px' }}>
              <AdminBoxedInput
                label="Search Customers"
                leadingIcon={<Search size={15} />}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onClear={() => setSearchQuery('')}
                placeholder="Search customer email or name..."
              />
            </div>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {(['all', 'active', 'trialing', 'expired', 'blocked'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  className={statusFilter === f ? 'btn btn-primary' : 'btn btn-secondary'}
                  onClick={() => setStatusFilter(f)}
                  style={{ fontSize: '0.75rem', padding: '6px 11px', textTransform: 'capitalize' }}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)', textAlign: 'left', color: 'var(--muted)' }}>
                  <th style={{ padding: '10px 8px' }}>Customer</th>
                  <th style={{ padding: '10px 8px' }}>Plan / Status</th>
                  <th style={{ padding: '10px 8px' }}>Validity / Archive</th>
                  <th style={{ padding: '10px 8px' }}>Actions (Confirmation Protected)</th>
                </tr>
              </thead>
              <tbody>
                {filteredCustomers.map((c) => {
                  const ownerRow = isOwnerCustomer(c);
                  const retentionLeft = getRetentionDaysRemaining(c);
                  return (
                    <tr key={c.userId} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '10px 8px' }}>
                        <button
                          type="button"
                          onClick={() => setDrawerCustomerId(c.userId)}
                          style={{ background: 'transparent', border: 'none', padding: 0, textAlign: 'left', cursor: 'pointer', color: 'var(--text)', fontWeight: 700, textDecoration: 'underline' }}
                        >
                          {c.fullName}
                        </button>
                        <div style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>{c.email}</div>
                      </td>
                      <td style={{ padding: '10px 8px' }}>
                        <span
                          style={{
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            padding: '3px 8px',
                            borderRadius: '999px',
                            background: c.isBlocked
                              ? 'var(--loss-bg)'
                              : c.plan === 'pro' && c.status === 'active'
                                ? 'var(--profit-bg)'
                                : 'var(--warning-bg)',
                            color: c.isBlocked ? 'var(--loss)' : c.plan === 'pro' && c.status === 'active' ? 'var(--profit)' : 'var(--warning)',
                          }}
                        >
                          {c.isBlocked ? 'BLOCKED' : `${c.plan.toUpperCase()} • ${c.status}`}
                        </span>
                      </td>
                      <td className="tdp-mono" style={{ padding: '10px 8px', fontSize: '0.76rem', color: 'var(--muted)' }}>
                        <div>
                          {c.currentPeriodEnd
                            ? `Ends ${c.currentPeriodEnd.slice(0, 10)}`
                            : c.trialEndsAt
                              ? `Trial ${c.trialEndsAt.slice(0, 10)}`
                              : 'Free Tier'}
                        </div>
                        {retentionLeft !== null && (
                          <div style={{ fontSize: '0.7rem', color: 'var(--warning)' }}>
                            {retentionLeft}d left in 90d archive
                          </div>
                        )}
                      </td>
                      <td style={{ padding: '10px 8px' }}>
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                          <button type="button" className="btn btn-secondary" style={{ fontSize: '0.72rem', padding: '4px 8px' }} onClick={() => askExtend(c, 90)}>
                            +90d Pro
                          </button>
                          <button type="button" className="btn btn-secondary" style={{ fontSize: '0.72rem', padding: '4px 8px' }} onClick={() => askExtend(c, 365)}>
                            +1Yr Pro
                          </button>
                          <button type="button" className="btn btn-secondary" style={{ fontSize: '0.72rem', padding: '4px 8px' }} onClick={() => askExtend(c, 30, true)}>
                            +Custom
                          </button>
                          <button type="button" className="btn btn-secondary" style={{ fontSize: '0.72rem', padding: '4px 8px' }} onClick={() => askResetTrial(c)}>
                            Reset Trial
                          </button>
                          {ownerRow ? (
                            <span
                              title="Owner account cannot be blocked or downgraded"
                              style={{
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                padding: '4px 9px',
                                borderRadius: '8px',
                                background: 'var(--profit-bg)',
                                color: 'var(--profit)',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                              }}
                            >
                              <Lock size={11} /> Protected Owner
                            </span>
                          ) : (
                            <>
                              <button type="button" className="btn btn-secondary" style={{ fontSize: '0.72rem', padding: '4px 8px' }} onClick={() => askSetFree(c)}>
                                Set Free
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={{ fontSize: '0.72rem', padding: '4px 8px', color: c.isBlocked ? 'var(--profit)' : 'var(--loss)' }}
                                onClick={() => askToggleBlock(c)}
                              >
                                {c.isBlocked ? <CheckCircle2 size={12} /> : <ShieldBan size={12} />} {c.isBlocked ? 'Unblock' : 'Block'}
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SECTION 2: COUPONS */}
      {section === 'coupons' && (
        <div className="glass-card" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px', alignItems: 'end' }}>
            <AdminBoxedInput label="Coupon Code" value={couponCode} onChange={(e) => setCouponCode(e.target.value)} placeholder="DIWALI30" />
            <AdminBoxedSelect label="Discount Type" value={couponType} onChange={(e) => setCouponType(e.target.value as 'percent' | 'flat_inr')}>
              <option value="percent">Percent (%)</option>
              <option value="flat_inr">Flat ₹</option>
            </AdminBoxedSelect>
            <AdminBoxedInput
              label="Value"
              type="number"
              className="tdp-mono"
              prefix={couponType === 'flat_inr' ? '₹' : undefined}
              suffix={couponType === 'percent' ? '%' : undefined}
              value={couponValue}
              onChange={(e) => setCouponValue(e.target.value)}
            />
            <AdminBoxedInput label="Max Uses" type="number" className="tdp-mono" value={couponMaxUses} onChange={(e) => setCouponMaxUses(e.target.value)} />
            <AdminBoxedInput label="Expiry Date" type="date" value={couponExpiry} onChange={(e) => setCouponExpiry(e.target.value)} />
            <button type="button" className="btn btn-primary" onClick={askCreateCoupon} style={{ height: '41px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
              <Plus size={15} /> Create Coupon
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {state.coupons.map((cpn) => (
              <div key={cpn.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--surface-elevated)' }}>
                <div>
                  <span className="tdp-mono" style={{ fontWeight: 800, letterSpacing: '0.04em' }}>{cpn.code}</span>
                  <span style={{ marginLeft: '10px', fontSize: '0.8rem', color: 'var(--muted)' }}>
                    {cpn.discountType === 'percent' ? `${cpn.discountValue}% OFF` : `₹${cpn.discountValue} OFF`} • Used {cpn.usedCount}/{cpn.maxUses ?? '∞'}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ fontSize: '0.74rem' }}
                    onClick={() =>
                      setConfirmRequest({
                        title: cpn.isActive ? 'Pause Coupon' : 'Activate Coupon',
                        severity: cpn.isActive ? 'warning' : 'standard',
                        targetLabel: cpn.code,
                        impactSummary: cpn.isActive ? 'Coupon will stop working at checkout.' : 'Coupon will become active for checkout.',
                        confirmLabel: cpn.isActive ? 'Pause Coupon' : 'Activate Coupon',
                        onConfirm: ({ reasonNote }) => {
                          const next = state.coupons.map((x) => (x.id === cpn.id ? { ...x, isActive: !x.isActive } : x));
                          commitWithAudit({ ...state, coupons: next }, 'Coupon', cpn.code, cpn.isActive ? 'Paused coupon' : 'Activated coupon', reasonNote);
                          toast.info(`Coupon ${cpn.code} updated.`);
                        },
                      })
                    }
                  >
                    {cpn.isActive ? 'Active (Pause)' : 'Paused (Activate)'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ fontSize: '0.74rem', color: 'var(--loss)' }}
                    onClick={() =>
                      setConfirmRequest({
                        title: 'Delete Coupon',
                        severity: 'destructive',
                        targetLabel: cpn.code,
                        impactSummary: 'Coupon will be permanently deleted from active coupons.',
                        confirmLabel: 'Delete Coupon',
                        onConfirm: ({ reasonNote }) => {
                          commitWithAudit({ ...state, coupons: state.coupons.filter((x) => x.id !== cpn.id) }, 'Coupon', cpn.code, 'Deleted coupon', reasonNote);
                          toast.info(`Coupon ${cpn.code} deleted.`);
                        },
                      })
                    }
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 3: PAYMENTS & REFUNDS */}
      {section === 'payments' && (
        <div className="glass-card" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px', alignItems: 'end' }}>
            <AdminBoxedInput label="Customer Email (Manual Entry)" type="email" value={manualPayEmail} onChange={(e) => setManualPayEmail(e.target.value)} placeholder="user@example.com" />
            <AdminBoxedInput label="Amount (INR)" type="number" prefix="₹" className="tdp-mono" value={manualPayAmount} onChange={(e) => setManualPayAmount(e.target.value)} />
            <AdminBoxedSelect label="Billing Cycle" value={manualPayCycle} onChange={(e) => setManualPayCycle(e.target.value as 'quarterly' | 'yearly')}>
              <option value="quarterly">Quarterly</option>
              <option value="yearly">Yearly</option>
            </AdminBoxedSelect>
            <button type="button" className="btn btn-primary" style={{ height: '41px' }} onClick={askManualPayment}>
              <Plus size={14} /> Add Manual Payment
            </button>
          </div>

          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {(['all', 'captured', 'refunded', 'failed'] as const).map((st) => (
              <button
                key={st}
                type="button"
                className={paymentStatusFilter === st ? 'btn btn-primary' : 'btn btn-secondary'}
                onClick={() => setPaymentStatusFilter(st)}
                style={{ fontSize: '0.74rem', padding: '5px 10px', textTransform: 'capitalize' }}
              >
                {st}
              </button>
            ))}
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)', textAlign: 'left', color: 'var(--muted)' }}>
                  <th style={{ padding: '8px' }}>Date</th>
                  <th style={{ padding: '8px' }}>Customer</th>
                  <th style={{ padding: '8px' }}>Razorpay ID</th>
                  <th style={{ padding: '8px' }}>Amount</th>
                  <th style={{ padding: '8px' }}>Status</th>
                  <th style={{ padding: '8px' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredPayments.map((p) => (
                  <tr key={p.id} style={{ borderBottom: '1px solid var(--border)' }}>
                    <td className="tdp-mono" style={{ padding: '8px' }}>{p.createdAt.slice(0, 10)}</td>
                    <td style={{ padding: '8px' }}>{p.userEmail}</td>
                    <td className="tdp-mono" style={{ padding: '8px', fontSize: '0.75rem' }}>{p.razorpayPaymentId}</td>
                    <td className="tdp-mono" style={{ padding: '8px', fontWeight: 700 }}>{formatIndianTable(p.amountInr)} ({p.billingCycle})</td>
                    <td style={{ padding: '8px' }}>
                      <span style={{ color: p.status === 'captured' ? 'var(--profit)' : p.status === 'refunded' ? 'var(--loss)' : 'var(--warning)', fontWeight: 700 }}>
                        {p.status.toUpperCase()}
                      </span>
                    </td>
                    <td style={{ padding: '8px' }}>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ fontSize: '0.72rem', padding: '4px 8px', color: p.status === 'refunded' ? 'var(--profit)' : 'var(--loss)' }}
                        onClick={() => {
                          const refunding = p.status !== 'refunded';
                          setConfirmRequest({
                            title: refunding ? 'Issue / Mark Refund' : 'Mark Payment Captured',
                            severity: refunding ? 'destructive' : 'standard',
                            targetLabel: `${p.userEmail} • ${p.razorpayPaymentId}`,
                            impactSummary: refunding
                              ? `Mark ${formatIndianTable(p.amountInr)} as REFUNDED.`
                              : `Restore ${formatIndianTable(p.amountInr)} as CAPTURED.`,
                            confirmLabel: refunding ? 'Confirm Refund' : 'Mark Captured',
                            onConfirm: ({ reasonNote }) => {
                              const nextPayments = state.payments.map((x) =>
                                x.id === p.id ? { ...x, status: (refunding ? 'refunded' : 'captured') as 'captured' | 'refunded' } : x
                              );
                              commitWithAudit({ ...state, payments: nextPayments }, 'Payment', p.razorpayPaymentId, refunding ? 'Marked payment refunded' : 'Marked payment captured', reasonNote);
                              toast.info('Payment status updated.');
                            },
                          });
                        }}
                      >
                        <RefreshCw size={12} /> {p.status === 'refunded' ? 'Mark Captured' : 'Issue Refund'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SECTION 4: ANNOUNCEMENTS */}
      {section === 'announcements' && (
        <div className="glass-card" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
            <AdminBoxedInput label="Announcement Title" value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} placeholder="e.g. FY 2026-27 Tax Rules Updated" />
            <AdminBoxedSelect label="Severity" value={annSeverity} onChange={(e) => setAnnSeverity(e.target.value as 'info' | 'warning' | 'success')}>
              <option value="info">Info (Accent)</option>
              <option value="success">Success (Green)</option>
              <option value="warning">Warning (Amber)</option>
            </AdminBoxedSelect>
          </div>
          <AdminBoxedTextarea label="Banner Message" rows={2} value={annMessage} onChange={(e) => setAnnMessage(e.target.value)} placeholder="Message shown to signed-in users..." />
          <div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                if (!annTitle.trim() || !annMessage.trim()) {
                  toast.error('Enter both announcement title and message.');
                  return;
                }
                setConfirmRequest({
                  title: 'Publish Global Announcement',
                  severity: 'standard',
                  targetLabel: annTitle.trim(),
                  impactSummary: `Banner (${annSeverity.toUpperCase()}): "${annMessage.trim()}" will display to all signed-in users.`,
                  confirmLabel: 'Publish Banner',
                  onConfirm: ({ reasonNote }) => {
                    const nextAnn: AdminAnnouncementRecord = {
                      id: `ann-${Date.now()}`,
                      title: annTitle.trim(),
                      message: annMessage.trim(),
                      severity: annSeverity,
                      isActive: true,
                      createdAt: new Date().toISOString(),
                    };
                    commitWithAudit({ ...state, announcements: [nextAnn, ...state.announcements] }, 'Announcement', nextAnn.title, 'Published announcement', reasonNote);
                    setAnnTitle('');
                    setAnnMessage('');
                    toast.success('Announcement published.');
                  },
                });
              }}
            >
              Publish Banner
            </button>
          </div>

          {state.announcements.map((a) => (
            <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--surface-elevated)' }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.85rem' }}>{a.title}</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>{a.message}</div>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ fontSize: '0.72rem' }}
                  onClick={() =>
                    setConfirmRequest({
                      title: a.isActive ? 'Hide Announcement' : 'Show Announcement',
                      severity: 'warning',
                      targetLabel: a.title,
                      impactSummary: a.isActive ? 'Banner will be hidden from users.' : 'Banner will become visible to users.',
                      confirmLabel: a.isActive ? 'Hide Banner' : 'Show Banner',
                      onConfirm: ({ reasonNote }) => {
                        const next = state.announcements.map((x) => (x.id === a.id ? { ...x, isActive: !x.isActive } : x));
                        commitWithAudit({ ...state, announcements: next }, 'Announcement', a.title, a.isActive ? 'Hid announcement' : 'Activated announcement', reasonNote);
                        toast.info('Announcement visibility updated.');
                      },
                    })
                  }
                >
                  {a.isActive ? 'Hide' : 'Show'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ fontSize: '0.72rem', color: 'var(--loss)' }}
                  onClick={() =>
                    setConfirmRequest({
                      title: 'Delete Announcement',
                      severity: 'destructive',
                      targetLabel: a.title,
                      impactSummary: 'Announcement will be permanently deleted.',
                      confirmLabel: 'Delete Announcement',
                      onConfirm: ({ reasonNote }) => {
                        commitWithAudit({ ...state, announcements: state.announcements.filter((x) => x.id !== a.id) }, 'Announcement', a.title, 'Deleted announcement', reasonNote);
                        toast.info('Announcement deleted.');
                      },
                    })
                  }
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* SECTION 5: PRICING CONTROL */}
      {section === 'pricing' && (
        <div className="glass-card" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px' }}>
            <AdminBoxedInput
              label="Pro Quarterly Price (3 Months)"
              type="number"
              prefix="₹"
              className="tdp-mono"
              value={String(pricingDraft.proQuarterlyInr)}
              onChange={(e) => setPricingDraft({ ...pricingDraft, proQuarterlyInr: Number(e.target.value) || 0 })}
            />
            <AdminBoxedInput
              label="Pro Yearly Price"
              type="number"
              prefix="₹"
              className="tdp-mono"
              value={String(pricingDraft.proYearlyInr)}
              onChange={(e) => setPricingDraft({ ...pricingDraft, proYearlyInr: Number(e.target.value) || 0 })}
            />
            <AdminBoxedInput
              label="Free Trial Days (1 Month = 30)"
              type="number"
              suffix="days"
              className="tdp-mono"
              value={String(pricingDraft.trialDays)}
              onChange={(e) => setPricingDraft({ ...pricingDraft, trialDays: Number(e.target.value) || 30 })}
            />
            <AdminBoxedInput
              label="Free Max Monthly Trades"
              type="number"
              suffix="trades"
              className="tdp-mono"
              value={String(pricingDraft.freeMaxMonthlyTrades)}
              onChange={(e) => setPricingDraft({ ...pricingDraft, freeMaxMonthlyTrades: Number(e.target.value) || 30 })}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <span style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
              Changes require confirmation before taking effect. Update Razorpay Plan IDs when changing production rates.
            </span>
            <button type="button" className="btn btn-primary" onClick={askSavePricing}>
              Save Pricing Changes
            </button>
          </div>
        </div>
      )}

      {/* SECTION 6: DATABASE USAGE MONITORING */}
      {section === 'database' && (
        <div className="glass-card" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>Supabase Free Plan Storage Monitor (500 MB Limit)</div>
              <div className="tdp-mono" style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                Estimated usage: {estimatedDbMb} MB / 500 MB ({dbUsagePct}%)
              </div>
            </div>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, padding: '3px 10px', borderRadius: '999px', background: 'var(--profit-bg)', color: 'var(--profit)' }}>
              Healthy ({(100 - dbUsagePct).toFixed(2)}% free)
            </span>
          </div>
          <div style={{ height: '10px', borderRadius: '999px', background: 'var(--surface-elevated)', overflow: 'hidden', border: '1px solid var(--border)' }}>
            <div style={{ width: `${Math.max(2, dbUsagePct)}%`, height: '100%', background: dbUsagePct > 80 ? 'var(--loss)' : 'var(--profit)' }} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px', fontSize: '0.8rem' }}>
            <div style={{ padding: '10px', borderRadius: '8px', background: 'var(--surface-elevated)' }}>
              <div style={{ color: 'var(--muted)' }}>Local/Workspace Trades</div>
              <div className="tdp-mono" style={{ fontWeight: 800, fontSize: '1.05rem', marginTop: '2px' }}>{localTradesCount}</div>
            </div>
            <div style={{ padding: '10px', borderRadius: '8px', background: 'var(--surface-elevated)' }}>
              <div style={{ color: 'var(--muted)' }}>Broker Accounts</div>
              <div className="tdp-mono" style={{ fontWeight: 800, fontSize: '1.05rem', marginTop: '2px' }}>{localAccountsCount}</div>
            </div>
            <div style={{ padding: '10px', borderRadius: '8px', background: 'var(--surface-elevated)' }}>
              <div style={{ color: 'var(--muted)' }}>SaaS Profiles / Payments</div>
              <div className="tdp-mono" style={{ fontWeight: 800, fontSize: '1.05rem', marginTop: '2px' }}>{state.customers.length} / {state.payments.length}</div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', paddingTop: '6px' }}>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ color: 'var(--loss)' }}
              onClick={() =>
                setConfirmRequest({
                  title: 'Purge Expired >90d Archive Records',
                  severity: 'destructive',
                  targetLabel: 'Expired Customer Records (>90d)',
                  impactSummary: 'Removes expired SaaS demo records past 90-day retention without touching personal trade logs.',
                  confirmLabel: 'Run Cleanup',
                  onConfirm: ({ reasonNote }) => {
                    const kept = state.customers.filter((c) => {
                      const rem = getRetentionDaysRemaining(c);
                      return rem === null || rem > 0;
                    });
                    commitWithAudit({ ...state, customers: kept }, 'Database', 'expired_customers', 'Ran >90d expired cleanup', reasonNote);
                    toast.success('Expired archive check & cleanup completed.');
                  },
                })
              }
            >
              <Trash2 size={14} /> Run Cleanup (&gt;90d)
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() =>
                setConfirmRequest({
                  title: 'Reset Admin Sample Cache',
                  severity: 'warning',
                  targetLabel: 'tdp_admin_saas_state',
                  impactSummary: 'Resets Admin SaaS preview state back to defaults. Personal trading data is untouched.',
                  confirmLabel: 'Reset Cache',
                  onConfirm: ({ reasonNote }) => {
                    const fresh = getDefaultAdminSaaSState();
                    setPricingDraft(fresh.pricing);
                    commitWithAudit(fresh, 'Database', 'admin_cache', 'Reset admin sample cache', reasonNote);
                    toast.info('Admin preview cache reset.');
                  },
                })
              }
            >
              <RotateCcw size={14} /> Reset Cache
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() =>
                setConfirmRequest({
                  title: 'Export Admin SaaS Backup',
                  severity: 'standard',
                  targetLabel: 'Admin SaaS State JSON',
                  impactSummary: 'Downloads a JSON backup of customers, coupons, payments, pricing, and audit logs.',
                  confirmLabel: 'Download Backup',
                  onConfirm: ({ reasonNote }) => {
                    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `tradediary-admin-backup-${new Date().toISOString().slice(0, 10)}.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                    commitWithAudit(state, 'Database', 'admin_backup', 'Exported admin JSON backup', reasonNote);
                    toast.success('Admin backup downloaded.');
                  },
                })
              }
            >
              <Download size={14} /> Export Backup
            </button>
          </div>
        </div>
      )}

      {/* SECTION 7: AUDIT LOG */}
      {section === 'audit' && <AdminAuditTab logs={state.auditLogs} />}

      {/* SECTION 8: INQUIRIES */}
      {section === 'inquiries' && (
        <AdminInquiriesTab
          inquiries={state.inquiries}
          onChangeStatus={(inq, nextStatus) =>
            setConfirmRequest({
              title: `Mark Inquiry as ${nextStatus}`,
              severity: 'standard',
              targetLabel: `${inq.name} (${inq.email})`,
              impactSummary: `Status: ${inq.status} → ${nextStatus}`,
              confirmLabel: `Mark ${nextStatus}`,
              onConfirm: ({ reasonNote }) => {
                const next = state.inquiries.map((x) => (x.id === inq.id ? { ...x, status: nextStatus } : x));
                commitWithAudit({ ...state, inquiries: next }, 'Inquiry', inq.email, `Marked inquiry ${nextStatus}`, reasonNote);
                toast.success(`Inquiry marked ${nextStatus}.`);
              },
            })
          }
          onDelete={(inq) =>
            setConfirmRequest({
              title: 'Delete Inquiry Lead',
              severity: 'destructive',
              targetLabel: `${inq.name} (${inq.email})`,
              impactSummary: 'Permanently removes this inquiry from the Admin Inquiries list.',
              confirmLabel: 'Delete Inquiry',
              onConfirm: ({ reasonNote }) => {
                commitWithAudit({ ...state, inquiries: state.inquiries.filter((x) => x.id !== inq.id) }, 'Inquiry', inq.email, 'Deleted inquiry', reasonNote);
                toast.info('Inquiry deleted.');
              },
            })
          }
        />
      )}

      <AdminCustomerDrawer
        customer={drawerCustomer}
        onClose={() => setDrawerCustomerId(null)}
        onExtend={(c, days) => askExtend(c, days)}
        onCustomExtend={(c) => askExtend(c, 30, true)}
        onResetTrial={askResetTrial}
        onSetFree={askSetFree}
        onToggleBlock={askToggleBlock}
      />

      <AdminConfirmModal request={confirmRequest} onClose={() => setConfirmRequest(null)} />
    </div>
  );
}

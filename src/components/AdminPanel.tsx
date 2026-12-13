import { useCallback, useEffect, useMemo, useState } from 'react';
import { getSupabaseClient } from '../utils/supabaseClient';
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

} from 'lucide-react';
import {

  computeAdminMetrics,

  isOwnerCustomer,
  customerDisplayStatus,

  type AdminSaaSState,
  type AdminAnnouncementRecord,
  type AdminCustomerRecord,
  type AdminAuditCategory,
  type AdminPricingConfig,
} from '../utils/adminSaaS';
import { formatIndianTable } from '../utils/indianCurrency';

import { toast } from '../utils/toast';
import { AdminConfirmModal, type AdminConfirmRequest } from './admin/AdminConfirmModal';
import { AdminBoxedInput, AdminBoxedSelect, AdminBoxedTextarea } from './admin/AdminFormControls';
import { AdminCustomerDrawer } from './admin/AdminCustomerDrawer';
import { AdminAuditTab } from './admin/AdminAuditTab';
import { AdminInquiriesTab } from './admin/AdminInquiriesTab';
import '../styles/admin.css';

interface AdminPanelProps {
  personal?: boolean;
  staff?: boolean;

  onAnnouncementsChange?: (announcements: AdminAnnouncementRecord[]) => void;
}

type AdminSection = 'customers' | 'coupons' | 'payments' | 'announcements' | 'pricing' | 'database' | 'audit' | 'inquiries';

export function AdminPanel({ onAnnouncementsChange, personal, staff }: AdminPanelProps) {
  const [state, setState] = useState<AdminSaaSState | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(async () => {
    const client = getSupabaseClient();
    if (!client) throw Error('Missing client');
    const { data, error } = await client.rpc('td_admin_snapshot');
    if (error || !data) throw Error('Admin unavailable');
    setState(data);
    setFailed(false);
    onAnnouncementsChange?.(data.announcements);
  }, [onAnnouncementsChange]);

  useEffect(() => {
    void refresh().catch(() => setFailed(true));
  }, [refresh]);

  async function change(category: AdminAuditCategory, item: Record<string, unknown>, reason: string, operation = 'edit') {
    const client = getSupabaseClient();
    if (busy || !client) return;
    setBusy(true);
    try {
      if (category === 'Payment') {
        const { data, error } = await client.functions.invoke('refund-payment', { body: { ...item, reason } });
        if (error || !data?.status) throw Error('Refund check failed');
        toast.info('Refund status: ' + data.status);
      } else {
        const { error } = await client.rpc('td_admin_change', { category, item, reason, operation });
        if (error) throw error;
        toast.success('Change saved and audited.');
      }
    } catch {
      toast.error('Change not confirmed. Check the latest status before retrying.');
    } finally {
      await refresh().catch(() => setFailed(true));
      setBusy(false);
    }
  }

  if (failed) return <section className="glass-card" role="alert" style={{padding: 24}}>
    <h2>Admin Panel</h2>
    <p>{personal
      ? 'This installation is missing the commercial backend. Deploy the Supabase commercial migrations and sign in again.'
      : staff === false
        ? 'This account needs an owner or admin role assigned by the Supabase project administrator. Sign in again after assignment.'
        : 'Verify two-factor authentication in Settings → Security, then retry. If access still fails, check the admin service.'}</p>
    <button className="btn btn-secondary" onClick={() => void refresh().catch(() => setFailed(true))}>Retry</button>
  </section>;
  if (!state) return <p role="status">Loading verified customer records…</p>;
  return <AdminWorkspace state={state} change={change} busy={busy} refresh={() => void refresh().catch(() => setFailed(true))} />;
}

function AdminWorkspace({ state, change, busy, refresh }: {
  state: AdminSaaSState;
  change: (category: AdminAuditCategory, item: Record<string, unknown>, reason: string, operation?: string) => Promise<void>;
  busy: boolean;
  refresh: () => void;
}) {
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


  // Announcement form state
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [annSeverity, setAnnSeverity] = useState<'info' | 'warning' | 'success'>('info');

  // Pricing draft state (requires explicit Save + Confirmation)
  const [pricingDraft, setPricingDraft] = useState<AdminPricingConfig>(() => state.pricing);

  useEffect(() => setPricingDraft(state.pricing), [state.pricing]);

  const metrics = useMemo(() => computeAdminMetrics(state), [state]);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.customers.filter((c) => {
      if (statusFilter === 'blocked' && !c.isBlocked) return false;
      if (statusFilter !== 'all' && statusFilter !== 'blocked' && customerDisplayStatus(c).status !== statusFilter) return false;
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
        void change('Customer', {userId: c.userId, days: appliedDays}, reasonNote);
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
        void change('Customer', {userId: c.userId, status: 'trialing'}, reasonNote);
      },
    });
  };

  const askSetFree = (c: AdminCustomerRecord) => {
    if (isOwnerCustomer(c)) return;
    setConfirmRequest({
      title: 'Downgrade Customer to Free Plan',
      severity: 'warning',
      targetLabel: `${c.fullName} (${c.email})`,
      impactSummary: 'Plan will change to Free (expired). User keeps read & export access.',
      confirmLabel: 'Set Free',
      onConfirm: ({ reasonNote }) => {
        void change('Customer', {userId: c.userId, status: 'expired'}, reasonNote);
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
        void change('Customer', {userId: c.userId, block: blocking}, reasonNote);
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
        void change('Coupon', nextCoupon, reasonNote, 'create');
      },
    });
  };

  // --- Confirmed Payment Actions ---

  const askSavePricing = () => {
    setConfirmRequest({
      title: 'Update Platform Subscription Pricing',
      severity: 'warning',
      requireCheckbox: true,
      targetLabel: 'Global SaaS Pricing Config',
      impactSummary: `Quarterly: ${formatIndianTable(state.pricing.proQuarterlyInr)} → ${formatIndianTable(pricingDraft.proQuarterlyInr)} | Yearly: ${formatIndianTable(state.pricing.proYearlyInr)} → ${formatIndianTable(pricingDraft.proYearlyInr)} | Trial: ${state.pricing.trialDays}d → ${pricingDraft.trialDays}d`,
      confirmLabel: 'Save Pricing Changes',
      onConfirm: ({ reasonNote }) => {
        void change('Pricing', {...pricingDraft}, reasonNote);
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
        <button className="btn btn-secondary" onClick={refresh} disabled={busy}><RefreshCw size={14} /> Refresh</button>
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
                  const display = customerDisplayStatus(c);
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
                              : display.activePro
                                ? 'var(--profit-bg)'
                                : 'var(--warning-bg)',
                            color: c.isBlocked ? 'var(--loss)' : display.activePro ? 'var(--profit)' : 'var(--warning)',
                          }}
                        >
                          {display.label}
                        </span>
                      </td>
                      <td className="tdp-mono" style={{ padding: '10px 8px', fontSize: '0.76rem', color: 'var(--muted)' }}>
                        <div>
                          {ownerRow ? 'No expiry' : c.currentPeriodEnd
                            ? `Ends ${c.currentPeriodEnd.slice(0, 10)}`
                            : c.trialEndsAt
                              ? `Trial ${c.trialEndsAt.slice(0, 10)}`
                              : 'Free Tier'}
                        </div>
                      </td>
                      <td style={{ padding: '10px 8px' }}>
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                          {!ownerRow && <><button type="button" className="btn btn-secondary" style={{ fontSize: '0.72rem', padding: '4px 8px' }} onClick={() => askExtend(c, 90)}>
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
                          </button></>}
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
                          void change('Coupon', {id: cpn.id, isActive: !cpn.isActive}, reasonNote);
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
                          void change('Coupon', {id: cpn.id}, reasonNote, 'archive');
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
                      {(p.refundable || p.refundPending) && <button type="button" className="btn btn-secondary"
                        onClick={() => setConfirmRequest({
                          title: p.refundPending ? 'Check refund' : 'Issue full Razorpay refund',
                          severity: 'destructive', targetLabel: p.razorpayPaymentId,
                          impactSummary: p.refundPending ? 'Check the existing refund without creating a new one.' : 'Return the full payment and reverse its subscription credit once processed.',
                          confirmLabel: p.refundPending ? 'Check status' : 'Issue refund',
                          onConfirm: ({reasonNote}) => { void change('Payment', {paymentId:p.razorpayPaymentId}, reasonNote); },
                        })}>{p.refundPending ? 'Check refund' : 'Issue refund'}</button>}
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
                    void change('Announcement', {...nextAnn}, reasonNote, 'create');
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
                        void change('Announcement', {id:a.id, isActive:!a.isActive}, reasonNote);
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
                        void change('Announcement', {id:a.id}, reasonNote, 'archive');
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
        <section className="glass-card" style={{padding:18}}>
          <h3>Database usage</h3>
          <p>{((state.databaseBytes ?? 0) / 1048576).toFixed(2)} MiB in PostgreSQL, including indexes. File storage is separate.</p>
          <p>Subscription expiry does not delete journal records.</p>
        </section>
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
                void change('Inquiry', {id:inq.id,status:nextStatus}, reasonNote);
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
                void change('Inquiry', {id:inq.id,status:inq.status}, reasonNote, 'archive');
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

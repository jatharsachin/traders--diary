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
} from 'lucide-react';
import {
  loadAdminSaaSState,
  saveAdminSaaSState,
  computeAdminMetrics,
  extendCustomerSubscription,
  type AdminSaaSState,
  type AdminAnnouncementRecord,
} from '../utils/adminSaaS';
import { formatIndianTable } from '../utils/indianCurrency';
import { toast } from '../utils/toast';

interface AdminPanelProps {
  localTradesCount: number;
  localAccountsCount: number;
  onAnnouncementsChange?: (announcements: AdminAnnouncementRecord[]) => void;
}

type AdminSection = 'customers' | 'coupons' | 'payments' | 'announcements' | 'pricing' | 'database';

export function AdminPanel({ localTradesCount, localAccountsCount, onAnnouncementsChange }: AdminPanelProps) {
  const [state, setState] = useState<AdminSaaSState>(() => loadAdminSaaSState());
  const [section, setSection] = useState<AdminSection>('customers');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'trialing' | 'expired' | 'blocked'>('all');

  // New coupon state
  const [couponCode, setCouponCode] = useState('');
  const [couponType, setCouponType] = useState<'percent' | 'flat_inr'>('percent');
  const [couponValue, setCouponValue] = useState('25');
  const [couponMaxUses, setCouponMaxUses] = useState('100');

  // New announcement state
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [annSeverity, setAnnSeverity] = useState<'info' | 'warning' | 'success'>('info');

  const updateAndPersist = (next: AdminSaaSState) => {
    setState(next);
    saveAdminSaaSState(next);
    onAnnouncementsChange?.(next.announcements);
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

  // Estimate DB usage (average ~1.5 KB per trade row + profiles/payments)
  const estimatedDbMb = useMemo(() => {
    const totalRows = Math.max(localTradesCount, 10) + state.customers.length * 3 + state.payments.length;
    return Math.max(0.4, Number(((totalRows * 1.8) / 1024).toFixed(2)));
  }, [localTradesCount, state.customers.length, state.payments.length]);

  const dbUsagePct = Math.min(100, Number(((estimatedDbMb / 500) * 100).toFixed(2)));

  const handleExtend = (userId: string, days: number) => {
    const nextCustomers = state.customers.map((c) =>
      c.userId === userId ? extendCustomerSubscription(c, days, 'pro') : c
    );
    updateAndPersist({ ...state, customers: nextCustomers });
    toast.success(`Subscription extended by ${days} days.`);
  };

  const handleSetFree = (userId: string) => {
    const nextCustomers = state.customers.map((c) =>
      c.userId === userId ? { ...c, plan: 'free' as const, status: 'expired' as const, billingCycle: null, currentPeriodEnd: null } : c
    );
    updateAndPersist({ ...state, customers: nextCustomers });
    toast.info('Customer moved to Free plan.');
  };

  const handleToggleBlock = (userId: string) => {
    const nextCustomers = state.customers.map((c) =>
      c.userId === userId ? { ...c, isBlocked: !c.isBlocked } : c
    );
    updateAndPersist({ ...state, customers: nextCustomers });
    toast.info('Account block status updated.');
  };

  const handleAddCoupon = () => {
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
    const nextCoupon = {
      id: `cpn-${Date.now()}`,
      code,
      discountType: couponType,
      discountValue: value,
      maxUses: maxUses && Number.isFinite(maxUses) ? maxUses : null,
      usedCount: 0,
      isActive: true,
      expiresAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString(),
    };
    updateAndPersist({ ...state, coupons: [nextCoupon, ...state.coupons] });
    setCouponCode('');
    toast.success(`Coupon ${code} created.`);
  };

  const handleAddAnnouncement = () => {
    if (!annTitle.trim() || !annMessage.trim()) {
      toast.error('Enter both announcement title and message.');
      return;
    }
    const nextAnn: AdminAnnouncementRecord = {
      id: `ann-${Date.now()}`,
      title: annTitle.trim(),
      message: annMessage.trim(),
      severity: annSeverity,
      isActive: true,
      createdAt: new Date().toISOString(),
    };
    updateAndPersist({ ...state, announcements: [nextAnn, ...state.announcements] });
    setAnnTitle('');
    setAnnMessage('');
    toast.success('Announcement published.');
  };

  const handleToggleRefund = (paymentId: string) => {
    const nextPayments = state.payments.map((p) =>
      p.id === paymentId ? { ...p, status: (p.status === 'refunded' ? 'captured' : 'refunded') as 'captured' | 'refunded' } : p
    );
    updateAndPersist({ ...state, payments: nextPayments });
    toast.info('Payment status updated.');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', paddingBottom: '32px' }}>
      {/* Header */}
      <div className="glass-card" style={{ padding: '18px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800 }}>Super Admin Panel</h2>
          <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            Manage users, 30-day trials, subscriptions, coupons, payments, pricing, announcements &amp; database health
          </p>
        </div>
        <span style={{ fontSize: '0.76rem', fontWeight: 700, padding: '4px 10px', borderRadius: '999px', background: 'rgba(16, 185, 129, 0.14)', color: 'var(--accent-primary)' }}>
          Owner Access • User Data Isolated
        </span>
      </div>

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: '12px' }}>
        <div className="glass-card" style={{ padding: '14px 16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)', fontSize: '0.76rem' }}>
            <span>Total Registered Users</span>
            <Users size={15} />
          </div>
          <div style={{ fontSize: '1.45rem', fontWeight: 800, marginTop: '6px', fontVariantNumeric: 'tabular-nums' }}>{metrics.totalUsers}</div>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{metrics.blocked} blocked</div>
        </div>

        <div className="glass-card" style={{ padding: '14px 16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)', fontSize: '0.76rem' }}>
            <span>Active Paid Subscribers</span>
            <Crown size={15} color="#10b981" />
          </div>
          <div style={{ fontSize: '1.45rem', fontWeight: 800, marginTop: '6px', color: '#10b981', fontVariantNumeric: 'tabular-nums' }}>{metrics.activePaid}</div>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Est. MRR: {formatIndianTable(metrics.estimatedMrrInr)}</div>
        </div>

        <div className="glass-card" style={{ padding: '14px 16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)', fontSize: '0.76rem' }}>
            <span>Trial &amp; Expired Users</span>
            <Clock size={15} color="#f59e0b" />
          </div>
          <div style={{ fontSize: '1.45rem', fontWeight: 800, marginTop: '6px', fontVariantNumeric: 'tabular-nums' }}>
            {metrics.trialing} <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 500 }}>trial</span> / {metrics.expired}{' '}
            <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 500 }}>exp</span>
          </div>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{state.pricing.trialDays}-day trial window</div>
        </div>

        <div className="glass-card" style={{ padding: '14px 16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)', fontSize: '0.76rem' }}>
            <span>Quarterly / Yearly Revenue</span>
            <IndianRupee size={15} color="#3b82f6" />
          </div>
          <div style={{ fontSize: '1.3rem', fontWeight: 800, marginTop: '6px', fontVariantNumeric: 'tabular-nums' }}>{formatIndianTable(metrics.totalRevenueInr)}</div>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
            Qtr: {formatIndianTable(metrics.quarterlyRevenueInr)} • Yr: {formatIndianTable(metrics.yearlyRevenueInr)}
          </div>
        </div>
      </div>

      {/* Section Tabs */}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        {([
          { id: 'customers', label: 'Customer Management', icon: <Users size={14} /> },
          { id: 'coupons', label: 'Coupons', icon: <TicketPercent size={14} /> },
          { id: 'payments', label: 'Payments & Refunds', icon: <Receipt size={14} /> },
          { id: 'announcements', label: 'Announcements', icon: <Megaphone size={14} /> },
          { id: 'pricing', label: 'Pricing Control', icon: <Sliders size={14} /> },
          { id: 'database', label: 'Database Usage', icon: <Database size={14} /> },
        ] as const).map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={section === tab.id ? 'btn btn-primary' : 'btn btn-secondary'}
            onClick={() => setSection(tab.id)}
            style={{ fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* SECTION 1: CUSTOMER MANAGEMENT */}
      {section === 'customers' && (
        <div className="glass-card" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: '340px' }}>
              <Search size={15} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                type="text"
                className="input-field"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search customer email or name..."
                style={{ width: '100%', paddingLeft: '32px' }}
              />
            </div>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {(['all', 'active', 'trialing', 'expired', 'blocked'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  className={statusFilter === f ? 'btn btn-primary' : 'btn btn-secondary'}
                  onClick={() => setStatusFilter(f)}
                  style={{ fontSize: '0.75rem', padding: '5px 10px', textTransform: 'capitalize' }}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left', color: 'var(--text-muted)' }}>
                  <th style={{ padding: '10px 8px' }}>Customer</th>
                  <th style={{ padding: '10px 8px' }}>Plan / Status</th>
                  <th style={{ padding: '10px 8px' }}>Validity</th>
                  <th style={{ padding: '10px 8px' }}>Actions (Manual Extend / Block)</th>
                </tr>
              </thead>
              <tbody>
                {filteredCustomers.map((c) => (
                  <tr key={c.userId} style={{ borderBottom: '1px solid var(--border-color)' }}>
                    <td style={{ padding: '10px 8px' }}>
                      <div style={{ fontWeight: 700 }}>{c.fullName}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{c.email}</div>
                    </td>
                    <td style={{ padding: '10px 8px' }}>
                      <span
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          padding: '3px 8px',
                          borderRadius: '999px',
                          background: c.isBlocked
                            ? 'rgba(239, 68, 68, 0.16)'
                            : c.plan === 'pro' && c.status === 'active'
                              ? 'rgba(16, 185, 129, 0.16)'
                              : 'rgba(245, 158, 11, 0.16)',
                          color: c.isBlocked ? '#ef4444' : c.plan === 'pro' && c.status === 'active' ? '#10b981' : '#f59e0b',
                        }}
                      >
                        {c.isBlocked ? 'BLOCKED' : `${c.plan.toUpperCase()} • ${c.status}`}
                      </span>
                    </td>
                    <td style={{ padding: '10px 8px', fontSize: '0.76rem', color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
                      {c.currentPeriodEnd
                        ? `Ends ${c.currentPeriodEnd.slice(0, 10)}`
                        : c.trialEndsAt
                          ? `Trial ${c.trialEndsAt.slice(0, 10)}`
                          : 'Free Tier'}
                    </td>
                    <td style={{ padding: '10px 8px' }}>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        <button type="button" className="btn btn-secondary" style={{ fontSize: '0.72rem', padding: '4px 8px' }} onClick={() => handleExtend(c.userId, 90)}>
                          +90d Pro (Qtr)
                        </button>
                        <button type="button" className="btn btn-secondary" style={{ fontSize: '0.72rem', padding: '4px 8px' }} onClick={() => handleExtend(c.userId, 365)}>
                          +1Yr Pro
                        </button>
                        <button type="button" className="btn btn-secondary" style={{ fontSize: '0.72rem', padding: '4px 8px' }} onClick={() => handleSetFree(c.userId)}>
                          Set Free
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={{ fontSize: '0.72rem', padding: '4px 8px', color: c.isBlocked ? '#10b981' : '#ef4444' }}
                          onClick={() => handleToggleBlock(c.userId)}
                        >
                          {c.isBlocked ? <CheckCircle2 size={13} /> : <ShieldBan size={13} />} {c.isBlocked ? 'Unblock' : 'Block'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SECTION 2: COUPONS */}
      {section === 'coupons' && (
        <div className="glass-card" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px', alignItems: 'end' }}>
            <div>
              <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>Coupon Code</label>
              <input className="input-field" value={couponCode} onChange={(e) => setCouponCode(e.target.value)} placeholder="DIWALI30" style={{ width: '100%' }} />
            </div>
            <div>
              <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>Discount Type</label>
              <select className="input-field" value={couponType} onChange={(e) => setCouponType(e.target.value as 'percent' | 'flat_inr')} style={{ width: '100%' }}>
                <option value="percent">Percent (%)</option>
                <option value="flat_inr">Flat ₹</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>Value</label>
              <input type="number" className="input-field" value={couponValue} onChange={(e) => setCouponValue(e.target.value)} style={{ width: '100%' }} />
            </div>
            <div>
              <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>Max Uses</label>
              <input type="number" className="input-field" value={couponMaxUses} onChange={(e) => setCouponMaxUses(e.target.value)} style={{ width: '100%' }} />
            </div>
            <button type="button" className="btn btn-primary" onClick={handleAddCoupon} style={{ height: '38px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
              <Plus size={15} /> Create Coupon
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {state.coupons.map((cpn) => (
              <div key={cpn.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)' }}>
                <div>
                  <span style={{ fontWeight: 800, letterSpacing: '0.04em' }}>{cpn.code}</span>
                  <span style={{ marginLeft: '10px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {cpn.discountType === 'percent' ? `${cpn.discountValue}% OFF` : `₹${cpn.discountValue} OFF`} • Used {cpn.usedCount}/{cpn.maxUses ?? '∞'}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ fontSize: '0.74rem' }}
                    onClick={() => updateAndPersist({ ...state, coupons: state.coupons.map((x) => (x.id === cpn.id ? { ...x, isActive: !x.isActive } : x)) })}
                  >
                    {cpn.isActive ? 'Active (Pause)' : 'Paused (Activate)'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ fontSize: '0.74rem', color: '#ef4444' }}
                    onClick={() => updateAndPersist({ ...state, coupons: state.coupons.filter((x) => x.id !== cpn.id) })}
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
        <div className="glass-card" style={{ padding: '18px', overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left', color: 'var(--text-muted)' }}>
                <th style={{ padding: '8px' }}>Date</th>
                <th style={{ padding: '8px' }}>Customer</th>
                <th style={{ padding: '8px' }}>Razorpay ID</th>
                <th style={{ padding: '8px' }}>Amount</th>
                <th style={{ padding: '8px' }}>Status</th>
                <th style={{ padding: '8px' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {state.payments.map((p) => (
                <tr key={p.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '8px', fontVariantNumeric: 'tabular-nums' }}>{p.createdAt.slice(0, 10)}</td>
                  <td style={{ padding: '8px' }}>{p.userEmail}</td>
                  <td style={{ padding: '8px', fontFamily: 'var(--font-mono)', fontSize: '0.75rem' }}>{p.razorpayPaymentId}</td>
                  <td style={{ padding: '8px', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                    {formatIndianTable(p.amountInr)} ({p.billingCycle})
                  </td>
                  <td style={{ padding: '8px' }}>
                    <span style={{ color: p.status === 'captured' ? '#10b981' : '#f59e0b', fontWeight: 700 }}>{p.status.toUpperCase()}</span>
                  </td>
                  <td style={{ padding: '8px' }}>
                    <button type="button" className="btn btn-secondary" style={{ fontSize: '0.72rem', padding: '4px 8px' }} onClick={() => handleToggleRefund(p.id)}>
                      <RefreshCw size={12} /> {p.status === 'refunded' ? 'Mark Captured' : 'Mark Refunded'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* SECTION 4: ANNOUNCEMENTS */}
      {section === 'announcements' && (
        <div className="glass-card" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
            <input className="input-field" value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} placeholder="Announcement title (e.g. Scheduled Maintenance)" />
            <select className="input-field" value={annSeverity} onChange={(e) => setAnnSeverity(e.target.value as 'info' | 'warning' | 'success')}>
              <option value="info">Info (Blue)</option>
              <option value="success">Success (Green)</option>
              <option value="warning">Warning (Amber)</option>
            </select>
          </div>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <input className="input-field" value={annMessage} onChange={(e) => setAnnMessage(e.target.value)} placeholder="Message shown to all signed-in users..." style={{ flex: 1, minWidth: '240px' }} />
            <button type="button" className="btn btn-primary" onClick={handleAddAnnouncement}>Publish Banner</button>
          </div>
          {state.announcements.map((a) => (
            <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)' }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.85rem' }}>{a.title}</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{a.message}</div>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ fontSize: '0.72rem' }}
                  onClick={() => updateAndPersist({ ...state, announcements: state.announcements.map((x) => (x.id === a.id ? { ...x, isActive: !x.isActive } : x)) })}
                >
                  {a.isActive ? 'Hide' : 'Show'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ fontSize: '0.72rem', color: '#ef4444' }}
                  onClick={() => updateAndPersist({ ...state, announcements: state.announcements.filter((x) => x.id !== a.id) })}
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
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
            <div>
              <label style={{ fontSize: '0.76rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>Pro Quarterly Price (₹ / 3 Months)</label>
              <input
                type="number"
                className="input-field"
                value={state.pricing.proQuarterlyInr}
                onChange={(e) => updateAndPersist({ ...state, pricing: { ...state.pricing, proQuarterlyInr: Number(e.target.value) || 0 } })}
                style={{ width: '100%' }}
              />
            </div>
            <div>
              <label style={{ fontSize: '0.76rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>Pro Yearly Price (₹)</label>
              <input
                type="number"
                className="input-field"
                value={state.pricing.proYearlyInr}
                onChange={(e) => updateAndPersist({ ...state, pricing: { ...state.pricing, proYearlyInr: Number(e.target.value) || 0 } })}
                style={{ width: '100%' }}
              />
            </div>
            <div>
              <label style={{ fontSize: '0.76rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>Free Trial Days (1 Month = 30)</label>
              <input
                type="number"
                className="input-field"
                value={state.pricing.trialDays}
                onChange={(e) => updateAndPersist({ ...state, pricing: { ...state.pricing, trialDays: Number(e.target.value) || 30 } })}
                style={{ width: '100%' }}
              />
            </div>
            <div>
              <label style={{ fontSize: '0.76rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>Free Max Monthly Trades</label>
              <input
                type="number"
                className="input-field"
                value={state.pricing.freeMaxMonthlyTrades}
                onChange={(e) => updateAndPersist({ ...state, pricing: { ...state.pricing, freeMaxMonthlyTrades: Number(e.target.value) || 30 } })}
                style={{ width: '100%' }}
              />
            </div>
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            Changes are saved immediately to Admin Pricing Config. Update Razorpay Plan IDs when changing production billing rates.
          </div>
        </div>
      )}

      {/* SECTION 6: DATABASE USAGE MONITORING */}
      {section === 'database' && (
        <div className="glass-card" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>Supabase Free Plan Storage Monitor (500 MB Limit)</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Estimated usage: {estimatedDbMb} MB / 500 MB ({dbUsagePct}%)
              </div>
            </div>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, padding: '3px 10px', borderRadius: '999px', background: 'rgba(16, 185, 129, 0.14)', color: '#10b981' }}>
              Healthy ({100 - dbUsagePct}% free)
            </span>
          </div>
          <div style={{ height: '10px', borderRadius: '999px', background: 'var(--bg-secondary)', overflow: 'hidden', border: '1px solid var(--border-color)' }}>
            <div style={{ width: `${Math.max(2, dbUsagePct)}%`, height: '100%', background: dbUsagePct > 80 ? '#ef4444' : '#10b981' }} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px', fontSize: '0.8rem' }}>
            <div style={{ padding: '10px', borderRadius: '8px', background: 'var(--bg-secondary)' }}>
              <div style={{ color: 'var(--text-muted)' }}>Local/Workspace Trades</div>
              <div style={{ fontWeight: 800, fontSize: '1.05rem', marginTop: '2px' }}>{localTradesCount}</div>
            </div>
            <div style={{ padding: '10px', borderRadius: '8px', background: 'var(--bg-secondary)' }}>
              <div style={{ color: 'var(--text-muted)' }}>Broker Accounts</div>
              <div style={{ fontWeight: 800, fontSize: '1.05rem', marginTop: '2px' }}>{localAccountsCount}</div>
            </div>
            <div style={{ padding: '10px', borderRadius: '8px', background: 'var(--bg-secondary)' }}>
              <div style={{ color: 'var(--text-muted)' }}>SaaS Profiles / Payments</div>
              <div style={{ fontWeight: 800, fontSize: '1.05rem', marginTop: '2px' }}>{state.customers.length} / {state.payments.length}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

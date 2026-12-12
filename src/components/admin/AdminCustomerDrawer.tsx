import { Lock, ShieldBan, CheckCircle2, X, Calendar, Layers } from 'lucide-react';
import {
  getRetentionDaysRemaining,
  isOwnerCustomer,
  type AdminCustomerRecord,
} from '../../utils/adminSaaS';

interface AdminCustomerDrawerProps {
  customer: AdminCustomerRecord | null;
  onClose: () => void;
  onExtend: (c: AdminCustomerRecord, days: number) => void;
  onCustomExtend: (c: AdminCustomerRecord) => void;
  onResetTrial: (c: AdminCustomerRecord) => void;
  onSetFree: (c: AdminCustomerRecord) => void;
  onToggleBlock: (c: AdminCustomerRecord) => void;
}

export function AdminCustomerDrawer({
  customer,
  onClose,
  onExtend,
  onCustomExtend,
  onResetTrial,
  onSetFree,
  onToggleBlock,
}: AdminCustomerDrawerProps) {
  if (!customer) return null;

  const isOwner = isOwnerCustomer(customer);
  const retentionLeft = getRetentionDaysRemaining(customer);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Customer details for ${customer.fullName}`}
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1300,
        background: 'rgba(5, 5, 8, 0.65)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        justifyContent: 'flex-end',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(420px, 100%)',
          height: '100%',
          background: 'var(--surface)',
          borderLeft: '1px solid var(--border-strong)',
          padding: '22px',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
          overflowY: 'auto',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontWeight: 800, fontSize: '1.08rem', color: 'var(--text)' }}>{customer.fullName}</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>{customer.email}</div>
          </div>
          <button type="button" className="btn btn-secondary" onClick={onClose} style={{ padding: '5px 9px' }} aria-label="Close drawer">
            <X size={16} />
          </button>
        </div>

        <div style={{ padding: '12px', borderRadius: '10px', background: 'var(--surface-elevated)', border: '1px solid var(--border)', fontSize: '0.82rem', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--muted)' }}><Calendar size={13} style={{ verticalAlign: 'middle', marginRight: '5px' }} />Signup Date</span>
            <strong className="tdp-mono">{customer.joinedAt.slice(0, 10)}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--muted)' }}><Layers size={13} style={{ verticalAlign: 'middle', marginRight: '5px' }} />Account Count</span>
            <strong className="tdp-mono">{customer.accountCount ?? 1}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--muted)' }}>Current Status</span>
            <strong>{customer.isBlocked ? 'BLOCKED' : `${customer.plan.toUpperCase()} • ${customer.status}`}</strong>
          </div>
          {retentionLeft !== null && (
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--warning)' }}>
              <span>90d Archive Window</span>
              <strong className="tdp-mono">{retentionLeft}d left</strong>
            </div>
          )}
        </div>

        <div style={{ fontSize: '0.76rem', color: 'var(--muted)', padding: '8px 10px', borderRadius: '8px', background: 'var(--accent-subtle)' }}>
          <Lock size={12} style={{ verticalAlign: 'middle', marginRight: '5px' }} />
          User Data Isolated: Private trade logs &amp; notes are never visible in Admin Panel.
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase' }}>Quick Actions (Confirmed)</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <button type="button" className="btn btn-secondary" onClick={() => onExtend(customer, 90)}>+90d Pro (Qtr)</button>
            <button type="button" className="btn btn-secondary" onClick={() => onExtend(customer, 365)}>+1Yr Pro</button>
            <button type="button" className="btn btn-secondary" onClick={() => onCustomExtend(customer)}>+Custom Days</button>
            <button type="button" className="btn btn-secondary" onClick={() => onResetTrial(customer)}>Reset Trial</button>
          </div>
          {isOwner ? (
            <div
              title="Owner account cannot be blocked or downgraded"
              style={{
                padding: '10px 12px',
                borderRadius: '9px',
                border: '1px solid var(--profit-border)',
                background: 'var(--profit-bg)',
                color: 'var(--profit)',
                fontSize: '0.82rem',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: '7px',
              }}
            >
              <Lock size={14} /> Protected Owner Account
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <button type="button" className="btn btn-secondary" onClick={() => onSetFree(customer)}>Set Free</button>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ color: customer.isBlocked ? 'var(--profit)' : 'var(--loss)' }}
                onClick={() => onToggleBlock(customer)}
              >
                {customer.isBlocked ? <CheckCircle2 size={14} /> : <ShieldBan size={14} />} {customer.isBlocked ? 'Unblock' : 'Block'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert, X } from 'lucide-react';
import { AdminBoxedInput } from './AdminFormControls';

export type ConfirmSeverity = 'standard' | 'warning' | 'destructive';

export interface AdminConfirmRequest {
  title: string;
  severity: ConfirmSeverity;
  targetLabel: string;
  impactSummary: string;
  confirmLabel: string;
  requireCheckbox?: boolean;
  customDaysDefault?: number;
  onConfirm: (payload: { reasonNote: string; customDays?: number }) => void;
}

interface AdminConfirmModalProps {
  request: AdminConfirmRequest | null;
  onClose: () => void;
}

export function AdminConfirmModal({ request, onClose }: AdminConfirmModalProps) {
  const [reasonNote, setReasonNote] = useState('');
  const [customDays, setCustomDays] = useState('30');
  const [acknowledged, setAcknowledged] = useState(false);
  const confirmBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!request) return;
    setReasonNote('');
    setCustomDays(String(request.customDaysDefault ?? 30));
    setAcknowledged(false);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    setTimeout(() => confirmBtnRef.current?.focus(), 20);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [request, onClose]);

  if (!request) return null;

  const needsCheck = request.severity === 'destructive' || Boolean(request.requireCheckbox);
  const hasCustomDays = typeof request.customDaysDefault === 'number';
  const parsedCustomDays = Math.max(1, Math.min(3650, Math.round(Number(customDays) || 0)));
  const isDisabled = (needsCheck && !acknowledged) || (hasCustomDays && parsedCustomDays <= 0);

  const severityMeta = {
    standard: {
      accent: 'var(--accent)',
      bg: 'var(--accent-subtle)',
      border: 'var(--accent)',
      icon: <CheckCircle2 size={18} color="var(--accent)" />,
    },
    warning: {
      accent: 'var(--warning)',
      bg: 'var(--warning-bg)',
      border: 'var(--warning-border)',
      icon: <AlertTriangle size={18} color="var(--warning)" />,
    },
    destructive: {
      accent: 'var(--loss)',
      bg: 'var(--loss-bg)',
      border: 'var(--loss-border)',
      icon: <ShieldAlert size={18} color="var(--loss)" />,
    },
  }[request.severity];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={request.title}
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1400,
        background: 'rgba(5, 5, 8, 0.72)',
        backdropFilter: 'blur(5px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
    >
      <div
        className="glass-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(480px, 100%)',
          borderRadius: '16px',
          border: `1.5px solid ${severityMeta.border}`,
          background: 'var(--surface)',
          color: 'var(--text)',
          padding: '20px',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '9px', fontWeight: 800, fontSize: '1.02rem' }}>
            {severityMeta.icon}
            <span>{request.title}</span>
          </div>
          <button type="button" className="btn btn-secondary" onClick={onClose} style={{ padding: '4px 8px' }} aria-label="Close confirmation">
            <X size={15} />
          </button>
        </div>

        {/* Impact Preview Box */}
        <div
          style={{
            padding: '12px 14px',
            borderRadius: '10px',
            background: severityMeta.bg,
            border: `1px solid ${severityMeta.border}`,
            fontSize: '0.84rem',
            lineHeight: 1.5,
          }}
        >
          <div style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: severityMeta.accent }}>
            Impact Preview
          </div>
          <div style={{ fontWeight: 700, marginTop: '3px', color: 'var(--text)' }}>{request.targetLabel}</div>
          <div style={{ color: 'var(--muted)', marginTop: '2px' }}>{request.impactSummary}</div>
        </div>

        {hasCustomDays && (
          <AdminBoxedInput
            label="Custom Days to Add (1 – 3650)"
            type="number"
            min={1}
            max={3650}
            className="tdp-mono"
            suffix="days"
            value={customDays}
            onChange={(e) => setCustomDays(e.target.value)}
          />
        )}

        <AdminBoxedInput
          label="Reason / internal note (optional)"
          type="text"
          value={reasonNote}
          onChange={(e) => setReasonNote(e.target.value)}
          placeholder="Logged in Admin Audit Log..."
        />

        {needsCheck && (
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.82rem', color: 'var(--text)', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={acknowledged}
              onChange={(e) => setAcknowledged(e.target.checked)}
            />
            <span>I understand this change takes effect immediately</span>
          </label>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            ref={confirmBtnRef}
            type="button"
            disabled={isDisabled}
            className="btn btn-primary"
            style={{
              background: request.severity === 'destructive' ? 'var(--loss)' : request.severity === 'warning' ? 'var(--warning)' : undefined,
              color: request.severity === 'warning' ? '#111112' : undefined,
              opacity: isDisabled ? 0.5 : 1,
              cursor: isDisabled ? 'not-allowed' : 'pointer',
            }}
            onClick={() => {
              request.onConfirm({
                reasonNote: reasonNote.trim(),
                customDays: hasCustomDays ? parsedCustomDays : undefined,
              });
              onClose();
            }}
          >
            {request.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

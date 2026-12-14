import { selectableRow, SelectionActions } from '../ui/SelectionActions';
import { Copy } from 'lucide-react';
import { useState } from 'react';
import type { AdminInquiryRecord } from '../../utils/adminSaaS';
import { toast } from '../../utils/toast';

interface AdminInquiriesTabProps {
  inquiries: AdminInquiryRecord[];
  onChangeStatus: (inquiry: AdminInquiryRecord, nextStatus: 'New' | 'Replied' | 'Resolved') => void;
  onDelete: (inquiry: AdminInquiryRecord) => void;
}

export function AdminInquiriesTab({ inquiries, onChangeStatus, onDelete }: AdminInquiriesTabProps) {
  const [selectedId, select] = useState<string | null>(null);
  const picked = inquiries.find(item => item.id === selectedId);
  const handleCopyEmail = async (email: string) => {
    try {
      await navigator.clipboard.writeText(email);
      toast.success(`Copied ${email}`);
    } catch {
      toast.info(email);
    }
  };

  return (
    <div className="glass-card" style={{ padding: '18px', overflowX: 'auto' }}>
      {inquiries.length === 0 ? (
        <div style={{ padding: '24px', textAlign: 'center', color: 'var(--muted)', fontSize: '0.86rem' }}>
          No landing page inquiries yet.
        </div>
      ) : (
        <>
        <SelectionActions label={picked?.name || picked?.email} remove={() => picked && onDelete(picked)} />
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border)', textAlign: 'left', color: 'var(--muted)' }}>
              <th style={{ padding: '9px 8px' }}>Date</th>
              <th style={{ padding: '9px 8px' }}>Name &amp; Email</th>
              <th style={{ padding: '9px 8px' }}>Trading Style</th>
              <th style={{ padding: '9px 8px' }}>Message</th>
              <th style={{ padding: '9px 8px' }}>Status</th>
              <th style={{ padding: '9px 8px' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {inquiries.map((inq) => (
              <tr key={inq.id} {...selectableRow(inq.id, selectedId, select)} style={{ borderBottom: '1px solid var(--border)' }}>
                <td className="tdp-mono" style={{ padding: '9px 8px', fontSize: '0.75rem', color: 'var(--muted)' }}>
                  {inq.createdAt.slice(0, 10)}
                </td>
                <td style={{ padding: '9px 8px' }}>
                  <div style={{ fontWeight: 700 }}>{inq.name}</div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span>{inq.email}</span>
                    <button
                      type="button"
                      onClick={() => handleCopyEmail(inq.email)}
                      style={{ background: 'transparent', border: 'none', color: 'var(--accent)', cursor: 'pointer', padding: 0 }}
                      title="Copy email"
                    >
                      <Copy size={12} />
                    </button>
                  </div>
                </td>
                <td style={{ padding: '9px 8px' }}>{inq.tradingStyle}</td>
                <td style={{ padding: '9px 8px', maxWidth: '280px', color: 'var(--muted)' }}>{inq.message}</td>
                <td style={{ padding: '9px 8px' }}>
                  <span
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      padding: '3px 8px',
                      borderRadius: '999px',
                      background: inq.status === 'Resolved' ? 'var(--profit-bg)' : inq.status === 'Replied' ? 'var(--accent-subtle)' : 'var(--warning-bg)',
                      color: inq.status === 'Resolved' ? 'var(--profit)' : inq.status === 'Replied' ? 'var(--accent)' : 'var(--warning)',
                    }}
                  >
                    {inq.status}
                  </span>
                </td>
                <td style={{ padding: '9px 8px' }}>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    {inq.status !== 'Replied' && (
                      <button type="button" className="btn btn-secondary" style={{ fontSize: '0.72rem', padding: '4px 8px' }} onClick={() => onChangeStatus(inq, 'Replied')}>
                        Mark Replied
                      </button>
                    )}
                    {inq.status !== 'Resolved' && (
                      <button type="button" className="btn btn-secondary" style={{ fontSize: '0.72rem', padding: '4px 8px' }} onClick={() => onChangeStatus(inq, 'Resolved')}>
                        Mark Resolved
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </>
      )}
    </div>
  );
}

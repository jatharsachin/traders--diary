import { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import type { AdminAuditCategory, AdminAuditLogRecord } from '../../utils/adminSaaS';
import { AdminBoxedInput } from './AdminFormControls';

interface AdminAuditTabProps {
  logs: AdminAuditLogRecord[];
}

const CATEGORIES: Array<'All' | AdminAuditCategory> = ['All', 'Customer', 'Coupon', 'Payment', 'Announcement', 'Pricing', 'Database', 'Inquiry'];

export function AdminAuditTab({ logs }: AdminAuditTabProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'All' | AdminAuditCategory>('All');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((l) => {
      if (category !== 'All' && l.category !== category) return false;
      if (!q) return true;
      return (
        l.target.toLowerCase().includes(q) ||
        l.actionSummary.toLowerCase().includes(q) ||
        l.reasonNote.toLowerCase().includes(q) ||
        l.adminEmail.toLowerCase().includes(q)
      );
    });
  }, [logs, query, category]);

  const handleExportCsv = () => {
    const header = ['Timestamp', 'Admin', 'Category', 'Target', 'Action Summary', 'Reason Note'];
    const rows = filtered.map((l) =>
      [l.timestamp, l.adminEmail, l.category, l.target, l.actionSummary, l.reasonNote]
        .map((cell) => `"${String(cell || '').replace(/"/g, '""')}"`)
        .join(',')
    );
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tradediary-admin-audit-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="glass-card" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ flex: '1 1 260px', maxWidth: '360px' }}>
          <AdminBoxedInput
            label="Search Audit Log"
            leadingIcon={<Search size={15} />}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onClear={() => setQuery('')}
            placeholder="Filter by target, action, or reason..."
          />
        </div>
        <button type="button" className="btn btn-secondary" onClick={handleExportCsv} style={{ height: '41px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <Download size={14} /> Export Audit CSV
        </button>
      </div>

      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            className={category === c ? 'btn btn-primary' : 'btn btn-secondary'}
            onClick={() => setCategory(c)}
            style={{ fontSize: '0.74rem', padding: '5px 10px' }}
          >
            {c}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div style={{ padding: '24px', textAlign: 'center', color: 'var(--muted)', fontSize: '0.86rem' }}>
          No confirmed admin actions recorded yet. Every confirmed change will appear here.
        </div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)', textAlign: 'left', color: 'var(--muted)' }}>
                <th style={{ padding: '9px 8px' }}>Timestamp</th>
                <th style={{ padding: '9px 8px' }}>Admin</th>
                <th style={{ padding: '9px 8px' }}>Category</th>
                <th style={{ padding: '9px 8px' }}>Target</th>
                <th style={{ padding: '9px 8px' }}>Action Summary</th>
                <th style={{ padding: '9px 8px' }}>Reason Note</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((l) => (
                <tr key={l.id} style={{ borderBottom: '1px solid var(--border)' }}>
                  <td className="tdp-mono" style={{ padding: '9px 8px', fontSize: '0.75rem', color: 'var(--muted)' }}>
                    {l.timestamp.replace('T', ' ').slice(0, 19)}
                  </td>
                  <td style={{ padding: '9px 8px' }}>{l.adminEmail}</td>
                  <td style={{ padding: '9px 8px', fontWeight: 700, color: 'var(--accent)' }}>{l.category}</td>
                  <td style={{ padding: '9px 8px', fontWeight: 600 }}>{l.target}</td>
                  <td style={{ padding: '9px 8px' }}>{l.actionSummary}</td>
                  <td style={{ padding: '9px 8px', color: 'var(--muted)' }}>{l.reasonNote || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

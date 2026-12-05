import React from 'react';

interface PageFilterBarProps {
  fy: string;
  accountLabel: string;
  segment?: string;
  onSegmentChange?: (segment: string) => void;
  rightSlot?: React.ReactNode;
}

export const PageFilterBar: React.FC<PageFilterBarProps> = ({
  fy,
  accountLabel,
  segment,
  onSegmentChange,
  rightSlot,
}) => {
  return (
    <div
      className="glass-card no-print"
      style={{
        padding: '8px 14px',
        marginBottom: '12px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '10px',
        fontSize: '0.74rem',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
        <span className="badge" style={{ background: 'var(--accent-subtle)', color: 'var(--accent)', fontWeight: 700 }}>
          FY: {fy}
        </span>
        <span className="badge" style={{ background: 'var(--surface-subtle)', color: 'var(--text-muted)', border: '1px solid var(--border)' }}>
          Account: {accountLabel}
        </span>
        {segment !== undefined && onSegmentChange ? (
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)' }}>
            <span>Segment:</span>
            <select
              value={segment}
              onChange={(e) => onSegmentChange(e.target.value)}
              className="tdp-select"
              style={{ height: '28px', padding: '2px 8px', fontSize: '0.73rem' }}
            >
              <option value="All">All</option>
              <option value="Options">Options</option>
              <option value="Futures">Futures</option>
              <option value="Equity">Equity</option>
              <option value="Commodity">Commodity</option>
              <option value="Currency">Currency</option>
            </select>
          </label>
        ) : segment !== undefined ? (
          <span className="badge" style={{ background: 'var(--surface-subtle)', color: 'var(--text-muted)', border: '1px solid var(--border)' }}>
            Segment: {segment}
          </span>
        ) : null}
      </div>
      {rightSlot && <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>{rightSlot}</div>}
    </div>
  );
};

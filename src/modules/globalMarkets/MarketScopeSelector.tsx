import React from 'react';
import { Landmark, TrendingUp, Layers } from 'lucide-react';
import type { MarketScope } from './types';

interface MarketScopeSelectorProps {
  value: MarketScope;
  onChange: (scope: MarketScope) => void;
}

const SCOPE_OPTIONS: Array<{ id: MarketScope; label: string; icon: React.ReactNode }> = [
  { id: 'indian', label: 'Indian Markets', icon: <Landmark size={13} /> },
  { id: 'perpetual_futures', label: 'Perpetual Futures', icon: <TrendingUp size={13} /> },
  { id: 'all', label: 'All Markets', icon: <Layers size={13} /> },
];

export function MarketScopeSelector({ value, onChange }: MarketScopeSelectorProps) {
  return (
    <div
      role="tablist"
      aria-label="Market scope"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 2,
        padding: 3,
        borderRadius: 9999,
        border: '1px solid var(--border)',
        background: 'var(--surface-elevated)',
        flexWrap: 'nowrap',
        overflowX: 'auto',
        maxWidth: '100%',
      }}
    >
      {SCOPE_OPTIONS.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.id)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '5px 10px',
              borderRadius: 9999,
              border: 'none',
              cursor: 'pointer',
              fontSize: 12,
              fontWeight: active ? 600 : 500,
              whiteSpace: 'nowrap',
              color: active ? 'var(--accent-text)' : 'var(--muted)',
              background: active ? 'var(--action)' : 'transparent',
              transition: 'background 140ms ease, color 140ms ease',
            }}
          >
            {opt.icon}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

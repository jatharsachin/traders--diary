import React from 'react';

export type DateRangePreset = 'today' | 'week' | 'month' | 'fy' | 'last_fy' | 'custom';

export interface DateRangePickerProps {
  startDate: string;
  endDate: string;
  preset: string;
  selectedFY?: string;
  minDate?: string;
  maxDate?: string;
  onChange: (nextStart: string, nextEnd: string, nextPreset: DateRangePreset) => void;
}

function toLocalYYYYMMDD(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function computePresetRange(
  preset: DateRangePreset,
  selectedFY?: string
): { start: string; end: string } {
  const now = new Date();
  const today = toLocalYYYYMMDD(now);

  if (preset === 'today') {
    return { start: today, end: today };
  }
  if (preset === 'week') {
    const d = new Date(now);
    const dayOfWeek = d.getDay();
    const diffToMon = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    d.setDate(d.getDate() - diffToMon);
    return { start: toLocalYYYYMMDD(d), end: today };
  }
  if (preset === 'month') {
    const first = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
    return { start: first, end: today };
  }

  const fyMatch = selectedFY?.match(/FY (\d{4})/);
  const baseStartYear = fyMatch
    ? parseInt(fyMatch[1], 10)
    : now.getMonth() >= 3
      ? now.getFullYear()
      : now.getFullYear() - 1;

  if (preset === 'fy') {
    return { start: `${baseStartYear}-04-01`, end: `${baseStartYear + 1}-03-31` };
  }
  if (preset === 'last_fy') {
    return { start: `${baseStartYear - 1}-04-01`, end: `${baseStartYear}-03-31` };
  }
  return { start: today, end: today };
}

export const DateRangePicker: React.FC<DateRangePickerProps> = ({
  startDate,
  endDate,
  preset,
  selectedFY,
  minDate,
  maxDate,
  onChange,
}) => {
  const normalizedPreset: DateRangePreset =
    preset === 'today' ||
    preset === 'week' ||
    preset === 'month' ||
    preset === 'fy' ||
    preset === 'last_fy' ||
    preset === 'custom'
      ? preset
      : 'custom';

  const handlePresetChange = (nextPreset: DateRangePreset) => {
    if (nextPreset === 'custom') {
      onChange(startDate, endDate, 'custom');
      return;
    }
    const { start, end } = computePresetRange(nextPreset, selectedFY);
    onChange(start, end, nextPreset);
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
      <select
        value={normalizedPreset}
        onChange={(e) => handlePresetChange(e.target.value as DateRangePreset)}
        className="tdp-select"
        aria-label="Date range preset"
        style={{ width: 'auto', minWidth: '132px', height: '32px', fontSize: 'var(--text-xs)' }}
      >
        <option value="today">Today</option>
        <option value="week">This week</option>
        <option value="month">This month</option>
        <option value="fy">This FY</option>
        <option value="last_fy">Last FY</option>
        <option value="custom">Custom</option>
      </select>

      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <input
          type="date"
          value={startDate}
          min={minDate}
          max={endDate || maxDate}
          onChange={(e) => onChange(e.target.value, endDate, 'custom')}
          className="tdp-input tdp-input--mono"
          aria-label="Start date"
          style={{ width: 'auto', height: '32px', fontSize: 'var(--text-xs)', padding: '0 8px' }}
        />
        <span style={{ color: 'var(--muted)', fontSize: 'var(--text-xs)' }}>to</span>
        <input
          type="date"
          value={endDate}
          min={startDate || minDate}
          max={maxDate}
          onChange={(e) => onChange(startDate, e.target.value, 'custom')}
          className="tdp-input tdp-input--mono"
          aria-label="End date"
          style={{ width: 'auto', height: '32px', fontSize: 'var(--text-xs)', padding: '0 8px' }}
        />
      </div>
    </div>
  );
};
